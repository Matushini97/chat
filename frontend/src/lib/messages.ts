// START_MODULE_CONTRACT
//   ID: M-FRONT-MESSAGES-LIB
//   PURPOSE: Чистые функции слияния сообщений — единое место дедупликации и сортировки
//   SCOPE: upsert сообщения, замена оптимистичного pending по clientId, добавление старых страниц
//   DEPENDS: M-FRONT-TYPES
//   ROLE: LIB
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   toChatMessage — Привести серверное сообщение к модели UI
//   sortMessages — Отсортировать по времени создания
//   upsertMessage — Вставить/заменить сообщение без дублей
//   prependMessages — Добавить более старую страницу истории
//   markMessageFailed — Пометить сообщение как недоставленное
// UPSERT — Функция слияния сообщений без дублей
// END_MODULE_MAP

import type { ChatMessage, Message } from '../api/types'

export function toChatMessage(message: Message, status: ChatMessage['status'] = 'sent'): ChatMessage {
  return { ...message, status }
}

export function sortMessages(messages: ChatMessage[]): ChatMessage[] {
  return [...messages].sort((a, b) => {
    const byDate = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    return byDate !== 0 ? byDate : a.id.localeCompare(b.id)
  })
}

// START_BLOCK_UPSERT
/**
 * Инвариант: в списке не может быть двух сообщений с одним id и двух pending
 * с одним clientId. Порядок проверок важен:
 *  1. сообщение уже есть по серверному id — дубликат отбрасываем;
 *  2. есть локальный pending с тем же clientId — заменяем его (ack/эхо от сервера);
 *  3. иначе добавляем и сортируем.
 */
export function upsertMessage(list: ChatMessage[], incoming: ChatMessage): ChatMessage[] {
  if (list.some((item) => item.id === incoming.id)) {
    return list
  }

  if (incoming.clientId) {
    const pendingIndex = list.findIndex((item) => item.clientId === incoming.clientId && item.status !== 'sent')
    if (pendingIndex >= 0) {
      const next = [...list]
      next[pendingIndex] = { ...incoming, status: 'sent' }
      return sortMessages(next)
    }
  }

  return sortMessages([...list, incoming])
}
// END_BLOCK_UPSERT

export function prependMessages(list: ChatMessage[], older: Message[]): ChatMessage[] {
  const known = new Set(list.map((item) => item.id))
  const fresh = older.filter((item) => !known.has(item.id)).map((item) => toChatMessage(item))
  return sortMessages([...fresh, ...list])
}

export function markMessageFailed(list: ChatMessage[], clientId: string, error: string): ChatMessage[] {
  return list.map((item) => (item.clientId === clientId ? { ...item, status: 'failed', error } : item))
}
