// START_MODULE_CONTRACT
//   ID: M-FRONT-USERS-STORE
//   PURPOSE: Pinia-стор справочника пользователей (для выбора участников чата)
//   SCOPE: Загрузка списка пользователей; текущий пользователь берётся из auth-стора
//   DEPENDS: M-FRONT-USERS-API
//   ROLE: MODEL
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   useUsersStore — Стор справочника пользователей
// END_MODULE_MAP

import { defineStore } from 'pinia'
import { ref } from 'vue'
import { listUsers } from '../api/users.api'
import type { User } from '../api/types'

export const useUsersStore = defineStore('users', () => {
  const users = ref<User[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const loaded = ref(false)

  async function load(force = false): Promise<void> {
    if (loaded.value && !force) {
      return
    }
    loading.value = true
    error.value = null
    try {
      users.value = await listUsers()
      loaded.value = true
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Не удалось загрузить пользователей'
    } finally {
      loading.value = false
    }
  }

  function reset(): void {
    users.value = []
    loaded.value = false
    error.value = null
  }

  return { users, loading, error, loaded, load, reset }
})
