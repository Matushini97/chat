<script setup lang="ts">
// START_MODULE_CONTRACT
//   ID: M-FRONT-CHAT-VIEW
//   PURPOSE: Экран чата: связывает сторы, composable комнаты и презентационные компоненты
//   SCOPE: Выбор/создание чата, синхронизация маршрута и активного чата, отправка сообщений
//   DEPENDS: M-FRONT-USE-CHAT-ROOM, M-FRONT-CHATS-STORE, M-FRONT-MESSAGES-STORE, M-FRONT-USERS-STORE, M-FRONT-CHAT-LIST, M-FRONT-MESSAGE-LIST, M-FRONT-COMPOSER, M-FRONT-CREATE-CHAT-DIALOG
//   ROLE: UI
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   (см. блоки и экспорты ниже)
// END_MODULE_MAP

import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ChatList from '../components/ChatList.vue'
import MessageList from '../components/MessageList.vue'
import MessageComposer from '../components/MessageComposer.vue'
import CreateChatDialog from '../components/CreateChatDialog.vue'
import { useUsersStore } from '../stores/users.store'
import { useChatsStore } from '../stores/chats.store'
import { useMessagesStore } from '../stores/messages.store'
import { useConnectionStore } from '../stores/connection.store'
import { useChatRoom } from '../composables/useChatRoom'
import type { ChatMessage } from '../api/types'

const route = useRoute()
const router = useRouter()

const usersStore = useUsersStore()
const chatsStore = useChatsStore()
const messagesStore = useMessagesStore()
const connectionStore = useConnectionStore()

const { socket } = useChatRoom()

const isDialogOpen = ref(false)
const createError = ref<string | null>(null)
const isCreating = ref(false)

const currentUser = computed(() => usersStore.currentUser)
const activeChat = computed(() => chatsStore.activeChat)
const activeState = computed(() => messagesStore.getState(activeChat.value?.id ?? null))
const onlineCount = computed(() =>
  activeChat.value ? (messagesStore.onlineByChat[activeChat.value.id]?.length ?? 0) : 0,
)
const isSocketConnected = computed(() => connectionStore.status === 'connected')

onMounted(async () => {
  if (!currentUser.value) {
    return
  }
  await chatsStore.load(currentUser.value.id)
  const fromRoute = typeof route.params.chatId === 'string' ? route.params.chatId : null
  const target = fromRoute && chatsStore.chats.some((chat) => chat.id === fromRoute) ? fromRoute : chatsStore.chats[0]?.id
  if (target) {
    selectChat(target)
  }
})

function openDialog(): void {
  createError.value = null
  isDialogOpen.value = true
}

function closeDialog(): void {
  isDialogOpen.value = false
  createError.value = null
}

function selectChat(chatId: string): void {
  chatsStore.setActive(chatId)
  if (currentUser.value) {
    void chatsStore.markRead(chatId, currentUser.value.id)
  }
  if (route.params.chatId !== chatId) {
    void router.replace({ name: 'chat', params: { chatId } })
  }
}

// Прямой переход по URL/назад-вперёд: активный чат следует за маршрутом
watch(
  () => route.params.chatId,
  (chatId) => {
    if (typeof chatId !== 'string') {
      return
    }
    if (!chatsStore.chats.some((chat) => chat.id === chatId)) {
      return
    }
    if (chatsStore.activeChatId !== chatId) {
      chatsStore.setActive(chatId)
      if (currentUser.value) {
        void chatsStore.markRead(chatId, currentUser.value.id)
      }
    }
  },
)

watch(currentUser, async (user) => {
  if (!user) {
    chatsStore.reset()
    messagesStore.reset()
    return
  }
  await chatsStore.load(user.id)
  if (!chatsStore.activeChatId && chatsStore.chats[0]) {
    selectChat(chatsStore.chats[0].id)
  }
})

async function sendMessage(content: string): Promise<void> {
  if (!currentUser.value || !activeChat.value) {
    return
  }
  await messagesStore.send(socket, {
    chatId: activeChat.value.id,
    userId: currentUser.value.id,
    username: currentUser.value.username,
    content,
  })
}

async function retryMessage(message: ChatMessage): Promise<void> {
  if (!currentUser.value) {
    return
  }
  await messagesStore.retry(socket, message, {
    userId: currentUser.value.id,
    username: currentUser.value.username,
  })
}

async function createChat(payload: { name: string; memberIds: string[] }): Promise<void> {
  createError.value = null
  isCreating.value = true
  try {
    const chat = await chatsStore.create(payload.name, payload.memberIds)
    isDialogOpen.value = false
    selectChat(chat.id)
  } catch (cause) {
    createError.value = cause instanceof Error ? cause.message : 'Не удалось создать чат'
  } finally {
    isCreating.value = false
  }
}
</script>

