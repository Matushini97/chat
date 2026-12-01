// START_MODULE_CONTRACT
//   ID: M-FRONT-ROUTER
//   PURPOSE: Роутер приложения: чат как «страница», активный чат — параметр маршрута
//   SCOPE: Маршруты '/', '/chats/:chatId', история через hash
//   DEPENDS: M-FRONT-CHAT-VIEW
//   ROLE: RUNTIME
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   router — Экземпляр Vue Router
// END_MODULE_MAP

import { createRouter, createWebHistory } from 'vue-router'
import ChatView from '../views/ChatView.vue'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: ChatView },
    { path: '/chats/:chatId', name: 'chat', component: ChatView, props: true },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})
