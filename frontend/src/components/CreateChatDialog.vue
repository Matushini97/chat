<script setup lang="ts">
// START_MODULE_CONTRACT
//   ID: M-FRONT-CREATE-CHAT-DIALOG
//   PURPOSE: Диалог создания чата с выбором участников
//   SCOPE: Название, чекбоксы пользователей, валидация, отправка
//   DEPENDS: M-FRONT-USERS-STORE, M-FRONT-TYPES
//   ROLE: UI
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   (см. блоки и экспорты ниже)
// END_MODULE_MAP

import { computed, ref } from 'vue'
import type { User } from '../api/types'

const props = defineProps<{ users: User[]; currentUserId: string | null }>()
const emit = defineEmits<{
  (event: 'close'): void
  (event: 'create', payload: { name: string; memberIds: string[] }): void
}>()

const name = ref('')
const selected = ref<string[]>(props.currentUserId ? [props.currentUserId] : [])
const submitting = ref(false)
const error = ref<string | null>(null)

const canSubmit = computed(() => name.value.trim().length > 0 && selected.value.length > 0 && !submitting.value)

function toggle(userId: string): void {
  selected.value = selected.value.includes(userId)
    ? selected.value.filter((id) => id !== userId)
    : [...selected.value, userId]
}

function submit(): void {
  if (!canSubmit.value) {
    return
  }
  submitting.value = true
  error.value = null
  try {
    emit('create', { name: name.value.trim(), memberIds: selected.value })
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Не удалось создать чат'
    submitting.value = false
  }
}
</script>

<template>
  <div class="overlay" role="presentation" @click.self="emit('close')">
    <form class="dialog" role="dialog" aria-modal="true" aria-labelledby="create-chat-title" @submit.prevent="submit">
      <h2 id="create-chat-title" class="dialog__title">Новый чат</h2>

      <label class="dialog__label" for="chat-name">Название</label>
      <input id="chat-name" v-model="name" class="field" maxlength="80" placeholder="Например, «Проект»" />

      <fieldset class="dialog__members">
        <legend class="dialog__label">Участники</legend>
        <label v-for="user in users" :key="user.id" class="dialog__member">
          <input
            type="checkbox"
            :checked="selected.includes(user.id)"
            :disabled="user.id === currentUserId"
            @change="toggle(user.id)"
          />
          <span>{{ user.username }}</span>
          <span v-if="user.id === currentUserId" class="dialog__hint">(вы)</span>
        </label>
      </fieldset>

      <p v-if="error" class="alert alert--danger" role="alert">{{ error }}</p>

      <div class="dialog__actions">
        <button class="btn btn--ghost" type="button" @click="emit('close')">Отмена</button>
        <button class="btn btn--primary" type="submit" :disabled="!canSubmit">Создать</button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  display: grid;
  place-items: center;
  padding: var(--gap-lg);
  background-color: rgba(18, 20, 28, 0.45);
  z-index: 50;
}

.dialog {
  display: flex;
  flex-direction: column;
  gap: var(--gap-md);
  width: min(420px, 100%);
  padding: var(--gap-xl);
  background-color: var(--color-surface);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg);
}

.dialog__title {
  font-size: var(--font-size-xl);
}

.dialog__label {
  font-size: var(--font-size-sm);
  font-weight: 600;
  color: var(--color-text-muted);
}

.dialog__members {
  display: flex;
  flex-direction: column;
  gap: var(--gap-sm);
  margin: 0;
  padding: 0;
  border: none;
}

.dialog__member {
  display: flex;
  align-items: center;
  gap: var(--gap-sm);
  font-size: var(--font-size-sm);
}

.dialog__hint {
  color: var(--color-text-muted);
}

.dialog__actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--gap-sm);
  margin-top: var(--gap-sm);
}
</style>
