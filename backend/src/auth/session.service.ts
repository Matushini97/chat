// START_MODULE_CONTRACT
//   ID: M-BACKEND-SESSION-SERVICE
//   PURPOSE: Выпуск и проверка сессионных JWT, установка httpOnly cookie
//   SCOPE: Подпись access-токена, верификация, cookie-политика, извлечение токена из запроса
//   DEPENDS: M-BACKEND-ENV-VALIDATION
//   ROLE: LIB
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   SessionPayload — Данные внутри сессионного токена
//   SESSION_COOKIE — Имя cookie сессии
//   SessionService — Подпись, проверка и установка сессии
//   buildCookieOptions — Политика cookie в зависимости от окружения
//   COOKIE_OPTIONS — Политика cookie сессии
//   SESSION_SERVICE — Подпись, проверка и установка сессии
// END_MODULE_MAP

import { Injectable, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { JwtService } from '@nestjs/jwt'
import type { CookieOptions, Request, Response } from 'express'
import type { EnvConfig } from '../common/config/env.validation'

export const SESSION_COOKIE = 'chat_session'

export interface SessionPayload {
  /** id пользователя */
  sub: string
  username: string
}

// START_BLOCK_COOKIE_OPTIONS
/**
 * httpOnly обязателен: токен не должен быть доступен JS, иначе XSS превращается
 * в угон сессии. sameSite=lax пропускает навигацию и при этом блокирует
 * кросс-сайтовые POST, а secure включается только на HTTPS — на http://localhost
 * браузер не сохранит secure-cookie, и вход бы не работал.
 */
export function buildCookieOptions(secure: boolean, ttlHours: number): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: ttlHours * 60 * 60 * 1000,
  }
}
// END_BLOCK_COOKIE_OPTIONS

// START_BLOCK_SESSION_SERVICE
@Injectable()
export class SessionService {
  private readonly logger = new Logger(SessionService.name)
  private readonly secret: string
  private readonly ttlHours: number
  private readonly secure: boolean

  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService<EnvConfig, true>,
  ) {
    this.secret = this.config.get('JWT_SECRET', { infer: true })
    this.ttlHours = this.config.get('SESSION_TTL_HOURS', { infer: true })
    this.secure = this.config.get('WEBAUTHN_ORIGIN', { infer: true }).startsWith('https://')

    if (this.secret === 'dev-only-insecure-secret-change-me') {
      this.logger.warn('JWT_SECRET не задан — используется дефолт, допустимо только локально')
    }
  }

  async issue(res: Response, payload: SessionPayload): Promise<void> {
    const token = await this.jwt.signAsync(payload, {
      secret: this.secret,
      expiresIn: `${this.ttlHours}h`,
    })
    res.cookie(SESSION_COOKIE, token, buildCookieOptions(this.secure, this.ttlHours))
  }

  /** Возвращает payload или null, если токена нет или он невалиден/просрочен. */
  async verify(token: string | undefined): Promise<SessionPayload | null> {
    if (!token) {
      return null
    }
    try {
      const payload = await this.jwt.verifyAsync<SessionPayload>(token, { secret: this.secret })
      if (!payload?.sub) {
        return null
      }
      return { sub: payload.sub, username: payload.username }
    } catch {
      return null
    }
  }

  clear(res: Response): void {
    res.clearCookie(SESSION_COOKIE, { path: '/' })
  }

  /** Токен из cookie либо из заголовка Authorization (удобно для curl и Swagger). */
  extractToken(request: Request): string | undefined {
    const cookies = request.cookies as Record<string, string> | undefined
    const fromCookie = cookies?.[SESSION_COOKIE]
    if (fromCookie) {
      return fromCookie
    }
    const header = request.headers.authorization
    if (header?.startsWith('Bearer ')) {
      return header.slice('Bearer '.length)
    }
    return undefined
  }
}
// END_BLOCK_SESSION_SERVICE
