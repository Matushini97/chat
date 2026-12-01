// START_MODULE_CONTRACT
//   ID: M-FRONT-MAIN
//   PURPOSE: Точка входа Vue-приложения: подключение Pinia, роутера и глобальных стилей
//   SCOPE: Создание приложения и mount в #app
//   DEPENDS: M-FRONT-ROUTER
//   ROLE: RUNTIME
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   (side effects) — инициализация Vue-приложения
// END_MODULE_MAP

import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { router } from './router'
import './assets/styles.css'

const app = createApp(App)

app.use(createPinia())
app.use(router)
app.mount('#app')
