// START_MODULE_CONTRACT
//   ID: M-FRONT-TYPES
//   PURPOSE: Контракты данных, общие с backend REST и WebSocket-протоколом
//   SCOPE: Типы пользователей, чатов, сообщений, ack-ответов и событий сокета
//   DEPENDS: none
//   ROLE: MODEL
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   User — Пользователь
//   ChatMember — Участник чата
//   ChatLastMessage — Последнее сообщение чата
//   ChatSummary — Элемент списка чатов
//   ChatDetail — Карточка чата
//   Message — Сообщение с сервера
//   ChatMessage — Сообщение в UI (с локальным статусом отправки)
//   MessagePage — Страница истории
//   ChatJoinAck — Ответ на chat:join
//   MessageAck — Ответ на message:send
//   PresencePayload — Событие присутствия
//   SocketEventNames — Имена WS-событий, зеркало backend common/constants.ts
// END_MODULE_MAP

export interface User {
  id: string
  username: string
  createdAt: string
}

export interface ChatMember {
  id: string
  username: string
  joinedAt: string
}

export interface ChatLastMessage {
  id: string
  content: string
  createdAt: string
  user: { id: string; username: string }
}

export interface ChatSummary {
  id: string
  name: string
  createdAt: string
  members: ChatMember[]
  lastMessage: ChatLastMessage | null
  unreadCount: number
}

export type ChatDetail = ChatSummary

export interface Message {
  id: string
  chatId: string
  content: string
  createdAt: string
  clientId?: string | null
  user: { id: string; username: string }
}

export type DeliveryStatus = 'sending' | 'sent' | 'failed'

/** Локальная модель сообщения: серверные поля + состояние доставки в UI. */
export interface ChatMessage extends Message {
  status: DeliveryStatus
  error?: string
}

export interface MessagePage {
  items: Message[]
  hasMore: boolean
}

export type ChatJoinAck =
  | {
      ok: true
      chatId: string
      onlineUserIds: string[]
      lastMessageAt: string | null
      messages: Message[]
    }
  | { ok: false; error: string; code: string }

export type MessageAck =
  | { ok: true; message: Message; duplicate: boolean }
  | { ok: false; error: string; code: string }

export interface PresencePayload {
  chatId: string
  userId: string
  username: string
  status: 'online' | 'offline'
  onlineUserIds: string[]
}

export const SocketEventNames = {
  ChatJoin: 'chat:join',
  ChatLeave: 'chat:leave',
  MessageSend: 'message:send',
  ChatJoined: 'chat:joined',
  ChatLeft: 'chat:left',
  MessageNew: 'message:new',
  PresenceUpdate: 'presence:update',
  SocketError: 'socket:error',
  ConnectionReady: 'connection:ready',
} as const

export interface SendMessageInput {
  chatId: string
  userId: string
  content: string
  clientId: string
}