<template>
  <div class="chat-view">
    <!-- Без выбранного пользователя WebSocket-соединение невозможно: показываем выбор личности -->
    <section v-if="!currentUser" class="chat-view__welcome">
      <h2 class="chat-view__welcome-title">Добро пожаловать в «Чат»</h2>
      <p class="chat-view__welcome-text">
        Выберите пользователя в шапке (или создайте нового) — после этого загрузится список чатов
        и установится WebSocket-соединение.
      </p>
      <p v-if="usersStore.loading" class="chat-view__welcome-text">Загрузка пользователей…</p>
    </section>

    <template v-else>
      <aside class="chat-view__aside">
        <div class="chat-view__aside-actions">
          <button class="btn btn--ghost chat-view__new" type="button" @click="openDialog">
            + Новый чат
          </button>
        </div>
        <ChatList
          :chats="chatsStore.chats"
          :active-chat-id="chatsStore.activeChatId"
          :loading="chatsStore.loading"
          :error="chatsStore.error"
          @select="selectChat"
        />
      </aside>

      <section class="chat-view__main">
        <template v-if="activeChat">
          <header class="chat-view__top">
            <div>
              <h2 class="chat-view__name">{{ activeChat.name }}</h2>
              <p class="chat-view__meta">
                {{ activeChat.members.map((member) => member.username).join(', ') }}
                <span v-if="onlineCount > 0" class="chat-view__online">· онлайн: {{ onlineCount }}</span>
              </p>
            </div>
            <p v-if="!isSocketConnected" class="chat-view__offline-hint" role="status">
              Нет соединения — сообщения отправятся через REST-резерв
            </p>
          </header>

          <MessageList
            :messages="activeState.items"
            :current-user-id="currentUser.id"
            :loading="activeState.loading"
            :loading-older="activeState.loadingOlder"
            :has-more="activeState.hasMore"
            :error="activeState.error"
            @load-older="messagesStore.loadOlder(activeChat.id)"
            @retry="retryMessage"
          />

          <MessageComposer @send="sendMessage" />
        </template>

        <div v-else class="chat-view__empty">
          <p>Выберите чат слева или создайте новый.</p>
        </div>
      </section>
    </template>

    <CreateChatDialog
      v-if="isDialogOpen"
      :users="usersStore.users"
      :current-user-id="usersStore.currentUserId"
      :error="createError"
      :submitting="isCreating"
      @close="closeDialog"
      @create="createChat"
    />
  </div>
</template>

<style scoped>
.chat-view {
  display: grid;
  grid-template-columns: 320px 1fr;
  gap: var(--gap-lg);
  height: 100%;
  min-height: 0;
  position: relative;
}

.chat-view__welcome {
  grid-column: 1 / -1;
  align-self: center;
  justify-self: center;
  max-width: 460px;
  padding: var(--gap-2xl);
  text-align: center;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md);
}

.chat-view__welcome-title {
  font-size: var(--font-size-xl);
  margin-bottom: var(--gap-md);
}

.chat-view__welcome-text {
  color: var(--color-text-muted);
  line-height: 1.5;
}

.chat-view__aside {
  display: flex;
  flex-direction: column;
  gap: var(--gap-md);
  min-height: 0;
}

.chat-view__aside-actions {
  display: flex;
  justify-content: flex-end;
}

.chat-view__new {
  width: 100%;
}

.chat-view__main {
  display: flex;
  flex-direction: column;
  min-height: 0;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  overflow: hidden;
  box-shadow: var(--shadow-sm);
}

.chat-view__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--gap-lg);
  padding: var(--gap-md) var(--gap-lg);
  border-bottom: 1px solid var(--color-border);
}

.chat-view__name {
  font-size: var(--font-size-lg);
  font-weight: 700;
}

.chat-view__meta {
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
}

.chat-view__online {
  color: var(--color-success);
  font-weight: 600;
}

.chat-view__offline-hint {
  padding: 4px 10px;
  border-radius: var(--radius-pill);
  background-color: #fdf3e4;
  color: var(--color-warning);
  font-size: 12px;
  font-weight: 600;
}

.chat-view__empty {
  display: grid;
  place-items: center;
  flex: 1;
  color: var(--color-text-muted);
}

@media (max-width: 900px) {
  .chat-view {
    grid-template-columns: 1fr;
    grid-template-rows: minmax(140px, 32vh) 1fr;
  }
}
</style>
