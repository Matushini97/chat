// START_MODULE_CONTRACT
//   ID: M-BACKEND-TEST-CHALLENGE-RECOVERY
//   PURPOSE: Юнит-тесты challenge-хранилища и recovery-кодов
//   SCOPE: Одноразовость flowId, TTL, нормализация и хеширование кодов
//   DEPENDS: M-BACKEND-WEBAUTHN-CHALLENGE-STORE, M-BACKEND-RECOVERY-CODES
//   ROLE: TEST
//   MAP_MODE: SUMMARY
// END_MODULE_CONTRACT

import { ChallengeStore } from './challenge.store'
import { generateRecoveryCode, hashRecoveryCode } from './recovery-codes'

describe('ChallengeStore', () => {
  it('выдаёт flowId и возвращает challenge при погашении', () => {
    const store = new ChallengeStore()
    const { flowId } = store.issue({
      kind: 'registration',
      challenge: 'challenge-1',
      userId: 'user-1',
      username: 'alice',
    })

    const entry = store.consume(flowId, 'registration')

    expect(entry?.challenge).toBe('challenge-1')
    expect(entry?.username).toBe('alice')
  })

  it('погашение одноразовое: повторный consume возвращает null', () => {
    const store = new ChallengeStore()
    const { flowId } = store.issue({
      kind: 'authentication',
      challenge: 'challenge-2',
      userId: null,
      username: null,
    })

    expect(store.consume(flowId, 'authentication')).not.toBeNull()
    expect(store.consume(flowId, 'authentication')).toBeNull()
  })

  it('не отдаёт запись, если вид потока не совпадает', () => {
    const store = new ChallengeStore()
    const { flowId } = store.issue({
      kind: 'registration',
      challenge: 'challenge-3',
      userId: 'user-1',
      username: 'alice',
    })

    expect(store.consume(flowId, 'authentication')).toBeNull()
  })

  it('не отдаёт просроченный challenge', async () => {
    const store = new ChallengeStore(5)
    const { flowId } = store.issue({
      kind: 'registration',
      challenge: 'challenge-4',
      userId: 'user-1',
      username: 'alice',
    })

    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(store.consume(flowId, 'registration')).toBeNull()
  })

  it('неизвестный flowId не даёт доступа к challenge', () => {
    const store = new ChallengeStore()
    store.issue({ kind: 'registration', challenge: 'c', userId: 'user-1', username: 'alice' })

    expect(store.consume('подделанный-flow-id', 'registration')).toBeNull()
  })
})

describe('recovery-коды', () => {
  it('генерирует код формата XXXX-XXXX-XXXX без похожих символов', () => {
    const code = generateRecoveryCode()

    expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/)
    expect(code).not.toMatch(/[0O1IL]/)
  })

  it('коды не повторяются', () => {
    const codes = new Set(Array.from({ length: 200 }, () => generateRecoveryCode()))
    expect(codes.size).toBe(200)
  })

  it('хеш не зависит от регистра, пробелов и дефисов', () => {
    const code = 'ABCD-EFGH-JKLM'

    expect(hashRecoveryCode(code)).toBe(hashRecoveryCode('abcd efgh jklm'))
    expect(hashRecoveryCode(code)).toBe(hashRecoveryCode('ABCDEFGHJKLM'))
  })

  it('хеш не содержит исходный код', () => {
    const code = generateRecoveryCode()
    const hash = hashRecoveryCode(code)

    expect(hash).toHaveLength(64)
    expect(hash).not.toContain(code.replace(/-/g, ''))
  })
})
