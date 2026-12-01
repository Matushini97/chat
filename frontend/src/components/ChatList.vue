<script setup lang="ts">
// START_MODULE_CONTRACT
//   ID: M-FRONT-CHAT-LIST
//   PURPOSE: Список чатов пользователя с превью последнего сообщения и непрочитанными
//   SCOPE: Рендер списка, выбор чата, состояния загрузки/пустоты/ошибки
//   DEPENDS: M-FRONT-CHATS-STORE
//   ROLE: UI
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   (см. блоки и экспорты ниже)
// END_MODULE_MAP

import { formatTime, pluralizeRu } from '../lib/format'
import type { ChatSummary } from '../api/types'

defineProps<{
  chats: ChatSummary[]
  activeChatId: string | null
  loading: boolean
  error: string | null
}>()

const emit = defineEmits<{ (event: 'select', chatId: string): void }>()
</script>

<template>
  <section class="chat-list" aria-label="Список чатов">
    <header class="chat-list__header">
      <h2 class="chat-list__title">Чаты</h2>
      <span class="chat-list__count">{{ chats.length }}</span>
    </header>

    <p v-if="loading" class="chat-list__state">Загрузка чатов…</p>
    <p v-else-if="error" class="chat-list__state chat-list__state--error" role="alert">{{ error }}</p>
    <p v-else-if="chats.length === 0" class="chat-list__state">Пока нет чатов. Создайте первый.</p>

    <ul v-else class="chat-list__items">
      <li v-for="chat in chats" :key="chat.id">
        <button
          type="button"
          class="chat-item"
          :class="{ 'chat-item--active': chat.id === activeChatId }"
          :aria-current="chat.id === activeChatId ? 'true' : undefined"
          @click="emit('select', chat.id)"
        >
          <span class="chat-item__avatar" aria-hidden="true">{{ chat.name.charAt(0).toUpperCase() }}</span>
          <span class="chat-item__body">
            <span class="chat-item__row">
              <span class="chat-item__name">{{ chat.name }}</span>
              <span v-if="chat.lastMessage" class="chat-item__time">
                {{ formatTime(chat.lastMessage.createdAt) }}
              </span>
            </span>
            <span class="chat-item__row">
              <span class="chat-item__preview">
                <template v-if="chat.lastMessage">
                  <b>{{ chat.lastMessage.user.username }}:</b> {{ chat.lastMessage.content }}
                </template>
                <template v-else>Нет сообщений</template>
              </span>
              <span v-if="chat.unreadCount > 0" class="chat-item__badge" :title="`${chat.unreadCount} непрочитанных`">
                {{ chat.unreadCount }}
              </span>
            </span>
            <span class="chat-item__members">
              {{ chat.members.length }}
              {{ pluralizeRu(chat.members.length, 'участник', 'участника', 'участников') }}
            </span>
          </span>
        </button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.chat-list {
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  overflow: hidden;
}

.chat-list__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--gap-lg);
  border-bottom: 1px solid var(--color-border);
}

.chat-list__title {
  font-size: var(--font-size-lg);
  font-weight: 700;
}

.chat-list__count {
  padding: 2px 10px;
  border-radius: var(--radius-pill);
  background-color: var(--color-primary-soft);
  color: var(--color-primary);
  font-size: var(--font-size-sm);
  font-weight: 600;
}

.chat-list__state {
  padding: var(--gap-lg);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.chat-list__state--error {
  color: var(--color-danger);
}

.chat-list__items {
  list-style: none;
  margin: 0;
  padding: var(--gap-sm);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: var(--gap-xs);
}

.chat-item {
  display: flex;
  gap: var(--gap-md);
  width: 100%;
  padding: var(--gap-md);
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  background: none;
  text-align: left;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;
}

.chat-item:hover {
  background-color: var(--color-surface-muted);
}

.chat-item--active {
  background-color: var(--color-primary-soft);
  border-color: rgba(91, 75, 245, 0.25);
}

.chat-item__avatar {
  display: grid;
  place-items: center;
  flex: 0 0 42px;
  width: 42px;
  height: 42px;
  border-radius: var(--radius-md);
  background: linear-gradient(140deg, #7c6dfb, #a99dff);
  color: var(--color-text-inverse);
  font-weight: 700;
}

.chat-item__body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.chat-item__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--gap-sm);
  min-width: 0;
}

.chat-item__name {
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.chat-item__time {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--color-text-muted);
}

.chat-item__preview {
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}

.chat-item__preview b {
  color: var(--color-text);
}

.chat-item__badge {
  flex: 0 0 auto;
  min-width: 20px;
  padding: 1px 6px;
  border-radius: var(--radius-pill);
  background-color: var(--color-primary);
  color: var(--color-text-inverse);
  font-size: 12px;
  font-weight: 700;
  text-align: center;
}

.chat-item__members {
  font-size: 12px;
  color: var(--color-text-muted);
}
</style>
