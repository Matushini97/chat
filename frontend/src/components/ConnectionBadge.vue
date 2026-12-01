<script setup lang="ts">
// START_MODULE_CONTRACT
//   ID: M-FRONT-CONNECTION-BADGE
//   PURPOSE: Индикатор состояния WebSocket-соединения
//   SCOPE: Цвет и подпись по статусу, подсказка о переподключении
//   DEPENDS: M-FRONT-SOCKET-CLIENT
//   ROLE: UI
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   (см. блоки и экспорты ниже)
// END_MODULE_MAP

import { computed } from 'vue'
import type { ConnectionStatus } from '../realtime/socket'

const props = defineProps<{ status: ConnectionStatus }>()

const label = computed(() => {
  switch (props.status) {
    case 'connected':
      return 'Онлайн'
    case 'connecting':
      return 'Подключение…'
    case 'reconnecting':
      return 'Переподключение…'
    case 'error':
      return 'Нет связи'
    case 'disconnected':
      return 'Отключено'
    default:
      return 'Ожидание'
  }
})
</script>

<template>
  <span class="badge" :class="`badge--${status}`" role="status" :aria-label="`WebSocket: ${label}`">
    <span class="badge__dot" aria-hidden="true" />
    {{ label }}
  </span>
</template>

<style scoped>
.badge {
  display: inline-flex;
  align-items: center;
  gap: var(--gap-sm);
  padding: 6px 12px;
  border-radius: var(--radius-pill);
  font-size: var(--font-size-sm);
  font-weight: 600;
  background-color: var(--color-surface-muted);
  color: var(--color-text-muted);
}

.badge__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background-color: currentColor;
}

.badge--connected {
  background-color: #e8f7ee;
  color: var(--color-success);
}

.badge--connecting,
.badge--reconnecting {
  background-color: #fdf3e4;
  color: var(--color-warning);
}

.badge--reconnecting .badge__dot {
  animation: pulse 1s ease-in-out infinite;
}

.badge--error {
  background-color: var(--color-danger-soft);
  color: var(--color-danger);
}

@keyframes pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.25;
  }
}
</style>
