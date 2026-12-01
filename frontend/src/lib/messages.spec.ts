// START_MODULE_CONTRACT
//   ID: M-FRONT-TEST-MESSAGES-LIB
//   PURPOSE: Юнит-тесты слияния сообщений: дедупликация, замена pending, сортировка
//   SCOPE: upsertMessage, prependMessages, markMessageFailed
//   DEPENDS: M-FRONT-MESSAGES-LIB
//   ROLE: TEST
//   MAP_MODE: SUMMARY
// END_MODULE_CONTRACT

import { describe, expect, it } from 'vitest'
import { markMessageFailed, prependMessages, sortMessages, toChatMessage, upsertMessage } from './messages'
import type { ChatMessage, Message } from '../api/types'

function serverMessage(overrides: Partial<Message> = {}): Message {
  return {
    id: 'm-1',
    chatId: 'chat-1',
    content: 'hello',
    createdAt: '2026-01-01T10:00:00.000Z',
    user: { id: 'user-1', username: 'alice' },
    ...overrides,
  }
}

function pending(overrides: Partial<ChatMessage> = {}): ChatMessage {
  return {
    ...toChatMessage(serverMessage({ id: 'pending-c-1' }), 'sending'),
    clientId: 'c-1',
    ...overrides,
  }
}

describe('messages lib', () => {
  it('не добавляет сообщение с уже известным id', () => {
    const existing = [toChatMessage(serverMessage())]
    const next = upsertMessage(existing, toChatMessage(serverMessage({ content: 'edited' })))

    expect(next).toHaveLength(1)
    expect(next[0].content).toBe('hello')
  })

  it('заменяет оптимистичное сообщение серверным по clientId', () => {
    const state = [pending()]
    const ack = toChatMessage(serverMessage({ id: 'm-9', clientId: 'c-1', createdAt: '2026-01-01T10:00:01.000Z' }))

    const next = upsertMessage(state, ack)

    expect(next).toHaveLength(1)
    expect(next[0].id).toBe('m-9')
    expect(next[0].status).toBe('sent')
  })

  it('не подменяет уже доставленное сообщение с тем же clientId', () => {
    const delivered = toChatMessage(serverMessage({ id: 'm-9', clientId: 'c-1' }))
    const duplicateEcho = toChatMessage(serverMessage({ id: 'm-10', clientId: 'c-1' }))

    const next = upsertMessage([delivered], duplicateEcho)

    expect(next).toHaveLength(2)
  })

  it('сортирует по времени создания', () => {
    const later = toChatMessage(serverMessage({ id: 'm-2', createdAt: '2026-01-01T12:00:00.000Z' }))
    const earlier = toChatMessage(serverMessage({ id: 'm-1', createdAt: '2026-01-01T09:00:00.000Z' }))

    expect(sortMessages([later, earlier]).map((item) => item.id)).toEqual(['m-1', 'm-2'])
  })

  it('добавляет старую страницу без дублей', () => {
    const current = [toChatMessage(serverMessage({ id: 'm-5', createdAt: '2026-01-01T15:00:00.000Z' }))]
    const older = [
      serverMessage({ id: 'm-3', createdAt: '2026-01-01T13:00:00.000Z' }),
      serverMessage({ id: 'm-5', createdAt: '2026-01-01T15:00:00.000Z' }),
    ]

    const next = prependMessages(current, older)

    expect(next.map((item) => item.id)).toEqual(['m-3', 'm-5'])
  })

  it('помечает сообщение как недоставленное', () => {
    const next = markMessageFailed([pending()], 'c-1', 'нет сети')

    expect(next[0].status).toBe('failed')
    expect(next[0].error).toBe('нет сети')
  })
})
