// START_MODULE_CONTRACT
//   ID: M-FRONT-CHATS-STORE
//   PURPOSE: Pinia-стор чатов: список для текущего пользователя, активный чат, непрочитанные
//   SCOPE: Загрузка списка, создание чата, обновление превью/счётчика по новому сообщению
//   DEPENDS: M-FRONT-CHATS-API
//   ROLE: MODEL
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   useChatsStore — Стор чатов
// END_MODULE_MAP

import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { createChat, listChats, markChatRead } from '../api/chats.api'
import type { ChatSummary, Message } from '../api/types'

export const useChatsStore = defineStore('chats', () => {
  const chats = ref<ChatSummary[]>([])
  const activeChatId = ref<string | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  const activeChat = computed<ChatSummary | null>(
    () => chats.value.find((chat) => chat.id === activeChatId.value) ?? null,
  )

  /** Список чатов строится сервером по сессии: userId не передаётся. */
  async function load(): Promise<void> {
    loading.value = true
    error.value = null
    try {
      chats.value = await listChats()
      if (activeChatId.value && !chats.value.some((chat) => chat.id === activeChatId.value)) {
        activeChatId.value = null
      }
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Не удалось загрузить чаты'
    } finally {
      loading.value = false
    }
  }

  function setActive(chatId: string | null): void {
    activeChatId.value = chatId
  }

  /** Обновляет превью и счётчик непрочитанных, не перезапрашивая весь список. */
  function applyIncomingMessage(message: Message, currentUserId: string | null): void {
    const chat = chats.value.find((item) => item.id === message.chatId)
    if (!chat) {
      return
    }
    chat.lastMessage = {
      id: message.id,
      content: message.content,
      createdAt: message.createdAt,
      user: message.user,
    }
    const isOwn = message.user.id === currentUserId
    const isActive = chat.id === activeChatId.value
    if (!isOwn && !isActive) {
      chat.unreadCount += 1
    }
  }

  async function markRead(chatId: string): Promise<void> {
    const chat = chats.value.find((item) => item.id === chatId)
    if (chat) {
      chat.unreadCount = 0
    }
    try {
      await markChatRead(chatId)
    } catch {
      // Не критично: счётчик обновится при следующей загрузке списка
    }
  }

  async function create(name: string, memberIds: string[]): Promise<ChatSummary> {
    const chat = await createChat(name, memberIds)
    chats.value = [...chats.value, chat]
    return chat
  }

  function reset(): void {
    chats.value = []
    activeChatId.value = null
    error.value = null
  }

  return { chats, activeChatId, activeChat, loading, error, load, setActive, applyIncomingMessage, markRead, create, reset }
})
