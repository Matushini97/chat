// START_MODULE_CONTRACT
//   ID: M-FRONT-CONNECTION-STORE
//   PURPOSE: Общий статус WebSocket-соединения для UI (шапка и панель чата)
//   SCOPE: Статус соединения, признак наличия активной комнаты, последняя ошибка транспорта
//   DEPENDS: M-FRONT-SOCKET-CLIENT
//   ROLE: MODEL
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   useConnectionStore — Стор состояния соединения
// END_MODULE_MAP

import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { ConnectionStatus } from '../realtime/socket'

export const useConnectionStore = defineStore('connection', () => {
  const status = ref<ConnectionStatus>('idle')
  const lastError = ref<string | null>(null)

  function setStatus(next: ConnectionStatus): void {
    status.value = next
    if (next === 'connected') {
      lastError.value = null
    }
  }

  function setError(message: string | null): void {
    lastError.value = message
  }

  return { status, lastError, setStatus, setError }
})
