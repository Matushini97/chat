// START_MODULE_CONTRACT
//   ID: M-FRONT-CHATS-API
//   PURPOSE: REST-вызовы чатов и сообщений
//   SCOPE: Список чатов, карточка, история, отправка через REST, создание чата, отметка прочтения
//   DEPENDS: M-FRONT-HTTP, M-FRONT-TYPES
//   ROLE: LIB
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   listChats — Список чатов (опционально только для пользователя)
//   getChat — Карточка чата
//   getMessages — История сообщений
//   sendMessageRest — Отправка сообщения через REST (fallback без сокета)
//   createChat — Создать чат
//   markChatRead — Отметить чат прочитанным
// END_MODULE_MAP

import { apiGet, apiPost } from './http'
import type { ChatDetail, ChatSummary, Message, MessagePage } from './types'

export function listChats(userId?: string): Promise<ChatSummary[]> {
  return apiGet<ChatSummary[]>('/chats', { userId })
}

export function getChat(chatId: string): Promise<ChatDetail> {
  return apiGet<ChatDetail>(`/chats/${chatId}`)
}

export function getMessages(
  chatId: string,
  options: { before?: string; limit?: number } = {},
): Promise<MessagePage> {
  return apiGet<MessagePage>(`/chats/${chatId}/messages`, {
    before: options.before,
    limit: options.limit,
  })
}

export function sendMessageRest(
  chatId: string,
  payload: { userId: string; content: string; clientId?: string },
): Promise<Message> {
  return apiPost<Message>(`/chats/${chatId}/messages`, payload)
}

export function createChat(name: string, memberIds: string[]): Promise<ChatDetail> {
  return apiPost<ChatDetail>('/chats', { name, memberIds })
}

export function markChatRead(chatId: string, userId: string): Promise<{ chatId: string; lastReadAt: string }> {
  return apiPost<{ chatId: string; lastReadAt: string }>(`/chats/${chatId}/read`, { userId })
}
