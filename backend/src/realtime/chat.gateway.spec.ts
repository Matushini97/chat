// START_MODULE_CONTRACT
//   ID: M-BACKEND-TEST-GATEWAY
//   PURPOSE: Юнит-тесты ChatGateway: handshake-middleware, join/leave комнаты, отправка с проверками
//   SCOPE: Моки Socket/Server/сервисов, проверка ack-контрактов и порядка событий
//   DEPENDS: M-BACKEND-REALTIME-GATEWAY
//   ROLE: TEST
//   MAP_MODE: SUMMARY
// END_MODULE_CONTRACT

import type { Server, Socket } from 'socket.io'
import { ChatGateway } from './chat.gateway'
import type { MessagesService } from '../messages/messages.service'
import type { ChatsService } from '../chats/chats.service'
import type { UsersService } from '../users/users.service'
import type { RealtimeBroadcaster } from './realtime.broadcaster'
import type { SocketData } from './realtime.types'

const USER_A = '11111111-1111-4111-8111-111111111111'
const USER_B = '22222222-2222-4222-8222-222222222222'
const CHAT_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const CHAT_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'

function createSocket(data: Partial<SocketData> = {}, handshake: Record<string, unknown> = {}) {
  const emitted: Array<{ event: string; payload: unknown }> = []
  const rooms = new Set<string>()
  const socket = {
    id: 'socket-1',
    data: { ...data } as SocketData,
    handshake: { auth: { userId: USER_A }, query: {}, ...handshake },
    emit: jest.fn((event: string, payload: unknown) => {
      emitted.push({ event, payload })
      return true
    }),
    join: jest.fn(async (room: string) => {
      rooms.add(room)
    }),
    leave: jest.fn(async (room: string) => {
      rooms.delete(room)
    }),
    disconnect: jest.fn(),
    rooms,
  }
  return { socket: socket as unknown as Socket, emitted, rooms }
}

function createDeps(options: { isMember?: boolean; exists?: boolean; userFound?: boolean } = {}) {
  const messages = {
    findHistory: jest.fn(async () => ({
      items: [
        {
          id: 'm-1',
          chatId: CHAT_A,
          content: 'history',
          createdAt: '2026-01-01T10:00:00.000Z',
          user: { id: USER_A, username: 'alice' },
        },
      ],
      hasMore: false,
    })),
    create: jest.fn(async () => ({
      message: {
        id: 'm-2',
        chatId: CHAT_A,
        content: 'new',
        createdAt: '2026-01-01T11:00:00.000Z',
        user: { id: USER_A, username: 'alice' },
        clientId: 'c-1',
      },
      duplicate: false,
    })),
  }
  const chats = {
    exists: jest.fn(async () => options.exists ?? true),
    isMember: jest.fn(async () => options.isMember ?? true),
  }
  const users = {
    findOne: jest.fn(async () => {
      if (options.userFound === false) {
        throw new Error('not found')
      }
      return { id: USER_A, username: 'alice', createdAt: new Date() }
    }),
    exists: jest.fn(async () => options.userFound ?? true),
  }
  const broadcaster = {
    attach: jest.fn(),
    emitNewMessage: jest.fn(),
    emitPresence: jest.fn(),
    onlineUserIds: jest.fn(async () => [USER_A]),
  }
  const server = { in: jest.fn(), to: jest.fn(), use: jest.fn() } as unknown as Server

  return { messages, chats, users, broadcaster, server }
}

function buildGateway(deps: ReturnType<typeof createDeps>): ChatGateway {
  return new ChatGateway(
    deps.messages as unknown as MessagesService,
    deps.chats as unknown as ChatsService,
    deps.users as unknown as UsersService,
    deps.broadcaster as unknown as RealtimeBroadcaster,
  )
}

/** Повторяет поведение Socket.IO: middleware выполняется до connect и заполняет socket.data. */
async function handshake(deps: ReturnType<typeof createDeps>, socket: Socket): Promise<boolean> {
  const useMock = deps.server.use as unknown as jest.Mock
  const middleware = useMock.mock.calls.at(-1)?.[0] as
    | ((socket: Socket, next: (error?: Error) => void) => Promise<void>)
    | undefined
  let error: Error | undefined
  await middleware?.(socket, (nextError?: Error) => {
    error = nextError
  })
  return error === undefined
}

