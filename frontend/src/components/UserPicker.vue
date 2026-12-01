<script setup lang="ts">
// START_MODULE_CONTRACT
//   ID: M-FRONT-USER-PICKER
//   PURPOSE: Выбор «кто я» в браузере без авторизации + регистрация нового имени
//   SCOPE: Селект пользователей, форма создания пользователя, индикация ошибок
//   DEPENDS: M-FRONT-USERS-STORE
//   ROLE: UI
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   (см. блоки и экспорты ниже)
// END_MODULE_MAP

import { computed, ref } from 'vue'
import { useUsersStore } from '../stores/users.store'

const usersStore = useUsersStore()
const isRegistering = ref(false)
const newUsername = ref('')
const submitting = ref(false)
const formError = ref<string | null>(null)

const canSubmit = computed(() => newUsername.value.trim().length >= 2 && !submitting.value)

function onSelect(event: Event): void {
  const value = (event.target as HTMLSelectElement).value
  usersStore.selectUser(value || null)
}

async function submit(): Promise<void> {
  if (!canSubmit.value) {
    return
  }
  submitting.value = true
  formError.value = null
  try {
    await usersStore.register(newUsername.value.trim())
    newUsername.value = ''
    isRegistering.value = false
  } catch (cause) {
    formError.value = cause instanceof Error ? cause.message : 'Не удалось создать пользователя'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="picker">
    <template v-if="!isRegistering">
      <label class="picker__label" for="user-select">Я:</label>
      <select
        id="user-select"
        class="field picker__select"
        :value="usersStore.currentUserId ?? ''"
        :disabled="usersStore.loading"
        @change="onSelect"
      >
        <option value="" disabled>Выберите пользователя</option>
        <option v-for="user in usersStore.users" :key="user.id" :value="user.id">{{ user.username }}</option>
      </select>
      <button class="btn btn--ghost picker__action" type="button" @click="isRegistering = true">Новый</button>
    </template>

    <form v-else class="picker picker--form" @submit.prevent="submit">
      <input
        v-model="newUsername"
        class="field picker__select"
        placeholder="Имя пользователя"
        maxlength="32"
        minlength="2"
        aria-label="Имя нового пользователя"
      />
      <button class="btn btn--primary picker__action" type="submit" :disabled="!canSubmit">Создать</button>
      <button class="btn btn--ghost picker__action" type="button" @click="isRegistering = false">Отмена</button>
    </form>

    <p v-if="formError" class="picker__error" role="alert">{{ formError }}</p>
    <p v-else-if="usersStore.error" class="picker__error" role="alert">{{ usersStore.error }}</p>
  </div>
</template>

<style scoped>
.picker {
  display: flex;
  align-items: center;
  gap: var(--gap-sm);
  position: relative;
}

.picker__label {
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
}

.picker__select {
  width: auto;
  min-width: 150px;
  padding: 7px 12px;
  font-size: var(--font-size-sm);
}

.picker__action {
  padding: 7px 12px;
  font-size: var(--font-size-sm);
}

.picker__error {
  position: absolute;
  top: 100%;
  right: 0;
  margin-top: var(--gap-sm);
  padding: 6px 10px;
  border-radius: var(--radius-sm);
  background-color: var(--color-danger-soft);
  color: var(--color-danger);
  font-size: var(--font-size-sm);
  white-space: nowrap;
  z-index: 10;
}

@media (max-width: 720px) {
  .picker__label {
    display: none;
  }

  .picker__select {
    min-width: 0;
    width: 120px;
  }
}
</style>
