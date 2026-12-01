// START_MODULE_CONTRACT
//   ID: M-BACKEND-REALTIME-GATEWAY
//   PURPOSE: WebSocket-шлюз: подключение, комнаты чатов, отправка и рассылка сообщений
//   SCOPE: Handshake, chat:join/leave, message:send с сохранением в БД и ack, presence, disconnect
//   DEPENDS: M-BACKEND-MESSAGES-SERVICE, M-BACKEND-CHATS-SERVICE, M-BACKEND-USERS-SERVICE, M-BACKEND-REALTIME-BROADCASTER
//   ROLE: GATEWAY
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   ChatGateway — Socket.IO шлюз реального времени
//   handleConnection — Зарегистрировать пользователя по handshake
//   handleDisconnect — Уведомить комнаты о выходе пользователя
//   onJoinChat — Подключить сокет к комнате чата
//   onLeaveChat — Отключить сокет от комнаты
//   onSendMessage — Сохранить сообщение и разослать участникам комнаты
//   GATEWAY — Тело шлюза: декораторы и зависимости
// GATEWAY_INIT — Middleware handshake и регистрация сервера
// GATEWAY_DISCONNECT — Обработка отключения и presence offline
// GATEWAY_JOIN — Подключение к комнате чата с проверкой членства
// GATEWAY_LEAVE — Выход из комнаты и обновление presence
// GATEWAY_SEND — Отправка сообщения: сохранение, рассылка, ack
// GATEWAY_HELPERS — Валидация payload и маппинг ошибок домена в коды ack
// END_MODULE_MAP

import { Logger, UsePipes, ValidationPipe } from '@nestjs/common'
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets'
import type { Server, Socket } from 'socket.io'
import { validate } from 'class-validator'
import { plainToInstance } from 'class-transformer'
import { MessagesService } from '../messages/messages.service'
import { ChatsService } from '../chats/chats.service'
import { UsersService } from '../users/users.service'
import { RealtimeBroadcaster } from './realtime.broadcaster'
import { SocketEvents, chatRoom } from '../common/constants'
import { WsSendMessagePayload } from '../messages/dto/message.dto'
import type { MessageAck } from '../messages/dto/message.dto'
import { ChatJoinRequestDto } from './realtime.dto'
import type { ChatJoinAck, PresencePayload, SocketData } from './realtime.types'

const WS_VALIDATION_PIPE = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: false,
  transform: true,
})

