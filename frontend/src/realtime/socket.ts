// START_MODULE_CONTRACT
//   ID: M-FRONT-SOCKET-CLIENT
//   PURPOSE: Обёртка над socket.io-client: подключение, статусы, подписки, ack-запросы
//   SCOPE: Управление жизненным циклом соединения, повторные попытки, типизированные emit/subscribe
//   DEPENDS: M-FRONT-TYPES
//   ROLE: GATEWAY
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   ConnectionStatus — Состояние WebSocket-соединения для индикатора в UI
//   ChatSocket — Клиент Socket.IO с типизированными событиями
//   createChatSocket — Создать клиент сокета

// SOCKET_CLIENT — Реализация клиента Socket.IO с таймаутами ack
// END_MODULE_MAP

import { io } from 'socket.io-client'
import type { Socket } from 'socket.io-client'
import { SocketEventNames } from '../api/types'
import type { ChatJoinAck, Message, MessageAck, PresencePayload, SendMessageInput } from '../api/types'

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'disconnected' | 'error'

type Listener<T> = (payload: T) => void

const ACK_TIMEOUT_MS = 10_000

// START_BLOCK_SOCKET_CLIENT
/**
 * Один сокет на пользователя (не на чат): смена чата — это join/leave комнаты,
 * а не новое соединение. Так сохраняются подписки и порядок сообщений,
 * а переподключение не зависит от навигации по чатам.
 */
export class ChatSocket {
  private socket: Socket | null = null
  private readonly listeners = new Map<string, Set<Listener<never>>>()
  private readonly statusListeners = new Set<(status: ConnectionStatus) => void>()
  private readonly reconnectListeners = new Set<() => void>()
  private currentStatus: ConnectionStatus = 'idle'
  private currentChatId: string | null = null
  private userId: string | null = null
  private shouldReconnect = true

  constructor(private readonly url: string = resolveSocketUrl()) {}

  get status(): ConnectionStatus {
    return this.currentStatus
  }

  get chatId(): string | null {
    return this.currentChatId
  }

  connect(userId: string): void {
    this.userId = userId
    this.shouldReconnect = true

    if (this.socket) {
      this.socket.auth = { userId }
      if (!this.socket.connected && !this.socket.active) {
        this.setStatus('connecting')
        this.socket.connect()
      }
      return
    }

    this.setStatus('connecting')
    const socket = io(this.url, {
      auth: { userId },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 800,
      reconnectionDelayMax: 6_000,
      timeout: 8_000,
    })

    socket.on('connect', () => {
      this.setStatus('connected')
      this.reconnectListeners.forEach((listener) => listener())
    })

    socket.on('disconnect', (reason) => {
      // «io client disconnect» — намеренное закрытие, остальное — обрыв сети/сервера
      this.setStatus(reason === 'io client disconnect' ? 'disconnected' : 'reconnecting')
    })

    socket.io.on('reconnect_attempt', () => this.setStatus('reconnecting'))
    socket.io.on('reconnect_failed', () => this.setStatus('error'))
    socket.on('connect_error', () => this.setStatus(this.socket?.active ? 'reconnecting' : 'error'))

    socket.on(SocketEventNames.MessageNew, (message: Message) => this.dispatch(SocketEventNames.MessageNew, message))
    socket.on(SocketEventNames.PresenceUpdate, (payload: PresencePayload) =>
      this.dispatch(SocketEventNames.PresenceUpdate, payload),
    )
    socket.on(SocketEventNames.SocketError, (payload: unknown) => this.dispatch(SocketEventNames.SocketError, payload))

    this.socket = socket
  }

  disconnect(): void {
    this.shouldReconnect = false
    this.socket?.disconnect()
    this.socket = null
    this.currentChatId = null
    this.setStatus('disconnected')
  }

  /** Подписка на серверное событие; возвращает функцию отписки. */
  on<T>(event: string, listener: Listener<T>): () => void {
    const bucket = (this.listeners.get(event) ?? new Set<Listener<never>>()) as Set<Listener<T>>
    bucket.add(listener)
    this.listeners.set(event, bucket as Set<Listener<never>>)
    return () => bucket.delete(listener)
  }

  onStatus(listener: (status: ConnectionStatus) => void): () => void {
    this.statusListeners.add(listener)
    listener(this.currentStatus)
    return () => this.statusListeners.delete(listener)
  }

  /** Колбэк «соединение восстановлено» — используется для повторного join комнаты. */
  onReconnect(listener: () => void): () => void {
    this.reconnectListeners.add(listener)
    return () => this.reconnectListeners.delete(listener)
  }

  async joinChat(chatId: string): Promise<ChatJoinAck> {
    if (!this.socket || !this.userId) {
      return { ok: false, error: 'Нет соединения с сервером', code: 'DISCONNECTED' }
    }
    if (this.currentChatId && this.currentChatId !== chatId) {
      await this.leaveChat(this.currentChatId)
    }
    const ack = await this.emitWithAck<ChatJoinAck>(SocketEventNames.ChatJoin, { chatId, userId: this.userId })
    if (ack?.ok) {
      this.currentChatId = chatId
    }
    return ack ?? { ok: false, error: 'Сервер не ответил на подключение к чату', code: 'TIMEOUT' }
  }

  async leaveChat(chatId?: string): Promise<void> {
    const target = chatId ?? this.currentChatId
    if (!target || !this.socket) {
      return
    }
    this.socket.emit(SocketEventNames.ChatLeave, { chatId: target })
    if (this.currentChatId === target) {
      this.currentChatId = null
    }
  }

  async sendMessage(input: SendMessageInput): Promise<MessageAck> {
    const ack = await this.emitWithAck<MessageAck>(SocketEventNames.MessageSend, input)
    return ack ?? { ok: false, error: 'Сервер не подтвердил отправку (таймаут)', code: 'TIMEOUT' }
  }

  get connected(): boolean {
    return this.socket?.connected === true
  }

  get reconnectEnabled(): boolean {
    return this.shouldReconnect
  }

  private emitWithAck<T>(event: string, payload: unknown): Promise<T | null> {
    const socket = this.socket
    if (!socket?.connected) {
      return Promise.resolve(null)
    }
    return new Promise<T | null>((resolve) => {
      socket.timeout(ACK_TIMEOUT_MS).emit(event, payload, (error: unknown, response: T) => {
        resolve(error ? null : response)
      })
    })
  }

  private dispatch<T>(event: string, payload: T): void {
    const bucket = this.listeners.get(event) as Set<Listener<T>> | undefined
    bucket?.forEach((listener) => listener(payload))
  }

  private setStatus(status: ConnectionStatus): void {
    if (this.currentStatus === status) {
      return
    }
    this.currentStatus = status
    this.statusListeners.forEach((listener) => listener(status))
  }
}
// END_BLOCK_SOCKET_CLIENT

/**
 * В dev фронтенд и backend живут на разных портах, но Vite проксирует /socket.io.
 * Пустой VITE_SOCKET_URL означает «тот же origin» — это и есть дефолт.
 */
export function resolveSocketUrl(): string {
  const configured = import.meta.env.VITE_SOCKET_URL?.trim()
  if (configured) {
    return configured
  }
  if (typeof window !== 'undefined') {
    return window.location.origin
  }
  return 'http://localhost:3000'
}

export function createChatSocket(url?: string): ChatSocket {
  return new ChatSocket(url)
}
