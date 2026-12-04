// START_MODULE_CONTRACT
//   ID: M-BACKEND-WEBAUTHN-SERVICE
//   PURPOSE: Регистрация passkey, вход по passkey и вход по коду восстановления
//   SCOPE: Опции и верификация WebAuthn по flowId, хранение учётных данных, выпуск сессии
//   DEPENDS: M-BACKEND-WEBAUTHN-CHALLENGE-STORE, M-BACKEND-RECOVERY-CODES, M-BACKEND-SESSION-SERVICE, M-BACKEND-PRISMA-SERVICE
//   ROLE: LIB
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   AuthenticatedUserPayload — Пользователь в ответах аутентификации
//   RegistrationResult — Итог регистрации: пользователь и recovery-коды
//   AuthResult — Итог входа
//   WebAuthnService — Оркестрация passkey-регистрации, входа и recovery-flow
//   REGISTRATION_OPTIONS — Генерация опций регистрации по flowId
//   REGISTRATION_VERIFY — Верификация регистрации и создание аккаунта
//   AUTHENTICATION — Опции и верификация входа по passkey
//   RECOVERY_FLOW — Вход по коду восстановления и выпуск новых кодов
//   WEBAUTHN_HELPERS — me/logout и вспомогательные функции
//   UUID_HELPERS — Преобразование UUID в userID аутентификатора
//   WEBAUTHN_SERVICE — Сценарии регистрации, входа и recovery
// END_MODULE_MAP

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import type { Response } from 'express'
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server'
import type { AuthenticationResponseJSON, RegistrationResponseJSON } from '@simplewebauthn/server'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { ChallengeStore } from './challenge.store'
import { RecoveryCodeService } from './recovery-codes'
import { SessionService } from './session.service'
import type { EnvConfig } from '../common/config/env.validation'

export interface AuthenticatedUserPayload {
  id: string
  username: string
}

export interface RegistrationResult {
  user: AuthenticatedUserPayload
  recoveryCodes: string[]
}

export interface AuthResult {
  user: AuthenticatedUserPayload
}

export interface FlowOptions {
  flowId: string
  options: Record<string, unknown>
}

const USERNAME_RE = /^[a-zA-Zа-яА-Я0-9_.-]{2,32}$/

