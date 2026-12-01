<script setup lang="ts">
// START_MODULE_CONTRACT
//   ID: M-FRONT-MESSAGE-BUBBLE
//   PURPOSE: Отрисовка одного сообщения: автор, время, статус доставки, повтор отправки
//   SCOPE: Разметка пузыря, состояния sending/failed, кнопка повтора
//   DEPENDS: M-FRONT-FORMAT, M-FRONT-TYPES
//   ROLE: UI
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   (см. блоки и экспорты ниже)
// END_MODULE_MAP

import { computed } from 'vue'
import type { ChatMessage } from '../api/types'
import { formatDateTime, formatTime } from '../lib/format'

const props = defineProps<{
  message: ChatMessage
  isOwn: boolean
  showAuthor: boolean
}>()

const emit = defineEmits<{ (event: 'retry', message: ChatMessage): void }>()

const statusLabel = computed(() => {
  switch (props.message.status) {
    case 'sending':
      return 'Отправляется…'
    case 'failed':
      return props.message.error ?? 'Не отправлено'
    default:
      return ''
  }
})
</script>

<template>
  <article class="bubble" :class="[isOwn ? 'bubble--own' : 'bubble--other', `bubble--${message.status}`]">
    <header v-if="showAuthor && !isOwn" class="bubble__author">{{ message.user.username }}</header>
    <p class="bubble__content">{{ message.content }}</p>
    <footer class="bubble__meta">
      <time :datetime="message.createdAt" :title="formatDateTime(message.createdAt)">
        {{ formatTime(message.createdAt) }}
      </time>
      <span v-if="message.status === 'sending'" class="bubble__status" aria-live="polite">⏳</span>
      <span v-else-if="message.status === 'failed'" class="bubble__status bubble__status--failed">!</span>
    </footer>
    <p v-if="statusLabel" class="bubble__hint" :class="{ 'bubble__hint--failed': message.status === 'failed' }">
      {{ statusLabel }}
      <button
        v-if="message.status === 'failed'"
        type="button"
        class="bubble__retry"
        @click="emit('retry', message)"
      >
        Повторить
      </button>
    </p>
  </article>
</template>

<style scoped>
.bubble {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-width: min(640px, 78%);
  padding: 10px 14px;
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.bubble--other {
  align-self: flex-start;
  background-color: var(--color-bubble-other);
  border-bottom-left-radius: var(--radius-sm);
}

.bubble--own {
  align-self: flex-end;
  background-color: var(--color-bubble-own);
  color: var(--color-text-inverse);
  border-bottom-right-radius: var(--radius-sm);
}

.bubble--sending {
  opacity: 0.75;
}

.bubble--failed {
  background-color: var(--color-danger-soft);
  color: var(--color-text);
  outline: 1px solid rgba(220, 38, 38, 0.35);
}

.bubble__author {
  font-size: 12px;
  font-weight: 700;
  color: var(--color-primary);
}

.bubble__content {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  line-height: 1.45;
}

.bubble__meta {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--gap-xs);
  font-size: 11px;
  opacity: 0.75;
}

.bubble__status--failed {
  display: inline-grid;
  place-items: center;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background-color: var(--color-danger);
  color: var(--color-text-inverse);
  font-weight: 700;
}

.bubble__hint {
  font-size: 11px;
  opacity: 0.85;
  display: flex;
  align-items: center;
  gap: var(--gap-sm);
}

.bubble__hint--failed {
  opacity: 1;
  color: var(--color-danger);
}

.bubble__retry {
  border: none;
  background: none;
  padding: 0;
  color: var(--color-primary);
  font-size: 11px;
  font-weight: 600;
  text-decoration: underline;
}
</style>