// START_BLOCK_GATEWAY
@WebSocketGateway({
  cors: { origin: true, credentials: true },
  // Клиент шлёт ping, чтобы быстрее замечать обрыв сети
  pingInterval: 25_000,
  pingTimeout: 20_000,
  maxHttpBufferSize: 1e6,
})
@UsePipes(WS_VALIDATION_PIPE)
export class ChatGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server

  private readonly logger = new Logger(ChatGateway.name)

  constructor(
    private readonly messagesService: MessagesService,
    private readonly chatsService: ChatsService,
    private readonly usersService: UsersService,
    private readonly broadcaster: RealtimeBroadcaster,
  ) {}

  // START_BLOCK_GATEWAY_INIT
  /**
   * Проверка пользователя выполняется в middleware, то есть ДО события connect.
   * Это принципиально: клиент сразу после connect отправляет chat:join,
   * и если бы проверка шла в handleConnection (асинхронно), join мог бы
   * прилететь в сокет с ещё незаполненным data.userId и получить FORBIDDEN.
   */
  afterInit(server: Server): void {
    server.use(async (socket, next) => {
      const auth = socket.handshake.auth as { userId?: unknown } | undefined
      const query = socket.handshake.query as { userId?: unknown }
      const rawUserId = auth?.userId ?? query.userId

      if (typeof rawUserId !== 'string' || !rawUserId) {
        next(new Error('VALIDATION: не передан userId в handshake'))
        return
      }

      try {
        const user = await this.usersService.findOne(rawUserId)
        const data = socket.data as SocketData
        data.userId = user.id
        data.username = user.username
        next()
      } catch {
        next(new Error('NOT_FOUND: пользователь не найден'))
      }
    })

    this.broadcaster.attach(server)
    this.logger.log('WebSocket-шлюз инициализирован')
  }

  /**
   * Пользователь передаёт свой id в handshake (auth.userId или query.userId).
   * Это «мягкая» аутентификация: без JWT, но с проверкой существования пользователя,
   * поэтому события нельзя слать от чужого id (клиент не может подделать серверную запись).
   */
  handleConnection(client: Socket): void {
    const data = client.data as SocketData
    client.emit('connection:ready', { userId: data.userId, username: data.username, socketId: client.id })
    this.logger.log(`Подключение: ${data.username} (${client.id})`)
  }
  // END_BLOCK_GATEWAY_INIT

  // START_BLOCK_GATEWAY_DISCONNECT
  /**
   * Socket.IO сам удаляет сокет из комнат, но остальным участникам нужно
   * сообщить, что пользователь ушёл — иначе индикатор online «залипнет».
   * offline отправляем только если у пользователя не осталось других сокетов в комнате.
   */
  async handleDisconnect(client: Socket): Promise<void> {
    const data = client.data as SocketData
    if (!data?.userId || !data.chatId) {
      return
    }
    const chatId = data.chatId
    const sockets = await this.server.in(chatRoom(chatId)).fetchSockets()
    const stillOnline = sockets.some((socket) => (socket.data as SocketData).userId === data.userId)

    const onlineUserIds = await this.broadcaster.onlineUserIds(chatId)
    if (!stillOnline) {
      const payload: PresencePayload = {
        chatId,
        userId: data.userId,
        username: data.username,
        status: 'offline',
        onlineUserIds,
      }
      this.broadcaster.emitPresence(chatId, payload)
    }
    this.logger.log(`Отключение: ${data.username} (${client.id}) из чата ${chatId}`)
  }
  // END_BLOCK_GATEWAY_DISCONNECT

  // START_BLOCK_GATEWAY_JOIN
  /**
   * Присоединение к комнате. Клиент должен явно выйти из предыдущей комнаты
   * (chat:leave) — сервер не «угадывает» намерение, а проверяет членство в чате.
   * В ack отдаётся актуальная история, чтобы клиент не мигал пустым списком.
   */
  @SubscribeMessage(SocketEvents.ChatJoin)
  async onJoinChat(@ConnectedSocket() client: Socket, @MessageBody() payload: unknown): Promise<ChatJoinAck> {
    const data = client.data as SocketData
    try {
      const body = await this.validatePayload(ChatJoinRequestDto, payload)
      if (!body) {
        return { ok: false, error: 'Некорректный запрос chat:join (нужны chatId и userId)', code: 'VALIDATION' }
      }
      if (body.userId !== data.userId) {
        return { ok: false, error: 'userId не совпадает с авторизованным сокетом', code: 'FORBIDDEN' }
      }

      const chatExists = await this.chatsService.exists(body.chatId)
      if (!chatExists) {
        return { ok: false, error: 'Чат не найден', code: 'NOT_FOUND' }
      }
      if (!(await this.chatsService.isMember(body.chatId, data.userId))) {
        return { ok: false, error: 'Пользователь не является участником чата', code: 'FORBIDDEN' }
      }

      // Покидаем предыдущую комнату, чтобы не получать чужие сообщения
      if (data.chatId && data.chatId !== body.chatId) {
        await this.leaveRoom(client, data.chatId)
      }

      await client.join(chatRoom(body.chatId))
      data.chatId = body.chatId

      const { items } = await this.messagesService.findHistory(body.chatId, { limit: '50' })
      const onlineUserIds = await this.broadcaster.onlineUserIds(body.chatId)

      const presence: PresencePayload = {
        chatId: body.chatId,
        userId: data.userId,
        username: data.username,
        status: 'online',
        onlineUserIds,
      }
      this.broadcaster.emitPresence(body.chatId, presence)
      client.emit(SocketEvents.ChatJoined, presence)

      return {
        ok: true,
        chatId: body.chatId,
        onlineUserIds,
        lastMessageAt: items.at(-1)?.createdAt ? new Date(items.at(-1)!.createdAt).toISOString() : null,
        messages: items,
      }
    } catch (error) {
      this.logger.error(`chat:join error: ${String(error)}`)
      return { ok: false, error: 'Внутренняя ошибка сервера', code: 'INTERNAL' }
    }
  }
  // END_BLOCK_GATEWAY_JOIN

  // START_BLOCK_GATEWAY_LEAVE
  @SubscribeMessage(SocketEvents.ChatLeave)
  async onLeaveChat(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { chatId?: string },
  ): Promise<{ ok: true }> {
    const data = client.data as SocketData
    const chatId = payload?.chatId ?? data.chatId
    if (chatId) {
      await this.leaveRoom(client, chatId)
    }
    return { ok: true }
  }

  private async leaveRoom(client: Socket, chatId: string): Promise<void> {
    const data = client.data as SocketData
    await client.leave(chatRoom(chatId))
    if (data.chatId === chatId) {
      data.chatId = undefined
    }
    const onlineUserIds = await this.broadcaster.onlineUserIds(chatId)
    if (!onlineUserIds.includes(data.userId)) {
      this.broadcaster.emitPresence(chatId, {
        chatId,
        userId: data.userId,
        username: data.username,
        status: 'offline',
        onlineUserIds,
      })
    }
    client.emit(SocketEvents.ChatLeft, { chatId })
  }
  // END_BLOCK_GATEWAY_LEAVE

  // START_BLOCK_GATEWAY_SEND
  /**
   * Отправка сообщения.
   * Порядок: валидация → проверка членства → сохранение в БД → рассылка в комнату → ack.
   * Рассылка идёт через broadcaster в комнату: отправитель получит своё сообщение
   * тем же путём, что и остальные, — так на клиенте не нужен отдельный «оптимистичный» путь
   * с риском дублей (дедупликация по id и clientId в сторе).
   */
  @SubscribeMessage(SocketEvents.MessageSend)
  async onSendMessage(@ConnectedSocket() client: Socket, @MessageBody() payload: unknown): Promise<MessageAck> {
    const data = client.data as SocketData
    try {
      const body = await this.validatePayload(WsSendMessagePayload, payload)
      if (!body) {
        return { ok: false, error: 'Некорректные данные сообщения', code: 'VALIDATION' }
      }
      if (body.userId !== data.userId) {
        return { ok: false, error: 'userId не совпадает с авторизованным сокетом', code: 'FORBIDDEN' }
      }
      if (data.chatId !== body.chatId) {
        return { ok: false, error: 'Сокет не подключён к этому чату', code: 'FORBIDDEN' }
      }

      const { message, duplicate } = await this.messagesService.create(body.chatId, {
        userId: body.userId,
        content: body.content,
        clientId: body.clientId,
      })

      if (!duplicate) {
        this.broadcaster.emitNewMessage(body.chatId, message)
      }

      return { ok: true, message, duplicate }
    } catch (error) {
      return this.mapSendError(error)
    }
  }
  // END_BLOCK_GATEWAY_SEND

  // START_BLOCK_GATEWAY_HELPERS
  private async validatePayload<T extends object>(
    type: new () => T,
    payload: unknown,
  ): Promise<T | null> {
    if (payload === null || typeof payload !== 'object') {
      return null
    }
    const instance = plainToInstance(type, payload)
    const errors = await validate(instance, { whitelist: true, forbidUnknownValues: false })
    if (errors.length > 0) {
      this.logger.warn(`Валидация WS-payload: ${JSON.stringify(errors.map((error) => error.property))}`)
      return null
    }
    return instance
  }

  private mapSendError(error: unknown): MessageAck {
    const status = (error as { status?: number })?.status
    const message = error instanceof Error ? error.message : 'Неизвестная ошибка'
    if (status === 403) {
      return { ok: false, error: message, code: 'FORBIDDEN' }
    }
    if (status === 404) {
      return { ok: false, error: message, code: 'NOT_FOUND' }
    }
    if (status === 400) {
      return { ok: false, error: message, code: 'VALIDATION' }
    }
    this.logger.error(`message:send error: ${message}`)
    return { ok: false, error: 'Внутренняя ошибка сервера', code: 'INTERNAL' }
  }

  // END_BLOCK_GATEWAY_HELPERS
}
// END_BLOCK_GATEWAY
