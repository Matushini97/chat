// START_MODULE_CONTRACT
//   ID: M-FRONT-APP
//   PURPOSE: Корневой компонент: каркас приложения, сессия и индикатор соединения
//   SCOPE: Шапка с пользователем и выходом, роут-вью, восстановление сессии при старте
//   DEPENDS: M-FRONT-CONNECTION-BADGE, M-FRONT-USER-MENU, M-FRONT-RECOVERY-NOTICE, M-FRONT-AUTH-STORE, M-FRONT-CONNECTION-STORE
//   ROLE: UI
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

<script setup lang="ts">
// START_MODULE_MAP
//   APP — Каркас приложения: шапка, сессия, роут-вью
// END_MODULE_MAP

import { computed, onMounted } from 'vue'
import { RouterView } from 'vue-router'
import ConnectionBadge from './components/ConnectionBadge.vue'
import UserMenu from './components/UserMenu.vue'
import RecoveryCodeNotice from './components/RecoveryCodeNotice.vue'
import { useAuthStore } from './stores/auth.store'
import { useConnectionStore } from './stores/connection.store'

const auth = useAuthStore()
const connectionStore = useConnectionStore()

const showConnection = computed(() => auth.isAuthenticated)

onMounted(async () => {
  // Сессия живёт в httpOnly cookie: при старте спрашиваем сервер, кто вошёл
  await auth.restore()
})
</script>

<template>
  <div class="app">
    <header class="app__header">
      <div class="app__brand">
        <span class="app__logo">Ч</span>
        <div class="app__brand-text">
          <h1 class="app__title">Чат</h1>
          <p class="app__subtitle">Vue 3 · NestJS · Prisma · Socket.IO · passkey</p>
        </div>
      </div>

      <div class="app__header-right">
        <ConnectionBadge v-if="showConnection" :status="connectionStore.status" />
        <UserMenu v-if="showConnection" />
      </div>
    </header>

    <main class="app__main">
      <RouterView />
    </main>

    <!-- Код восстановления показывается поверх любого экрана: увидеть его можно только один раз -->
    <RecoveryCodeNotice />
  </div>
</template>

<style scoped>
.app {
  display: flex;
  flex-direction: column;
  height: 100%;
  max-width: 1280px;
  margin: 0 auto;
  padding: var(--gap-lg);
  gap: var(--gap-lg);
}

.app__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--gap-lg);
  padding: var(--gap-md) var(--gap-lg);
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.app__brand {
  display: flex;
  align-items: center;
  gap: var(--gap-md);
  min-width: 0;
}

.app__logo {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  flex: 0 0 40px;
  border-radius: var(--radius-md);
  background: linear-gradient(140deg, var(--color-primary), #8b7bff);
  color: var(--color-text-inverse);
  font-weight: 700;
  font-size: var(--font-size-lg);
}

.app__title {
  font-size: var(--font-size-lg);
  font-weight: 700;
  line-height: 1.2;
}

.app__subtitle {
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
  white-space: nowrap;
}

.app__header-right {
  display: flex;
  align-items: center;
  gap: var(--gap-md);
}

.app__main {
  flex: 1;
  min-height: 0;
}

@media (max-width: 720px) {
  .app {
    padding: var(--gap-sm);
    gap: var(--gap-sm);
  }

  .app__subtitle {
    display: none;
  }
}
</style>
