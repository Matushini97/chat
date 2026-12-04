// START_MODULE_CONTRACT
//   ID: M-BACKEND-WEBAUTHN-CHALLENGE-STORE
//   PURPOSE: Хранилище WebAuthn-challenge, адресуемое по одноразовому flowId
//   SCOPE: Создание потока регистрации/входа, атомарное погашение по flowId, очистка по TTL
//   DEPENDS: none
//   ROLE: LIB
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   ChallengeKind — Назначение потока (регистрация или вход)
//   ChallengeEntry — Данные потока: challenge, пользователь, имя
//   IssueChallengeResult — flowId и сохранённая запись
//   ChallengeStore — In-memory хранилище challenge по flowId
//   CHALLENGE_STORE — Хранение challenge по flowId с одноразовым погашением
// END_MODULE_MAP

import { randomUUID } from 'node:crypto'

export type ChallengeKind = 'registration' | 'authentication'

export interface ChallengeEntry {
  kind: ChallengeKind
  challenge: string
  /** id пользователя, если он уже известен (регистрация, вход по имени). */
  userId: string | null
  /** Имя, заявленное при регистрации — проверяется при верификации. */
  username: string | null
  expiresAt: number
}

export interface IssueChallengeResult {
  flowId: string
  entry: ChallengeEntry
}

const TTL_MS = 5 * 60 * 1000

// START_BLOCK_CHALLENGE_STORE
/**
 * Challenge — одноразовый nonce от WebAuthn. Сервер обязан помнить, что выдал его
 * сам, иначе ответ можно переиграть.
 *
 * Адресация по flowId решает проблему, которой не было бы при хранении «по пользователю»:
 * при verify браузер не сообщает ни userId, ни имя, поэтому без flowId пришлось бы
 * перебирать активные записи — а это позволило бы подставить чужой challenge.
 * flowId — непрозрачный идентификатор, его возвращает клиент вместе с ответом.
 *
 * Хранилище in-memory: при нескольких инстансах backend его нужно заменить на Redis.
 */
export class ChallengeStore {
  private readonly entries = new Map<string, ChallengeEntry>()

  constructor(private readonly ttlMs = TTL_MS) {}

  issue(data: Omit<ChallengeEntry, 'expiresAt'>): IssueChallengeResult {
    this.cleanup()
    const flowId = randomUUID()
    const entry: ChallengeEntry = { ...data, expiresAt: Date.now() + this.ttlMs }
    this.entries.set(flowId, entry)
    return { flowId, entry }
  }

  /** Погашение одноразовое: запись удаляется до проверки срока. */
  consume(flowId: string, kind: ChallengeKind): ChallengeEntry | null {
    this.cleanup()
    const entry = this.entries.get(flowId)
    if (!entry) {
      return null
    }
    this.entries.delete(flowId)
    if (entry.kind !== kind || entry.expiresAt <= Date.now()) {
      return null
    }
    return entry
  }

  /** Откат неудачной попытки не нужен: клиент запрашивает новые опции. */

  private cleanup(): void {
    const now = Date.now()
    for (const [flowId, entry] of this.entries) {
      if (entry.expiresAt <= now) {
        this.entries.delete(flowId)
      }
    }
  }
}
// END_BLOCK_CHALLENGE_STORE
