// START_MODULE_CONTRACT
//   ID: M-BACKEND-TEST-GATEWAY
//   PURPOSE: Юнит-тесты ChatGateway: авторизация по cookie, join/leave, отправка с проверками
//   SCOPE: Моки Socket/Server/сервисов, проверка ack-контрактов и отсутствия подделки авторства
//   DEPENDS: M-BACKEND-REALTIME-GATEWAY
//   ROLE: TEST
//   MAP_MODE: SUMMARY
// END_MODULE_CONTRACT

import type { Server, Socket } from 'socket.io'
import { ChatGateway } from './chat.gateway'
import type { MessagesService } from '../messages/messages.service'
import type { ChatsService } from '../chats/chats.service'
import type { RealtimeBroadcaster } from './realtime.broadcaster'
import type { SocketData } from './realtime.types'

// Валидация подтверждена отдельно: запрет на неучастие в комнате
// проверяется раньше формата chatId, поэтому для проверки DTO берём валидный комнатный id.
import type { SessionService } from '../auth/session.service'
import type { PrismaService } from '../prisma/prisma.service'

const USER_A = '11111111-1111-4111-8111-111111111111'
const USER_B = '22222222-2222-4222-8222-222222222222'
const CHAT_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const CHAT_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const VALID_COOKIE = 'chat_session=valid-token'

