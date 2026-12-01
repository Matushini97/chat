// START_MODULE_CONTRACT
//   ID: M-FRONT-TEST-MESSAGES-STORE
//   PURPOSE: Тесты стора сообщений: история из REST, слияние с live-сообщениями, отправка, retry
//   SCOPE: load/receive/send/retry с моками API и сокета
//   DEPENDS: M-FRONT-MESSAGES-STORE
//   ROLE: TEST
//   MAP_MODE: SUMMARY
// END_MODULE_CONTRACT

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { ChatSocket } from '../realtime/socket'
import type { Message, MessageAck } from '../api/types'

const getMessagesMock = vi.fn()
const sendMessageRestMock = vi.fn()

vi.mock('../api/chats.api', () => ({
  getMessages: (...args: unknown[]) => getMessagesMock(...args),
  sendMessageRest: (...args: unknown[]) => sendMessageRestMock(...args),
  listChats: vi.fn(),
  markChatRead: vi.fn(),
  createChat: vi.fn(),
  getChat: vi.fn(),
}))

const { useMessagesStore } = await import('./messages.store')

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

type SendPayload = { clientId: string; content: string }

function fakeSocket(ack: MessageAck | null | ((payload: SendPayload) => MessageAck)): ChatSocket {
  return {
    connected: true,
    sendMessage: vi.fn(async (payload: SendPayload) => (typeof ack === 'function' ? ack(payload) : ack)),
  } as unknown as ChatSocket
}

describe('messages store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    getMessagesMock.mockReset()
    sendMessageRestMock.mockReset()
  })

  it('загружает историю и выставляет hasMore', async () => {
    getMessagesMock.mockResolvedValue({ items: [serverMessage()], hasMore: true })
    const store = useMessagesStore()

    await store.load('chat-1')

    const state = store.getState('chat-1')
    expect(state.items).toHaveLength(1)
    expect(state.hasMore).toBe(true)
    expect(state.loaded).toBe(true)
  })

  it('не теряет live-сообщение, пришедшее во время загрузки истории', async () => {
    const store = useMessagesStore()
    let resolvePage: (value: { items: Message[]; hasMore: boolean }) => void = () => {}
    getMessagesMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvePage = resolve
        }),
    )

    const loading = store.load('chat-1')
    store.receive(serverMessage({ id: 'live-1', content: 'live', createdAt: '2026-01-01T10:00:05.000Z' }))
    resolvePage({ items: [serverMessage({ id: 'rest-1', content: 'rest' })], hasMore: false })
    await loading

    const items = store.getState('chat-1').items
    expect(items.map((item) => item.id)).toEqual(['rest-1', 'live-1'])
  })

  it('не дублирует сообщение, присутствующее и в REST-истории, и в ack сокета', async () => {
    const store = useMessagesStore()
    getMessagesMock.mockResolvedValue({ items: [serverMessage({ id: 'm-1' })], hasMore: false })

    store.receive(serverMessage({ id: 'm-1' }))
    await store.load('chat-1')

    expect(store.getState('chat-1').items).toHaveLength(1)
  })

  it('сохраняет ошибку загрузки истории', async () => {
    getMessagesMock.mockRejectedValue(new Error('boom'))
    const store = useMessagesStore()

    await store.load('chat-1')

    expect(store.getState('chat-1').error).toBe('boom')
  })

  it('не перезагружает историю повторно без force', async () => {
    getMessagesMock.mockResolvedValue({ items: [], hasMore: false })
    const store = useMessagesStore()

    await store.load('chat-1')
    await store.load('chat-1')

    expect(getMessagesMock).toHaveBeenCalledTimes(1)
  })

  it('догружает старые сообщения по курсору', async () => {
    getMessagesMock.mockResolvedValueOnce({ items: [serverMessage({ id: 'm-2' })], hasMore: true })
    const store = useMessagesStore()
    await store.load('chat-1')

    getMessagesMock.mockResolvedValueOnce({
      items: [serverMessage({ id: 'm-1', createdAt: '2026-01-01T09:00:00.000Z' })],
      hasMore: false,
    })
    await store.loadOlder('chat-1')

    expect(getMessagesMock).toHaveBeenLastCalledWith('chat-1', {
      before: '2026-01-01T10:00:00.000Z',
      limit: 50,
    })
    const state = store.getState('chat-1')
    expect(state.items.map((item) => item.id)).toEqual(['m-1', 'm-2'])
    expect(state.hasMore).toBe(false)
  })

  it('отправляет через сокет и заменяет оптимистичное сообщение', async () => {
    const store = useMessagesStore()
    // Сервер возвращает тот же clientId, что прислал клиент — на этом строится дедупликация
    const socket = fakeSocket((payload) => ({
      ok: true,
      duplicate: false,
      message: serverMessage({ id: 'm-2', clientId: payload.clientId, content: payload.content }),
    }))

    await store.send(socket, { chatId: 'chat-1', userId: 'user-1', username: 'alice', content: ' hi ' })

    const items = store.getState('chat-1').items
    expect(items).toHaveLength(1)
    expect(items[0].id).toBe('m-2')
    expect(items[0].status).toBe('sent')
    expect(items[0].content).toBe('hi')
    expect(sendMessageRestMock).not.toHaveBeenCalled()
  })

  it('использует REST, если сокет не подключён', async () => {
    sendMessageRestMock.mockResolvedValue(serverMessage({ id: 'm-3' }))
    const store = useMessagesStore()
    const socket = { connected: false } as unknown as ChatSocket

    await store.send(socket, { chatId: 'chat-1', userId: 'user-1', username: 'alice', content: 'hi' })

    expect(sendMessageRestMock).toHaveBeenCalledTimes(1)
    expect(store.getState('chat-1').items[0].id).toBe('m-3')
  })

  it('помечает сообщение failed при ошибке ack и повторяет отправку', async () => {
    const store = useMessagesStore()
    const failing = fakeSocket({ ok: false, error: 'нет прав', code: 'FORBIDDEN' })

    await store.send(failing, { chatId: 'chat-1', userId: 'user-1', username: 'alice', content: 'hi' })

    const failed = store.getState('chat-1').items[0]
    expect(failed.status).toBe('failed')

    sendMessageRestMock.mockImplementation(async (_chatId: string, body: { clientId: string }) =>
      serverMessage({ id: 'm-4', clientId: body.clientId }),
    )
    await store.retry({ connected: false } as unknown as ChatSocket, failed, { userId: 'user-1', username: 'alice' })

    const items = store.getState('chat-1').items
    expect(items).toHaveLength(1)
    expect(items[0].id).toBe('m-4')
  })

  it('не отправляет пустое сообщение', async () => {
    const store = useMessagesStore()
    const socket = fakeSocket(null)

    await store.send(socket, { chatId: 'chat-1', userId: 'user-1', username: 'alice', content: '   ' })

    expect(store.getState('chat-1').items).toHaveLength(0)
    expect(socket.sendMessage).not.toHaveBeenCalled()
  })
})