// START_BLOCK_WEBAUTHN_SERVICE
@Injectable()
export class WebAuthnService {
  private readonly logger = new Logger(WebAuthnService.name)
  private readonly rpId: string
  private readonly rpName: string
  private readonly origin: string
  private readonly challenges = new ChallengeStore()

  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionService,
    private readonly recovery: RecoveryCodeService,
    config: ConfigService<EnvConfig, true>,
  ) {
    this.rpId = config.get('WEBAUTHN_RP_ID', { infer: true })
    this.rpName = config.get('WEBAUTHN_RP_NAME', { infer: true })
    this.origin = config.get('WEBAUTHN_ORIGIN', { infer: true })
  }

  // START_BLOCK_REGISTRATION_OPTIONS
  /**
   * Опции регистрации. Имя может быть свободно или занято «пустым» пользователем
   * без passkey (например, seed-аккаунт), но не может принадлежать аккаунту
   * с уже привязанным ключом — иначе это была бы попытка угона.
   */
  async registrationOptions(username: string): Promise<FlowOptions> {
    const normalized = this.normalizeUsername(username)

    const existing = await this.prisma.user.findUnique({
      where: { username: normalized },
      select: {
        id: true,
        credentials: { select: { credentialId: true, transports: true } },
      },
    })

    if (existing && existing.credentials.length > 0) {
      throw new ConflictException('Это имя уже занято. Войдите или выберите другое имя.')
    }

    const userId = existing?.id ?? crypto.randomUUID()
    const options = await generateRegistrationOptions({
      rpName: this.rpName,
      rpID: this.rpId,
      userID: uuidToBytes(userId),
      userName: normalized,
      userDisplayName: normalized,
      attestationType: 'none',
      excludeCredentials: (existing?.credentials ?? []).map((credential) => ({
        id: credential.credentialId,
        transports: credential.transports as never,
      })),
      authenticatorSelection: { residentKey: 'preferred', userVerification: 'preferred' },
    })

    const { flowId } = this.challenges.issue({
      kind: 'registration',
      challenge: options.challenge,
      userId,
      username: normalized,
    })

    return { flowId, options: options as unknown as Record<string, unknown> }
  }
  // END_BLOCK_REGISTRATION_OPTIONS

  // START_BLOCK_REGISTRATION_VERIFY
  async verifyRegistration(
    flowId: string,
    response: RegistrationResponseJSON,
    res: Response,
  ): Promise<RegistrationResult> {
    const entry = this.challenges.consume(flowId, 'registration')
    if (!entry || !entry.userId || !entry.username) {
      throw new BadRequestException('Регистрация устарела. Начните заново.')
    }

    let verification
    try {
      verification = await verifyRegistrationResponse({
        response,
        expectedChallenge: entry.challenge,
        expectedOrigin: this.origin,
        expectedRPID: this.rpId,
        requireUserVerification: false,
      })
    } catch (error) {
      this.logger.warn(`Регистрация отклонена: ${(error as Error).message}`)
      throw new BadRequestException('Аутентификатор отклонил регистрацию')
    }

    if (!verification.verified || !verification.registrationInfo) {
      throw new BadRequestException('Не удалось проверить регистрацию passkey')
    }

    const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo
    const userId = entry.userId
    const username = entry.username

    // Пользователь и учётные данные создаются атомарно: «юзер без passkey»
    // или «passkey без юзера» недопустимы.
    let user
    try {
      user = await this.prisma.$transaction(async (tx) => {
        const existingUser = await tx.user.findUnique({
          where: { id: userId },
          select: { id: true, username: true },
        })

        const target =
          existingUser ??
          (await tx.user.create({
            data: { id: userId, username },
            select: { id: true, username: true },
          }))

        if (target.username !== username) {
          throw new ConflictException('Это имя уже занято. Войдите или выберите другое имя.')
        }

        const taken = await tx.webAuthnCredential.findUnique({
          where: { credentialId: credential.id },
          select: { id: true },
        })
        if (taken) {
          throw new ConflictException('Этот passkey уже привязан к другому аккаунту')
        }

        await tx.webAuthnCredential.create({
          data: {
            userId: target.id,
            credentialId: credential.id,
            publicKey: Buffer.from(credential.publicKey).toString('base64url'),
            counter: BigInt(credential.counter),
            transports: response.response.transports ?? [],
            deviceType: credentialDeviceType,
            backedUp: credentialBackedUp,
          },
        })

        return target
      })
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Это имя уже занято. Войдите или выберите другое имя.')
      }
      throw error
    }

    const recoveryCodes = await this.recovery.issue(user.id, 1)
    await this.sessions.issue(res, { sub: user.id, username: user.username })
    this.logger.log(`Зарегистрирован passkey для ${user.username}`)

    return { user, recoveryCodes }
  }
  // END_BLOCK_REGISTRATION_VERIFY

  // START_BLOCK_AUTHENTICATION
  /**
   * Опции входа. С именем — список конкретных ключей (allowCredentials),
   * без имени — discoverable-вход: браузер сам покажет доступные passkey.
   * Для несуществующего пользователя отдаём «пустой» список, чтобы не
   * раскрывать факт отсутствия аккаунта.
   */
  async authenticationOptions(username?: string): Promise<FlowOptions> {
    let allowCredentials: Array<{ id: string; transports?: never }> | undefined
    let userId: string | null = null

    if (username) {
      const normalized = this.normalizeUsername(username)
      const user = await this.prisma.user.findUnique({
        where: { username: normalized },
        select: { id: true, credentials: { select: { credentialId: true, transports: true } } },
      })

      if (!user || user.credentials.length === 0) {
        allowCredentials = [{ id: 'AAAAAAAAAAAAAAAAAAAAAA' }]
      } else {
        userId = user.id
        allowCredentials = user.credentials.map((credential) => ({
          id: credential.credentialId,
          transports: credential.transports as never,
        }))
      }
    }

    const options = await generateAuthenticationOptions({
      rpID: this.rpId,
      allowCredentials,
      userVerification: 'preferred',
    })

    const { flowId } = this.challenges.issue({
      kind: 'authentication',
      challenge: options.challenge,
      userId,
      username: username ? username.trim() : null,
    })

    return { flowId, options: options as unknown as Record<string, unknown> }
  }

  /**
   * Вход по passkey. Пользователь определяется по credentialId из ответа,
   * а не по введённому имени — поэтому discoverable-вход работает без выбора аккаунта.
   */
  async verifyAuthentication(flowId: string, response: AuthenticationResponseJSON, res: Response): Promise<AuthResult> {
    const entry = this.challenges.consume(flowId, 'authentication')
    if (!entry) {
      throw new BadRequestException('Вход устарел. Попробуйте снова.')
    }

    const credential = await this.prisma.webAuthnCredential.findUnique({
      where: { credentialId: response.id },
      include: { user: { select: { id: true, username: true } } },
    })
    if (!credential) {
      throw new UnauthorizedException('Passkey не найден. Зарегистрируйте устройство.')
    }

    // Если вход начинали с именем — ключ обязан принадлежать этому пользователю
    if (entry.userId && entry.userId !== credential.userId) {
      throw new UnauthorizedException('Passkey не принадлежит указанному пользователю')
    }

    let verification
    try {
      verification = await verifyAuthenticationResponse({
        response,
        expectedChallenge: entry.challenge,
        expectedOrigin: this.origin,
        expectedRPID: this.rpId,
        credential: {
          id: credential.credentialId,
          publicKey: Buffer.from(credential.publicKey, 'base64url'),
          counter: Number(credential.counter),
          transports: credential.transports as never,
        },
        requireUserVerification: false,
      })
    } catch (error) {
      this.logger.warn(`Вход отклонён: ${(error as Error).message}`)
      throw new UnauthorizedException('Не удалось подтвердить passkey')
    }

    if (!verification.verified) {
      throw new UnauthorizedException('Не удалось подтвердить passkey')
    }

    // Счётчик подписей должен расти; иначе это признак клонированного аутентификатора.
    const newCounter = BigInt(verification.authenticationInfo.newCounter)
    if (newCounter !== 0n && newCounter <= credential.counter) {
      this.logger.error(`Обнаружен повтор счётчика для ${credential.user.username}`)
      throw new ForbiddenException('Обнаружена подозрительная активность аутентификатора')
    }

    await this.prisma.webAuthnCredential.update({
      where: { id: credential.id },
      data: { counter: newCounter, lastUsedAt: new Date() },
    })

    await this.sessions.issue(res, { sub: credential.user.id, username: credential.user.username })
    return { user: credential.user }
  }
  // END_BLOCK_AUTHENTICATION

  // START_BLOCK_RECOVERY_FLOW
  /** Вход по коду восстановления: код одноразовый, после входа выпускается новый. */
  async loginWithRecoveryCode(code: string, res: Response): Promise<RegistrationResult> {
    const ownerId = await this.recovery.findOwner(code)
    if (!ownerId) {
      throw new UnauthorizedException('Код восстановления недействителен или уже использован')
    }

    const consumed = await this.recovery.consume(ownerId, code)
    if (!consumed) {
      throw new UnauthorizedException('Код восстановления недействителен или уже использован')
    }

    const user = await this.prisma.user.findUnique({
      where: { id: ownerId },
      select: { id: true, username: true },
    })
    if (!user) {
      throw new NotFoundException('Пользователь не найден')
    }

    const recoveryCodes = await this.recovery.issue(user.id, 1)
    await this.sessions.issue(res, { sub: user.id, username: user.username })
    return { user, recoveryCodes }
  }
  // END_BLOCK_RECOVERY_FLOW

  // START_BLOCK_WEBAUTHN_HELPERS
  logout(res: Response): void {
    this.sessions.clear(res)
  }

  async me(userId: string): Promise<AuthenticatedUserPayload & { hasPasskeys: boolean }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, username: true, _count: { select: { credentials: true } } },
    })
    if (!user) {
      throw new UnauthorizedException('Пользователь не найден')
    }
    return { id: user.id, username: user.username, hasPasskeys: user._count.credentials > 0 }
  }

  /**
   * Добавление passkey к уже авторизованному аккаунту (второе устройство).
   * Отдельный поток, чтобы не путать с регистрацией нового аккаунта.
   */
  async addCredentialOptions(userId: string, username: string): Promise<FlowOptions> {
    const credentials = await this.prisma.webAuthnCredential.findMany({
      where: { userId },
      select: { credentialId: true, transports: true },
    })

    const options = await generateRegistrationOptions({
      rpName: this.rpName,
      rpID: this.rpId,
      userID: uuidToBytes(userId),
      userName: username,
      userDisplayName: username,
      attestationType: 'none',
      excludeCredentials: credentials.map((credential) => ({
        id: credential.credentialId,
        transports: credential.transports as never,
      })),
      authenticatorSelection: { residentKey: 'preferred', userVerification: 'preferred' },
    })

    const { flowId } = this.challenges.issue({
      kind: 'registration',
      challenge: options.challenge,
      userId,
      username,
    })

    return { flowId, options: options as unknown as Record<string, unknown> }
  }

  async verifyAddCredential(flowId: string, response: RegistrationResponseJSON): Promise<number> {
    const entry = this.challenges.consume(flowId, 'registration')
    if (!entry?.userId) {
      throw new BadRequestException('Операция устарела. Начните заново.')
    }

    let verification
    try {
      verification = await verifyRegistrationResponse({
        response,
        expectedChallenge: entry.challenge,
        expectedOrigin: this.origin,
        expectedRPID: this.rpId,
        requireUserVerification: false,
      })
    } catch (error) {
      this.logger.warn(`Добавление passkey отклонено: ${(error as Error).message}`)
      throw new BadRequestException('Аутентификатор отклонил регистрацию')
    }

    if (!verification.verified || !verification.registrationInfo) {
      throw new BadRequestException('Не удалось проверить passkey')
    }

    const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo
    await this.prisma.webAuthnCredential.create({
      data: {
        userId: entry.userId,
        credentialId: credential.id,
        publicKey: Buffer.from(credential.publicKey).toString('base64url'),
        counter: BigInt(credential.counter),
        transports: response.response.transports ?? [],
        deviceType: credentialDeviceType,
        backedUp: credentialBackedUp,
      },
    })

    return this.prisma.webAuthnCredential.count({ where: { userId: entry.userId } })
  }

  private normalizeUsername(username: string): string {
    const trimmed = (username ?? '').trim()
    if (!USERNAME_RE.test(trimmed)) {
      throw new BadRequestException('Имя: 2–32 символа, буквы, цифры, _, . и -')
    }
    return trimmed
  }
  // END_BLOCK_WEBAUTHN_HELPERS
}
// END_BLOCK_WEBAUTHN_SERVICE

// START_BLOCK_UUID_HELPERS
/** UUID в 16 байт: WebAuthn userID ограничен 64 байтами. */
function uuidToBytes(uuid: string): Uint8Array<ArrayBuffer> {
  const hex = uuid.replace(/-/g, '')
  const bytes = new Uint8Array(new ArrayBuffer(16))
  for (let index = 0; index < 16; index += 1) {
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16)
  }
  return bytes
}
// END_BLOCK_UUID_HELPERS
