// START_MODULE_CONTRACT
//   ID: M-FRONT-USE-CHAT-ROOM
//   PURPOSE: Composable комнаты чата: соединение, join/leave, подписки, переподключение
//   SCOPE: Жизненный цикл сокета и активной комнаты, message:new/presence, восстановление после обрыва
//   DEPENDS: M-FRONT-SOCKET-CLIENT, M-FRONT-MESSAGES-STORE, M-FRONT-CHATS-STORE, M-FRONT-USERS-STORE, M-FRONT-CONNECTION-STORE
//   ROLE: LIB
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   useChatRoom — Composable активной комнаты чата

// USE_CHAT_ROOM — Реализация composable: соединение, join/leave, подписки и переподключение
// END_MODULE_MAP

import { onBeforeUnmount, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useUsersStore } from '../stores/users.store'
import { useChatsStore } from '../stores/chats.store'
import { useMessagesStore } from '../stores/messages.store'
import { useConnectionStore } from '../stores/connection.store'
import { createChatSocket } from '../realtime/socket'
import type { ChatSocket } from '../realtime/socket'
import { SocketEventNames } from '../api/types'
import type { Message, PresencePayload } from '../api/types'

/** Модульный синглтон: одно соединение на вкладку, переживает навигацию по чатам. */
let sharedSocket: ChatSocket | null = null

function getSocket(): ChatSocket {
  if (!sharedSocket) {
    sharedSocket = createChatSocket()
  }
  return sharedSocket
}

// START_BLOCK_USE_CHAT_ROOM
export function useChatRoom(): { socket: ChatSocket } {
  const usersStore = useUsersStore()
  const chatsStore = useChatsStore()
  const messagesStore = useMessagesStore()
  const connectionStore = useConnectionStore()

  const { currentUser } = storeToRefs(usersStore)
  const { activeChatId } = storeToRefs(chatsStore)

  const socket = getSocket()
  let unsubscribers: Array<() => void> = []
  let joinedChatId: string | null = null

  function clearSubscriptions(): void {
    unsubscribers.forEach((off) => off())
    unsubscribers = []
  }

  /**
   * Вход в комнату идемпотентен: историю грузим по REST (UI не ждёт сокет),
   * а join выполняем только когда соединение установлено. Если сокет ещё
   * не подключён, join произойдёт по событию connect — без дублирования.
   */
  async function enterChat(chatId: string): Promise<void> {
    if (!currentUser.value) {
      return
    }
    void messagesStore.load(chatId)

    if (!socket.connected) {
      return
    }
    if (joinedChatId === chatId && socket.chatId === chatId) {
      return
    }

    const ack = await socket.joinChat(chatId)
    if (!ack.ok) {
      messagesStore.stateFor(chatId).error = ack.error
      return
    }

    joinedChatId = chatId
    messagesStore.stateFor(chatId).error = null
    messagesStore.setOnline(chatId, ack.onlineUserIds)
    // Снимок истории из ack сливаем с уже загруженной REST-страницей (дедуп по id)
    ack.messages.forEach((message) => messagesStore.receive(message))
    void chatsStore.markRead(chatId, currentUser.value.id)
  }

  async function leaveChat(): Promise<void> {
    if (joinedChatId) {
      await socket.leaveChat(joinedChatId)
      joinedChatId = null
    }
  }

  function bindEvents(): void {
    clearSubscriptions()

    unsubscribers.push(
      socket.on<Message>(SocketEventNames.MessageNew, (message) => {
        messagesStore.receive(message)
        chatsStore.applyIncomingMessage(message, currentUser.value?.id ?? null)
        if (message.chatId === activeChatId.value && currentUser.value && message.user.id !== currentUser.value.id) {
          void chatsStore.markRead(message.chatId, currentUser.value.id)
        }
      }),
    )

    unsubscribers.push(
      socket.on<PresencePayload>(SocketEventNames.PresenceUpdate, (payload) => {
        messagesStore.setOnline(payload.chatId, payload.onlineUserIds)
      }),
    )

    unsubscribers.push(
      socket.on<{ error: string }>(SocketEventNames.SocketError, (payload) => {
        connectionStore.setError(payload.error)
      }),
    )

    unsubscribers.push(
      socket.onStatus((status) => {
        connectionStore.setStatus(status)
        if (status === 'disconnected' || status === 'reconnecting') {
          joinedChatId = null
        }
      }),
    )

    // После переподключения сокет не помнит комнаты — возвращаемся в активный чат сами.
    // Событие приходит и на первое успешное подключение, поэтому это же покрывает
    // случай, когда чат выбрали до установки соединения.
    unsubscribers.push(
      socket.onReconnect(() => {
        if (activeChatId.value) {
          void enterChat(activeChatId.value)
        }
      }),
    )
  }

  function start(): void {
    bindEvents()
    if (currentUser.value) {
      socket.connect(currentUser.value.id)
    }
  }

  function stop(): void {
    clearSubscriptions()
    void leaveChat()
  }

  if (currentUser.value) {
    start()
  }

  // Смена пользователя = новое соединение с другим handshake
  watch(
    currentUser,
    (user, previous) => {
      if (!user || user.id === previous?.id) {
        return
      }
      joinedChatId = null
      socket.disconnect()
      messagesStore.reset()
      socket.connect(user.id)
      bindEvents()
      if (activeChatId.value) {
        void enterChat(activeChatId.value)
      }
    },
    { immediate: false },
  )

  // Смена активного чата: сначала выходим из предыдущей комнаты, затем входим в новую
  watch(activeChatId, async (chatId, previous) => {
    if (chatId === previous) {
      return
    }
    await leaveChat()
    if (chatId) {
      await enterChat(chatId)
    }
  })

  // Мобильные браузеры рвут соединение при уходе вкладки в фон — возвращаем при возврате
  const onVisibility = (): void => {
    if (document.visibilityState === 'visible' && currentUser.value && !socket.connected) {
      socket.connect(currentUser.value.id)
    }
  }
  document.addEventListener('visibilitychange', onVisibility)

  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', onVisibility)
    stop()
  })

  return { socket }
}
// END_BLOCK_USE_CHAT_ROOM
