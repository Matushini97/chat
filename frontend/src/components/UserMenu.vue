// START_MODULE_CONTRACT
//   ID: M-FRONT-USER-MENU
//   PURPOSE: Меню авторизованного пользователя: аккаунт, привязка passkey, выход
//   SCOPE: Имя, предупреждение об отсутствии passkey, добавление устройства, logout
//   DEPENDS: M-FRONT-AUTH-STORE
//   ROLE: UI
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

<script setup lang="ts">
// START_MODULE_MAP
//   USER_MENU — Меню пользователя в шапке
// END_MODULE_MAP

import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth.store'

const auth = useAuthStore()
const router = useRouter()
const isOpen = ref(false)
const passkeyError = ref<string | null>(null)

const username = computed(() => auth.user?.username ?? '')

async function addPasskey(): Promise<void> {
  passkeyError.value = null
  try {
    await auth.addPasskey()
  } catch (cause) {
    passkeyError.value = cause instanceof Error ? cause.message : 'Не удалось привязать passkey'
  }
}

async function logout(): Promise<void> {
  await auth.logout()
  isOpen.value = false
  await router.push({ name: 'auth' })
}
</script>

<template>
  <div class="user-menu">
    <button
      type="button"
      class="user-menu__trigger"
      :aria-expanded="isOpen"
      aria-haspopup="menu"
      @click="isOpen = !isOpen"
    >
      <span class="user-menu__avatar" aria-hidden="true">{{ username.charAt(0).toUpperCase() }}</span>
      <span class="user-menu__name">{{ username }}</span>
      <span class="user-menu__chevron" aria-hidden="true">▾</span>
    </button>

    <div v-if="isOpen" class="user-menu__panel" role="menu">
      <p v-if="!auth.hasPasskeys" class="user-menu__warning">
        Passkey не привязан — вход возможен только по коду восстановления.
      </p>
      <button class="user-menu__item" type="button" role="menuitem" :disabled="auth.loading" @click="addPasskey">
        {{ auth.hasPasskeys ? 'Привязать ещё одно устройство' : 'Создать passkey' }}
      </button>
      <button class="user-menu__item user-menu__item--danger" type="button" role="menuitem" @click="logout">
        Выйти
      </button>
      <p v-if="passkeyError" class="user-menu__error" role="alert">{{ passkeyError }}</p>
    </div>
  </div>
</template>

<style scoped>
.user-menu {
  position: relative;
}

.user-menu__trigger {
  display: flex;
  align-items: center;
  gap: var(--gap-sm);
  padding: 5px 12px 5px 5px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-pill);
  background-color: var(--color-surface-muted);
}

.user-menu__trigger:hover {
  background-color: var(--color-primary-soft);
}

.user-menu__avatar {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: linear-gradient(140deg, var(--color-primary), #8b7bff);
  color: var(--color-text-inverse);
  font-size: 12px;
  font-weight: 700;
}

.user-menu__name {
  font-size: var(--font-size-sm);
  font-weight: 600;
}

.user-menu__chevron {
  font-size: 10px;
  color: var(--color-text-muted);
}

.user-menu__panel {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 40;
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 260px;
  padding: var(--gap-sm);
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-md);
}

.user-menu__warning {
  padding: var(--gap-sm);
  border-radius: var(--radius-sm);
  background-color: #fdf3e4;
  color: var(--color-warning);
  font-size: 12px;
  line-height: 1.4;
}

.user-menu__item {
  padding: var(--gap-sm) var(--gap-md);
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  text-align: left;
  font-size: var(--font-size-sm);
}

.user-menu__item:hover:not(:disabled) {
  background-color: var(--color-surface-muted);
}

.user-menu__item--danger {
  color: var(--color-danger);
}

.user-menu__error {
  padding: var(--gap-sm);
  color: var(--color-danger);
  font-size: 12px;
}
</style>
