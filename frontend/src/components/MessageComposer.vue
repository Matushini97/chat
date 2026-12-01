<script setup lang="ts">
// START_MODULE_CONTRACT
//   ID: M-FRONT-COMPOSER
//   PURPOSE: Поле ввода и отправка сообщения
//   SCOPE: Многострочный ввод, Enter — отправить, Shift+Enter — перенос, лимит длины, состояние отправки
//   DEPENDS: M-FRONT-TYPES
//   ROLE: UI
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   (см. блоки и экспорты ниже)
// END_MODULE_MAP

import { computed, ref, watch } from 'vue'

const MESSAGE_MAX_LENGTH = 2000
const WARN_THRESHOLD = 1800

const props = defineProps<{ disabled?: boolean; placeholder?: string }>()
const emit = defineEmits<{ (event: 'send', content: string): void }>()

const draft = ref('')
const textarea = ref<HTMLTextAreaElement | null>(null)

const trimmed = computed(() => draft.value.trim())
const canSend = computed(() => trimmed.value.length > 0 && trimmed.value.length <= MESSAGE_MAX_LENGTH && !props.disabled)
const tooLong = computed(() => draft.value.length > MESSAGE_MAX_LENGTH)

function submit(): void {
  if (!canSend.value) {
    return
  }
  emit('send', trimmed.value)
  draft.value = ''
  autosize()
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault()
    submit()
  }
}

/** Автовысота: поле растёт под текст до 140px, дальше скроллится. */
function autosize(): void {
  const element = textarea.value
  if (!element) {
    return
  }
  element.style.height = 'auto'
  element.style.height = `${Math.min(element.scrollHeight, 140)}px`
}

watch(draft, () => autosize())
</script>

<template>
  <form class="composer" @submit.prevent="submit">
    <div class="composer__field-wrap">
      <textarea
        ref="textarea"
        v-model="draft"
        class="composer__field"
        :placeholder="placeholder ?? 'Напишите сообщение…'"
        :disabled="disabled"
        rows="1"
        maxlength="4000"
        aria-label="Текст сообщения"
        @keydown="onKeydown"
      />
      <span v-if="draft.length >= WARN_THRESHOLD" class="composer__counter" :class="{ 'composer__counter--error': tooLong }">
        {{ draft.length }}/{{ MESSAGE_MAX_LENGTH }}
      </span>
    </div>

    <button class="btn btn--primary composer__send" type="submit" :disabled="!canSend">
      Отправить
    </button>

    <p v-if="tooLong" class="composer__error" role="alert">Сообщение длиннее {{ MESSAGE_MAX_LENGTH }} символов</p>
  </form>
</template>

<style scoped>
.composer {
  display: flex;
  align-items: flex-end;
  gap: var(--gap-md);
  padding: var(--gap-md) var(--gap-lg);
  border-top: 1px solid var(--color-border);
  background-color: var(--color-surface);
  position: relative;
}

.composer__field-wrap {
  position: relative;
  flex: 1;
  min-width: 0;
}

.composer__field {
  width: 100%;
  min-height: 44px;
  max-height: 140px;
  padding: 11px 14px;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-md);
  background-color: var(--color-surface-muted);
  resize: none;
  line-height: 1.4;
  transition: border-color 0.15s ease;
}

.composer__field:focus {
  outline: none;
  border-color: var(--color-primary);
  background-color: var(--color-surface);
}

.composer__field:disabled {
  opacity: 0.6;
}

.composer__counter {
  position: absolute;
  right: 10px;
  bottom: -18px;
  font-size: 11px;
  color: var(--color-text-muted);
}

.composer__counter--error {
  color: var(--color-danger);
}

.composer__send {
  height: 44px;
}

.composer__error {
  position: absolute;
  top: -22px;
  right: var(--gap-lg);
  padding: 2px 8px;
  border-radius: var(--radius-sm);
  background-color: var(--color-danger-soft);
  color: var(--color-danger);
  font-size: 11px;
}

@media (max-width: 720px) {
  .composer {
    padding: var(--gap-sm);
    gap: var(--gap-sm);
  }

  .composer__send {
    padding: 10px 14px;
  }
}
</style>
