<script setup lang="ts">
// START_MODULE_CONTRACT
//   ID: M-FRONT-MESSAGE-LIST
//   PURPOSE: Лента сообщений: группировка по дням, автоскролл, подгрузка истории
//   SCOPE: Рендер с датами и автором, скролл к новым сообщениям, кнопка «загрузить ещё»
//   DEPENDS: M-FRONT-MESSAGE-BUBBLE, M-FRONT-FORMAT
//   ROLE: UI
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   (см. блоки и экспорты ниже)
// END_MODULE_MAP

import { computed, nextTick, ref, watch } from 'vue'
import MessageBubble from './MessageBubble.vue'
import { formatDayLabel } from '../lib/format'
import type { ChatMessage } from '../api/types'

const props = defineProps<{
  messages: ChatMessage[]
  currentUserId: string | null
  loading: boolean
  loadingOlder: boolean
  hasMore: boolean
  error: string | null
}>()

const emit = defineEmits<{ (event: 'load-older'): void; (event: 'retry', message: ChatMessage): void }>()

const scroller = ref<HTMLElement | null>(null)
const pinnedToBottom = ref(true)
/** Позиция скролла до подгрузки старой страницы — для восстановления после вставки. */
let restoreFrom: { height: number; top: number } | null = null

interface Row {
  type: 'day' | 'message'
  key: string
  label?: string
  message?: ChatMessage
  showAuthor?: boolean
}

/**
 * Группировка: заголовок дня + сообщения. Автор показывается, только если
 * предыдущее сообщение от другого человека или прошло больше 5 минут —
 * так лента читается как в мессенджерах.
 */
const rows = computed<Row[]>(() => {
  const result: Row[] = []
  let previous: ChatMessage | null = null
  let lastDay = ''

  for (const message of props.messages) {
    const day = new Date(message.createdAt).toDateString()
    if (day !== lastDay) {
      result.push({ type: 'day', key: `day-${day}`, label: formatDayLabel(message.createdAt) })
      lastDay = day
      previous = null
    }
    const sameAuthor = previous?.user.id === message.user.id
    const closeInTime = previous
      ? new Date(message.createdAt).getTime() - new Date(previous.createdAt).getTime() < 5 * 60_000
      : false
    result.push({
      type: 'message',
      key: message.id,
      message,
      showAuthor: !(sameAuthor && closeInTime),
    })
    previous = message
  }
  return result
})

function isNearBottom(): boolean {
  const element = scroller.value
  if (!element) {
    return true
  }
  return element.scrollHeight - element.scrollTop - element.clientHeight < 80
}

function onScroll(): void {
  pinnedToBottom.value = isNearBottom()
}

function scrollToBottom(smooth = false): void {
  const element = scroller.value
  if (!element) {
    return
  }
  element.scrollTo({ top: element.scrollHeight, behavior: smooth ? 'smooth' : 'auto' })
}

// Новое сообщение от другого участника не должно «выдёргивать» пользователя,
// читающего историю выше: автопрокрутка срабатывает только если он внизу.
watch(
  () => props.messages.length,
  async (next, previous) => {
    if (next === 0) {
      return
    }
    await nextTick()
    const appended = next > (previous ?? 0)
    if (appended && pinnedToBottom.value) {
      scrollToBottom()
    }
  },
)

watch(
  () => props.loading,
  async (loading) => {
    if (!loading) {
      await nextTick()
      scrollToBottom()
    }
  },
  { immediate: true },
)

function loadOlder(): void {
  const element = scroller.value
  if (!element) {
    emit('load-older')
    return
  }
  // Запоминаем высоту до подгрузки: после вставки старых сообщений
  // сдвигаем scrollTop на прирост, чтобы пользователь остался на том же месте.
  restoreFrom = { height: element.scrollHeight, top: element.scrollTop }
  emit('load-older')
}

// Подгрузка завершилась (loadingOlder: true → false) — восстанавливаем позицию
watch(
  () => props.loadingOlder,
  async (loading) => {
    if (loading || !restoreFrom) {
      return
    }
    const { height, top } = restoreFrom
    restoreFrom = null
    await nextTick()
    const element = scroller.value
    if (element) {
      element.scrollTop = element.scrollHeight - height + top
    }
  },
)
</script>

<template>
  <div ref="scroller" class="messages" role="log" aria-live="polite" @scroll.passive="onScroll">
    <div v-if="hasMore" class="messages__older">
      <button class="btn btn--ghost" type="button" :disabled="loadingOlder" @click="loadOlder">
        {{ loadingOlder ? 'Загрузка…' : 'Загрузить историю' }}
      </button>
    </div>

    <p v-if="loading" class="messages__state">Загрузка сообщений…</p>
    <p v-else-if="error" class="messages__state messages__state--error" role="alert">{{ error }}</p>
    <p v-else-if="messages.length === 0" class="messages__state">Сообщений пока нет — напишите первым.</p>

    <template v-for="row in rows" :key="row.key">
      <div v-if="row.type === 'day'" class="messages__day">
        <span>{{ row.label }}</span>
      </div>
      <MessageBubble
        v-else-if="row.message"
        :message="row.message"
        :is-own="row.message.user.id === currentUserId"
        :show-author="row.showAuthor ?? false"
        @retry="emit('retry', $event)"
      />
    </template>
  </div>
</template>

<style scoped>
.messages {
  display: flex;
  flex-direction: column;
  gap: var(--gap-sm);
  flex: 1;
  min-height: 0;
  padding: var(--gap-lg);
  overflow-y: auto;
  background: linear-gradient(180deg, var(--color-surface-muted), var(--color-surface));
  scroll-behavior: auto;
}

.messages__older {
  display: flex;
  justify-content: center;
  padding-bottom: var(--gap-sm);
}

.messages__day {
  align-self: center;
  padding: 2px 12px;
  border-radius: var(--radius-pill);
  background-color: rgba(18, 20, 28, 0.06);
  color: var(--color-text-muted);
  font-size: 12px;
  font-weight: 600;
}

.messages__state {
  margin: auto;
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.messages__state--error {
  color: var(--color-danger);
}
</style>
