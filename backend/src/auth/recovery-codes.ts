// START_MODULE_CONTRACT
//   ID: M-BACKEND-RECOVERY-CODES
//   PURPOSE: Одноразовые коды восстановления доступа к аккаунту
//   SCOPE: Генерация человекочитаемых кодов, хеширование, поиск и погашение
//   DEPENDS: M-BACKEND-PRISMA-SERVICE
//   ROLE: LIB
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   generateRecoveryCode — Сгенерировать код вида XXXX-XXXX-XXXX
//   hashRecoveryCode — Нормализовать и захешировать код
//   RecoveryCodeService — Работа с кодами в БД
//   GENERATE — Генерация и хеширование кодов восстановления
//   RECOVERY_SERVICE — Выпуск и погашение кодов в БД
// END_MODULE_MAP

import { Injectable } from '@nestjs/common'
import { createHash, randomInt } from 'node:crypto'
import { PrismaService } from '../prisma/prisma.service'

/** Алфавит без похожих символов (0/O, 1/I/L) — код вводят руками. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const GROUPS = 3
const GROUP_SIZE = 4

// START_BLOCK_GENERATE
export function generateRecoveryCode(): string {
  const groups: string[] = []
  for (let group = 0; group < GROUPS; group += 1) {
    let chunk = ''
    for (let index = 0; index < GROUP_SIZE; index += 1) {
      chunk += ALPHABET[randomInt(ALPHABET.length)]
    }
    groups.push(chunk)
  }
  return groups.join('-')
}

/**
 * Хеш без соли допустим только потому, что код одноразовый и его энтропия
 * не зависит от пользователя (20 символов из алфавита 31 — около 99 бит).
 * В БД открытый код не хранится никогда.
 */
export function hashRecoveryCode(code: string): string {
  const normalized = code.replace(/[\s-]/g, '').toUpperCase()
  return createHash('sha256').update(normalized).digest('hex')
}
// END_BLOCK_GENERATE

// START_BLOCK_RECOVERY_SERVICE
@Injectable()
export class RecoveryCodeService {
  constructor(private readonly prisma: PrismaService) {}

  async issue(userId: string, count = 1): Promise<string[]> {
    const codes: string[] = []
    for (let index = 0; index < count; index += 1) {
      const code = generateRecoveryCode()
      await this.prisma.recoveryCode.create({
        data: { userId, codeHash: hashRecoveryCode(code) },
      })
      codes.push(code)
    }
    return codes
  }

  /** Возвращает userId владельца кода, если код существует и ещё не использован. */
  async findOwner(code: string): Promise<string | null> {
    const record = await this.prisma.recoveryCode.findFirst({
      where: { codeHash: hashRecoveryCode(code), usedAt: null },
      select: { id: true, userId: true },
    })
    return record?.userId ?? null
  }

  /** Погашение: помечаем использованным и снимаем все прочие коды этого пользователя. */
  async consume(userId: string, code: string): Promise<boolean> {
    const hash = hashRecoveryCode(code)
    const record = await this.prisma.recoveryCode.findFirst({
      where: { userId, codeHash: hash, usedAt: null },
      select: { id: true },
    })
    if (!record) {
      return false
    }
    await this.prisma.$transaction([
      this.prisma.recoveryCode.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
      // Коды восстановления одноразовые в рамках набора: после входа выпускаем новые
      this.prisma.recoveryCode.updateMany({
        where: { userId, usedAt: null, id: { not: record.id } },
        data: { usedAt: new Date() },
      }),
    ])
    return true
  }

  async countUnused(userId: string): Promise<number> {
    return this.prisma.recoveryCode.count({ where: { userId, usedAt: null } })
  }
}
// END_BLOCK_RECOVERY_SERVICE
