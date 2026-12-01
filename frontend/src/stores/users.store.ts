// START_MODULE_CONTRACT
//   ID: M-FRONT-USERS-STORE
//   PURPOSE: Pinia-стор пользователей и текущей «личности» браузера
//   SCOPE: Загрузка списка, создание пользователя, сохранение выбранного пользователя в localStorage
//   DEPENDS: M-FRONT-USERS-API
//   ROLE: MODEL
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   useUsersStore — Стор пользователей
// END_MODULE_MAP

import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { createUser, listUsers } from '../api/users.api'
import type { User } from '../api/types'

const STORAGE_KEY = 'chat.currentUserId'

export const useUsersStore = defineStore('users', () => {
  const users = ref<User[]>([])
  const currentUserId = ref<string | null>(localStorage.getItem(STORAGE_KEY))
  const loading = ref(false)
  const error = ref<string | null>(null)

  const currentUser = computed<User | null>(() => users.value.find((user) => user.id === currentUserId.value) ?? null)

  function selectUser(userId: string | null): void {
    currentUserId.value = userId
    if (userId) {
      localStorage.setItem(STORAGE_KEY, userId)
    } else {
      localStorage.removeItem(STORAGE_KEY)
    }
  }

  async function load(): Promise<void> {
    loading.value = true
    error.value = null
    try {
      users.value = await listUsers()
      // Сохранённый пользователь мог быть удалён из БД — сбрасываем выбор
      if (currentUserId.value && !users.value.some((user) => user.id === currentUserId.value)) {
        selectUser(null)
      }
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Не удалось загрузить пользователей'
    } finally {
      loading.value = false
    }
  }

  async function register(username: string): Promise<User> {
    const user = await createUser(username)
    if (!users.value.some((item) => item.id === user.id)) {
      users.value = [...users.value, user]
    }
    selectUser(user.id)
    return user
  }

  return { users, currentUserId, currentUser, loading, error, load, register, selectUser }
})
