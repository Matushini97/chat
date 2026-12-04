// START_MODULE_CONTRACT
//   ID: M-FRONT-MESSAGES-STORE
//   PURPOSE: Pinia-стор сообщений по чатам: история, пагинация, отправка, оптимистичные сообщения
//   SCOPE: Кэш сообщений по chatId, состояния загрузки, отправка через сокет с fallback на REST
//   DEPENDS: M-FRONT-CHATS-API, M-FRONT-MESSAGES-LIB, M-FRONT-SOCKET-CLIENT, M-FRONT-TYPES
//   ROLE: MODEL
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   useMessagesStore — Стор сообщений
//   ChatMessagesState — Состояние ленты одного чата

// MESSAGES_STORE — Реализация стора сообщений: загрузка, слияние, отправка
// END_MODULE_MAP

import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getMessages, sendMessageRest } from '../api/chats.api'
import type { ChatMessage, Message } from '../api/types'
import { markMessageFailed, prependMessages, sortMessages, toChatMessage, upsertMessage } from '../lib/messages'
import type { ChatSocket } from '../realtime/socket'

export interface ChatMessagesState {
  items: ChatMessage[]
  loading: boolean
  loadingOlder: boolean
  hasMore: boolean
  error: string | null
  loaded: boolean
}

function emptyState(): ChatMessagesState {
  return { items: [], loading: false, loadingOlder: false, hasMore: false, error: null, loaded: false }
}

const PAGE_SIZE = 50

const newClientId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `tmp-${Date.now()}-${Math.random().toString(16).slice(2)}`

// START_BLOCK_MESSAGES_STORE
export const useMessagesStore = defineStore('messages', () => {
  const byChat = ref<Record<string, ChatMessagesState>>({})
  const onlineByChat = ref<Record<string, string[]>>({})

  /** Ленивая инициализация состояния чата — реактивность сохраняется. */
  function stateFor(chatId: string): ChatMessagesState {
    if (!byChat.value[chatId]) {
      byChat.value[chatId] = emptyState()
    }
    return byChat.value[chatId]
  }

  /** Только чтение: не создаёт состояние для ещё не открытого чата. */
  function getState(chatId: string | null): ChatMessagesState {
    return (chatId ? byChat.value[chatId] : undefined) ?? emptyState()
  }

  function setOnline(chatId: string, userIds: string[]): void {
    onlineByChat.value[chatId] = userIds
  }

  async function load(chatId: string, force = false): Promise<void> {
    const state = stateFor(chatId)
    if (state.loaded && !force) {
      return
    }
    state.loading = true
    state.error = null
    try {
      const page = await getMessages(chatId, { limit: PAGE_SIZE })
      /**
       * Пока грузилась история, могли прийти живые сообщения через WebSocket,
       * а также уже сохранённые ранее — поэтому объединяем обе выборки,
       * а не перезаписываем состояние ответом REST.
       */
      const merged = [...state.items, ...page.items.map((message) => toChatMessage(message))].reduce<ChatMessage[]>(
        (acc, message) => upsertMessage(acc, message),
        [],
      )
      state.items = sortMessages(merged)
      state.hasMore = page.hasMore
      state.loaded = true
    } catch (cause) {
      state.error = cause instanceof Error ? cause.message : 'Не удалось загрузить историю'
    } finally {
      state.loading = false
    }
  }

  async function loadOlder(chatId: string): Promise<void> {
    const state = stateFor(chatId)
    if (!state.hasMore || state.loadingOlder || state.items.length === 0) {
      return
    }
    state.loadingOlder = true
    try {
      const oldest = state.items[0]
      const page = await getMessages(chatId, { before: oldest.createdAt, limit: PAGE_SIZE })
      state.items = prependMessages(state.items, page.items)
      state.hasMore = page.hasMore
    } catch (cause) {
      state.error = cause instanceof Error ? cause.message : 'Не удалось загрузить старые сообщения'
    } finally {
      state.loadingOlder = false
    }
  }

  /** Применяет серверное сообщение: дедупликация по id/clientId, замена pending. */
  function receive(message: Message): void {
    const state = stateFor(message.chatId)
    state.items = upsertMessage(state.items, toChatMessage(message))
  }

  function addPending(input: { chatId: string; author: { id: string; username: string }; content: string; clientId: string }): void {
    const state = stateFor(input.chatId)
    const pending: ChatMessage = {
      id: `pending-${input.clientId}`,
      chatId: input.chatId,
      content: input.content,
      createdAt: new Date().toISOString(),
      clientId: input.clientId,
      user: { id: input.author.id, username: input.author.username },
      status: 'sending',
    }
    state.items = sortMessages([...state.items, pending])
  }

  function fail(clientId: string, chatId: string, error: string): void {
    const state = stateFor(chatId)
    state.items = markMessageFailed(state.items, clientId, error)
  }

  function remove(chatId: string, clientId: string): void {
    const state = stateFor(chatId)
    state.items = state.items.filter((item) => item.clientId !== clientId)
  }

  /**
   * Отправка: сначала оптимистично показываем сообщение со статусом sending,
   * затем пытаемся через сокет; если сокета нет — REST fallback.
   * Серверное эхо придёт событием message:new и заменит pending по clientId.
   */
  async function send(
    socket: ChatSocket | null,
    params: { chatId: string; author: { id: string; username: string }; content: string },
  ): Promise<void> {
    const content = params.content.trim()
    if (!content) {
      return
    }
    const clientId = newClientId()
    addPending({ chatId: params.chatId, author: params.author, content, clientId })

    try {
      if (socket?.connected) {
        // Автор определяется сервером по cookie сессии — в payload его нет
        const ack = await socket.sendMessage({ chatId: params.chatId, content, clientId })
        if (!ack.ok) {
          fail(clientId, params.chatId, ack.error)
          return
        }
        receive(ack.message)
        return
      }

      const message = await sendMessageRest(params.chatId, { content, clientId })
      receive(message)
    } catch (cause) {
      fail(clientId, params.chatId, cause instanceof Error ? cause.message : 'Сообщение не отправлено')
    }
  }

  async function retry(socket: ChatSocket | null, message: ChatMessage): Promise<void> {
    remove(message.chatId, message.clientId ?? '')
    await send(socket, {
      chatId: message.chatId,
      author: { id: message.user.id, username: message.user.username },
      content: message.content,
    })
  }

  function reset(): void {
    byChat.value = {}
    onlineByChat.value = {}
  }

  return { byChat, onlineByChat, stateFor, getState, setOnline, load, loadOlder, receive, send, retry, reset }
})
// END_BLOCK_MESSAGES_STORE