function createSocket(data: Partial<SocketData> = {}, cookie = VALID_COOKIE) {
  const emitted: Array<{ event: string; payload: unknown }> = []
  const rooms = new Set<string>()
  const socket = {
    id: 'socket-1',
    data: { ...data } as SocketData,
    handshake: { headers: { cookie } },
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

function createDeps(options: { isMember?: boolean; exists?: boolean; validSession?: boolean } = {}) {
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
  const sessions = {
    verify: jest.fn(async (token: string | undefined) =>
      options.validSession === false || !token ? null : { sub: USER_A, username: 'alice' },
    ),
  }
  const prisma = {
    user: {
      findUnique: jest.fn(async () =>
        options.validSession === false ? null : { id: USER_A, username: 'alice' },
      ),
    },
  }
  const broadcaster = {
    attach: jest.fn(),
    emitNewMessage: jest.fn(),
    emitPresence: jest.fn(),
    onlineUserIds: jest.fn(async () => [USER_A]),
  }
  const server = { in: jest.fn(), to: jest.fn(), use: jest.fn() } as unknown as Server

  return { messages, chats, sessions, prisma, broadcaster, server }
}

function buildGateway(deps: ReturnType<typeof createDeps>): ChatGateway {
  return new ChatGateway(
    deps.messages as unknown as MessagesService,
    deps.chats as unknown as ChatsService,
    deps.sessions as unknown as SessionService,
    deps.prisma as unknown as PrismaService,
    deps.broadcaster as unknown as RealtimeBroadcaster,
  )
}

/** Повторяет Socket.IO: middleware выполняется до connect и заполняет socket.data. */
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

  it('авторизует сокет по сессионной cookie и заполняет data', async () => {
    const deps = createDeps()
    const gateway = buildGateway(deps)
    gateway.afterInit(deps.server)
    const { socket, emitted } = createSocket()

    const passed = await handshake(deps, socket)
    gateway.handleConnection(socket)

    expect(passed).toBe(true)
    expect(deps.sessions.verify).toHaveBeenCalledWith('valid-token')
    expect((socket.data as SocketData).userId).toBe(USER_A)
    expect((socket.data as SocketData).username).toBe('alice')
    expect(emitted[0]).toMatchObject({ event: 'connection:ready' })
  })

  it('отклоняет подключение без cookie и с недействительной сессией', async () => {
    const noCookieDeps = createDeps()
    const gateway = buildGateway(noCookieDeps)
    gateway.afterInit(noCookieDeps.server)
    const anonymous = createSocket({}, '')

    expect(await handshake(noCookieDeps, anonymous.socket)).toBe(false)
    expect((anonymous.socket.data as SocketData).userId).toBeUndefined()

    const invalidDeps = createDeps({ validSession: false })
    const gateway2 = buildGateway(invalidDeps)
    gateway2.afterInit(invalidDeps.server)
    const unknown = createSocket({}, 'chat_session=expired')

    expect(await handshake(invalidDeps, unknown.socket)).toBe(false)
    expect(invalidDeps.prisma.user.findUnique).not.toHaveBeenCalled()
  })

  it('игнорирует подделанный userId в данных сокета: middleware берёт личность из сессии', async () => {
    const deps = createDeps()
    const gateway = buildGateway(deps)
    gateway.afterInit(deps.server)
    const { socket } = createSocket({ userId: USER_B, username: 'bob' })

    await handshake(deps, socket)

    expect((socket.data as SocketData).userId).toBe(USER_A)
    expect((socket.data as SocketData).username).toBe('alice')
  })

  it('подключает к комнате и отдаёт историю в ack', async () => {
    const deps = createDeps()
    const gateway = buildGateway(deps)
    gateway.afterInit(deps.server)
    const { socket, rooms } = createSocket({ userId: USER_A, username: 'alice' })

    const ack = await gateway.onJoinChat(socket, { chatId: CHAT_A })

    expect(ack.ok).toBe(true)
    expect(rooms.has(`chat:${CHAT_A}`)).toBe(true)
    if (ack.ok) {
      expect(ack.messages).toHaveLength(1)
      expect(ack.onlineUserIds).toEqual([USER_A])
    }
  })

  it('запрещает join в чужой чат и несуществующий чат', async () => {
    const deps = createDeps({ isMember: false })
    const gateway = buildGateway(deps)
    gateway.afterInit(deps.server)
    const { socket } = createSocket({ userId: USER_A, username: 'alice' })

    const foreign = await gateway.onJoinChat(socket, { chatId: CHAT_A })
    expect(foreign).toMatchObject({ ok: false, code: 'FORBIDDEN' })

    const missingDeps = createDeps({ exists: false })
    const gateway2 = buildGateway(missingDeps)
    gateway2.afterInit(missingDeps.server)
    const missing = await gateway2.onJoinChat(socket, { chatId: CHAT_A })
    expect(missing).toMatchObject({ ok: false, code: 'NOT_FOUND' })
  })

  it('выходит из предыдущей комнаты при переключении чата', async () => {
    const deps = createDeps()
    const gateway = buildGateway(deps)
    gateway.afterInit(deps.server)
    const { socket, rooms } = createSocket({ userId: USER_A, username: 'alice' })

    await gateway.onJoinChat(socket, { chatId: CHAT_A })
    await gateway.onJoinChat(socket, { chatId: CHAT_B })

    expect(rooms.has(`chat:${CHAT_A}`)).toBe(false)
    expect(rooms.has(`chat:${CHAT_B}`)).toBe(true)
  })

  it('сохраняет сообщение от авторизованного пользователя и рассылает только при отсутствии дубликата', async () => {
    const deps = createDeps()
    const gateway = buildGateway(deps)
    gateway.afterInit(deps.server)
    const { socket } = createSocket({ userId: USER_A, username: 'alice', chatId: CHAT_A })

    const ack = await gateway.onSendMessage(socket, { chatId: CHAT_A, content: 'new', clientId: 'c-1' })

    expect(ack).toMatchObject({ ok: true, duplicate: false })
    // Автор берётся из сокета, а не из payload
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
    const retryAck = await gateway.onSendMessage(socket, { chatId: CHAT_A, content: 'new', clientId: 'c-1' })
    expect(retryAck).toMatchObject({ ok: true, duplicate: true })
    expect(deps.broadcaster.emitNewMessage).toHaveBeenCalledTimes(1)
  })

  it('не принимает отправку от сокета вне комнаты', async () => {
    const deps = createDeps()
    const gateway = buildGateway(deps)
    gateway.afterInit(deps.server)

    const outside = createSocket({ userId: USER_A, username: 'alice', chatId: CHAT_B })
    const ack = await gateway.onSendMessage(outside.socket, { chatId: CHAT_A, content: 'x' })

    expect(ack).toMatchObject({ ok: false, code: 'FORBIDDEN' })
    expect(deps.messages.create).not.toHaveBeenCalled()
  })

  it('валидирует payload: пустое сообщение, отсутствие chatId и слишком длинный текст', async () => {
    const deps = createDeps()
    const gateway = buildGateway(deps)
    gateway.afterInit(deps.server)
    const { socket } = createSocket({ userId: USER_A, username: 'alice', chatId: CHAT_A })

    const empty = await gateway.onSendMessage(socket, { chatId: CHAT_A, content: '   ' })
    expect(empty).toMatchObject({ ok: false, code: 'VALIDATION' })

    // Нет chatId: DTO невалиден, но проверка комнаты идёт раньше, поэтому
    // ожидаем отказ без записи в БД
    const noChat = await gateway.onSendMessage(socket, { content: 'hi' })
    expect(noChat.ok).toBe(false)

    const tooLong = await gateway.onSendMessage(socket, { chatId: CHAT_A, content: 'x'.repeat(2001) })
    expect(tooLong).toMatchObject({ ok: false, code: 'VALIDATION' })

    expect(deps.messages.create).not.toHaveBeenCalled()
  })

  it('отклоняет сообщение с невалидным UUID комнаты на уровне DTO', async () => {
    const deps = createDeps()
    const gateway = buildGateway(deps)
    gateway.afterInit(deps.server)
    // Сокет «в комнате» с тем же невалидным id — тогда до проверки формата дело не дойдёт
    const { socket } = createSocket({ userId: USER_A, username: 'alice', chatId: 'not-uuid' })

    const invalid = await gateway.onSendMessage(socket, { chatId: 'not-uuid', content: 'hi' })

    expect(invalid).toMatchObject({ ok: false, code: 'VALIDATION' })
    expect(deps.messages.create).not.toHaveBeenCalled()
  })

  it('преобразует ошибки домена в коды ack', async () => {
    const deps = createDeps()
    const gateway = buildGateway(deps)
    gateway.afterInit(deps.server)
    const { socket } = createSocket({ userId: USER_A, username: 'alice', chatId: CHAT_A })

    deps.messages.create.mockRejectedValueOnce(Object.assign(new Error('Чат не найден'), { status: 404 }))
    expect(await gateway.onSendMessage(socket, { chatId: CHAT_A, content: 'x' })).toMatchObject({
      ok: false,
      code: 'NOT_FOUND',
    })

    deps.messages.create.mockRejectedValueOnce(Object.assign(new Error('Не участник'), { status: 403 }))
    expect(await gateway.onSendMessage(socket, { chatId: CHAT_A, content: 'x' })).toMatchObject({
      ok: false,
      code: 'FORBIDDEN',
    })

    deps.messages.create.mockRejectedValueOnce(new Error('boom'))
    expect(await gateway.onSendMessage(socket, { chatId: CHAT_A, content: 'x' })).toMatchObject({
      ok: false,
      code: 'INTERNAL',
    })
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
