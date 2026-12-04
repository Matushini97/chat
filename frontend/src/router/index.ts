// START_MODULE_CONTRACT
//   ID: M-FRONT-ROUTER
//   PURPOSE: Роутер приложения: экран входа и чат с защитой маршрутов сессией
//   SCOPE: Маршруты '/auth', '/', '/chats/:chatId', guard по /auth/me
//   DEPENDS: M-FRONT-AUTH-VIEW, M-FRONT-CHAT-VIEW, M-FRONT-AUTH-STORE
//   ROLE: RUNTIME
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   router — Экземпляр Vue Router
// END_MODULE_MAP

import { createRouter, createWebHistory } from 'vue-router'
import ChatView from '../views/ChatView.vue'
import AuthView from '../views/AuthView.vue'
import { useAuthStore } from '../stores/auth.store'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/auth', name: 'auth', component: AuthView, meta: { public: true } },
    { path: '/', name: 'home', component: ChatView },
    { path: '/chats/:chatId', name: 'chat', component: ChatView, props: true },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

/**
 * Guard опирается на состояние стора, а не на повторный запрос к серверу:
 * restore() идемпотентен и сам решает, нужен ли запрос (checked).
 * Важно не дёргать /auth/me на каждый переход — это лишние 401 в консоли.
 */
router.beforeEach(async (to) => {
  const auth = useAuthStore()

  if (!auth.checked) {
    await auth.restore()
  }

  if (to.meta.public) {
    // Вошедшему пользователю экран входа не нужен
    return auth.isAuthenticated ? { name: 'home' } : true
  }

  if (!auth.isAuthenticated) {
    return { name: 'auth' }
  }

  return true
})
