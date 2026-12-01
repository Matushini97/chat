// START_MODULE_CONTRACT
//   ID: M-BACKEND-REALTIME-TYPES
//   PURPOSE: Типы WebSocket-протокола: handshake, payload'ы, ack-ответы
//   SCOPE: Описание контракта клиент↔сервер без логики
//   DEPENDS: none
//   ROLE: MODEL
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   SocketData — Данные, привязанные к сокету после handshake
//   ChatJoinPayload — Payload chat:join
//   ChatJoinAck — Ответ на chat:join
//   PresencePayload — Событие presence:update
// END_MODULE_MAP

import type { MessageDto } from '../messages/dto/message.dto'

export interface SocketData {
  userId: string
  username: string
  chatId?: string
}

export interface ChatJoinPayload {
  chatId: string
  userId: string
}

export type ChatJoinAck =
  | {
      ok: true
      chatId: string
      onlineUserIds: string[]
      lastMessageAt: string | null
      messages: MessageDto[]
    }
  | { ok: false; error: string; code: 'VALIDATION' | 'FORBIDDEN' | 'NOT_FOUND' | 'INTERNAL' }

export interface PresencePayload {
  chatId: string
  userId: string
  username: string
  status: 'online' | 'offline'
  onlineUserIds: string[]
}