describe('ChatGateway', () => {
  it('регистрирует middleware и сервер при инициализации', () => {
    const deps = createDeps()
    const gateway = buildGateway(deps)

    gateway.afterInit(deps.server)

    expect(deps.server.use).toHaveBeenCalledTimes(1)
    expect(deps.broadcaster.attach).toHaveBeenCalledWith(deps.server)
  })

  it('middleware заполняет данные сокета и пропускает валидного пользователя', async () => {
    const deps = createDeps()
    const gateway = buildGateway(deps)
    gateway.afterInit(deps.server)
    const { socket, emitted } = createSocket()

    const passed = await handshake(deps, socket)
    gateway.handleConnection(socket)

    expect(passed).toBe(true)
    expect((socket.data as SocketData).userId).toBe(USER_A)
    expect((socket.data as SocketData).username).toBe('alice')
    expect(emitted[0]).toMatchObject({ event: 'connection:ready' })
  })

  it('middleware отклоняет подключение без userId и для неизвестного пользователя', async () => {
    const gateway = buildGateway(createDeps())
    const missing = createDeps()
    const g2 = buildGateway(missing)
    g2.afterInit(missing.server)
    const anonymous = createSocket({}, { auth: {}, query: {} })

    expect(await handshake(missing, anonymous.socket)).toBe(false)
    expect(anonymous.socket.disconnect).not.toHaveBeenCalled()

    const unknownDeps = createDeps({ userFound: false })
    const g3 = buildGateway(unknownDeps)
    g3.afterInit(unknownDeps.server)
    const unknown = createSocket()

    expect(await handshake(unknownDeps, unknown.socket)).toBe(false)
    expect(gateway).toBeDefined()
  })

  it('подключает к комнате и отдаёт историю в ack', async () => {
    const deps = createDeps()
    const gateway = buildGateway(deps)
    gateway.afterInit(deps.server)
    const { socket, rooms } = createSocket({ userId: USER_A, username: 'alice' })
    await handshake(deps, socket)

    const ack = await gateway.onJoinChat(socket, { chatId: CHAT_A, userId: USER_A })

    expect(ack.ok).toBe(true)
    expect(rooms.has(`chat:${CHAT_A}`)).toBe(true)
    if (ack.ok) {
      expect(ack.messages).toHaveLength(1)
      expect(ack.onlineUserIds).toEqual([USER_A])
    }
  })

  it('запрещает join в чужой чат и при несовпадении userId', async () => {
    const deps = createDeps({ isMember: false })
    const gateway = buildGateway(deps)
    gateway.afterInit(deps.server)
    const { socket } = createSocket({ userId: USER_A, username: 'alice' })

    const foreign = await gateway.onJoinChat(socket, { chatId: CHAT_A, userId: USER_A })
    expect(foreign).toMatchObject({ ok: false, code: 'FORBIDDEN' })

    const spoofed = await gateway.onJoinChat(socket, { chatId: CHAT_A, userId: USER_B })
    expect(spoofed).toMatchObject({ ok: false, code: 'FORBIDDEN' })
  })

  it('выходит из предыдущей комнаты при переключении чата', async () => {
    const deps = createDeps()
    const gateway = buildGateway(deps)
    gateway.afterInit(deps.server)
    const { socket, rooms } = createSocket({ userId: USER_A, username: 'alice' })

    await gateway.onJoinChat(socket, { chatId: CHAT_A, userId: USER_A })
    await gateway.onJoinChat(socket, { chatId: CHAT_B, userId: USER_A })

    expect(rooms.has(`chat:${CHAT_A}`)).toBe(false)
    expect(rooms.has(`chat:${CHAT_B}`)).toBe(true)
  })

  it('сохраняет сообщение и рассылает его только при отсутствии дубликата', async () => {
    const deps = createDeps()
    const gateway = buildGateway(deps)
    gateway.afterInit(deps.server)
    const { socket } = createSocket({ userId: USER_A, username: 'alice', chatId: CHAT_A })

    const ack = await gateway.onSendMessage(socket, {
      chatId: CHAT_A,
      userId: USER_A,
      content: 'new',
      clientId: 'c-1',
    })

    expect(ack).toMatchObject({ ok: true, duplicate: false })
    expect(deps.messages.create).toHaveBeenCalledWith(CHAT_A, {
      userId: USER_A,
      content: 'new',
      clientId: 'c-1',
    })
    expect(deps.broadcaster.emitNewMessage).toHaveBeenCalledTimes(1)

    deps.messages.create.mockResolvedValueOnce({
      message: {
        id: 'm-2',
        chatId: CHAT_A,
        content: 'new',
        createdAt: '2026-01-01T11:00:00.000Z',
        user: { id: USER_A, username: 'alice' },
        clientId: 'c-1',
      },
      duplicate: true,
    })
    const retryAck = await gateway.onSendMessage(socket, {
      chatId: CHAT_A,
      userId: USER_A,
      content: 'new',
      clientId: 'c-1',
    })
    expect(retryAck).toMatchObject({ ok: true, duplicate: true })
    expect(deps.broadcaster.emitNewMessage).toHaveBeenCalledTimes(1)
  })

  it('не принимает отправку от сокета вне комнаты и от чужого пользователя', async () => {
    const deps = createDeps()
    const gateway = buildGateway(deps)
    gateway.afterInit(deps.server)

    const outside = createSocket({ userId: USER_A, username: 'alice', chatId: CHAT_B })
    const outsideAck = await gateway.onSendMessage(outside.socket, { chatId: CHAT_A, userId: USER_A, content: 'x' })
    expect(outsideAck).toMatchObject({ ok: false, code: 'FORBIDDEN' })

    const spoofed = createSocket({ userId: USER_A, username: 'alice', chatId: CHAT_A })
    const spoofedAck = await gateway.onSendMessage(spoofed.socket, { chatId: CHAT_A, userId: USER_B, content: 'x' })
    expect(spoofedAck).toMatchObject({ ok: false, code: 'FORBIDDEN' })
    expect(deps.messages.create).not.toHaveBeenCalled()
  })

  it('валидирует payload: пустое сообщение и невалидный UUID', async () => {
    const deps = createDeps()
    const gateway = buildGateway(deps)
    gateway.afterInit(deps.server)
    const { socket } = createSocket({ userId: USER_A, username: 'alice', chatId: CHAT_A })

    const empty = await gateway.onSendMessage(socket, { chatId: CHAT_A, userId: USER_A, content: '   ' })
    const invalid = await gateway.onSendMessage(socket, { chatId: 'not-uuid', userId: USER_A, content: 'hi' })

    expect(empty).toMatchObject({ ok: false, code: 'VALIDATION' })
    expect(invalid).toMatchObject({ ok: false, code: 'VALIDATION' })
  })

  it('преобразует ошибки домена в коды ack', async () => {
    const deps = createDeps()
    const gateway = buildGateway(deps)
    gateway.afterInit(deps.server)
    const { socket } = createSocket({ userId: USER_A, username: 'alice', chatId: CHAT_A })

    deps.messages.create.mockRejectedValueOnce(Object.assign(new Error('Чат не найден'), { status: 404 }))
    const notFound = await gateway.onSendMessage(socket, { chatId: CHAT_A, userId: USER_A, content: 'x' })
    expect(notFound).toMatchObject({ ok: false, code: 'NOT_FOUND' })

    deps.messages.create.mockRejectedValueOnce(Object.assign(new Error('Не участник'), { status: 403 }))
    const forbidden = await gateway.onSendMessage(socket, { chatId: CHAT_A, userId: USER_A, content: 'x' })
    expect(forbidden).toMatchObject({ ok: false, code: 'FORBIDDEN' })

    deps.messages.create.mockRejectedValueOnce(new Error('boom'))
    const internal = await gateway.onSendMessage(socket, { chatId: CHAT_A, userId: USER_A, content: 'x' })
    expect(internal).toMatchObject({ ok: false, code: 'INTERNAL' })
  })

  it('отправляет offline только когда у пользователя не осталось сокетов в комнате', async () => {
    const deps = createDeps()
    const gateway = buildGateway(deps)
    deps.broadcaster.onlineUserIds.mockResolvedValue([])
    gateway.server = { in: jest.fn(() => ({ fetchSockets: async () => [] })) } as unknown as Server
    const { socket } = createSocket({ userId: USER_A, username: 'alice', chatId: CHAT_A })

    await gateway.handleDisconnect(socket)

    expect(deps.broadcaster.emitPresence).toHaveBeenCalledWith(
      CHAT_A,
      expect.objectContaining({ status: 'offline', userId: USER_A }),
    )
  })

  it('не отправляет offline, если у пользователя остался другой сокет в комнате', async () => {
    const deps = createDeps()
    const gateway = buildGateway(deps)
    gateway.server = {
      in: jest.fn(() => ({ fetchSockets: async () => [{ data: { userId: USER_A } }] })),
    } as unknown as Server
    const { socket } = createSocket({ userId: USER_A, username: 'alice', chatId: CHAT_A })

    await gateway.handleDisconnect(socket)

    expect(deps.broadcaster.emitPresence).not.toHaveBeenCalled()
  })
})
