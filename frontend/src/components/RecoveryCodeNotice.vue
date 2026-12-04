// START_MODULE_CONTRACT
//   ID: M-FRONT-RECOVERY-NOTICE
//   PURPOSE: Единожды показывает новый код восстановления после регистрации или recovery-входа
//   SCOPE: Модальное уведомление с кодом, копированием и подтверждением сохранения
//   DEPENDS: M-FRONT-AUTH-STORE
//   ROLE: UI
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

<script setup lang="ts">
// START_MODULE_MAP
//   RECOVERY_NOTICE — Модальное уведомление с одноразовым кодом
// END_MODULE_MAP

import { computed, ref } from 'vue'
import { useAuthStore } from '../stores/auth.store'

const auth = useAuthStore()
const copied = ref(false)

const code = computed(() => auth.freshRecoveryCodes[0] ?? '')
const isOpen = computed(() => auth.freshRecoveryCodes.length > 0)

async function copy(): Promise<void> {
  try {
    await navigator.clipboard.writeText(code.value)
    copied.value = true
  } catch {
    // Буфер обмена может быть недоступен: код остаётся на экране, его можно выбрать вручную
    copied.value = false
  }
}

function close(): void {
  copied.value = false
  auth.dismissRecoveryCodes()
}
</script>

<template>
  <div v-if="isOpen" class="overlay" role="presentation">
    <div class="card" role="dialog" aria-modal="true" aria-labelledby="recovery-title">
      <h2 id="recovery-title" class="card__title">Сохраните код восстановления</h2>
      <p class="card__text">
        Он понадобится, если passkey станет недоступен: потеря устройства, новый браузер,
        очистка данных сайта. Код одноразовый и больше не будет показан.
      </p>

      <code class="card__code">{{ code }}</code>

      <div class="card__actions">
        <button class="btn btn--ghost" type="button" @click="copy">{{ copied ? 'Скопировано' : 'Скопировать' }}</button>
        <button class="btn btn--primary" type="button" @click="close">Я сохранил</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: grid;
  place-items: center;
  padding: var(--gap-lg);
  background-color: rgba(18, 20, 28, 0.45);
}

.card {
  width: min(440px, 100%);
  padding: var(--gap-2xl);
  background-color: var(--color-surface);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg);
}

.card__title {
  font-size: var(--font-size-xl);
  margin-bottom: var(--gap-sm);
}

.card__text {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
  line-height: 1.5;
}

.card__code {
  display: block;
  margin: var(--gap-lg) 0;
  padding: var(--gap-lg);
  border-radius: var(--radius-md);
  border: 1px dashed var(--color-border-strong);
  background-color: var(--color-surface-muted);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: var(--font-size-lg);
  letter-spacing: 0.12em;
  text-align: center;
  user-select: all;
}

.card__actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--gap-sm);
}
</style>
