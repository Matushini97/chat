<script setup lang="ts">
// START_MODULE_CONTRACT
//   ID: M-FRONT-AUTH-VIEW
//   PURPOSE: Экран входа и регистрации по passkey (+ вход по коду восстановления)
//   SCOPE: Три режима (вход / регистрация / recovery), ошибки, экран одноразовых кодов
//   DEPENDS: M-FRONT-AUTH-STORE
//   ROLE: UI
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   (компонент) — экран аутентификации
//   AUTH_FORM — Форма входа, регистрации и восстановления
//   RECOVERY_CODES — Показ одноразовых кодов восстановления
// END_MODULE_MAP

import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth.store'

type Mode = 'login' | 'register' | 'recovery'

const auth = useAuthStore()
const router = useRouter()

const mode = ref<Mode>('login')
const username = ref('')
const recoveryCode = ref('')
const submitted = ref(false)

const busy = computed(() => auth.loading)
const canSubmit = computed(() => {
  if (busy.value) {
    return false
  }
  if (mode.value === 'recovery') {
    return recoveryCode.value.trim().length >= 10
  }
  // При входе имя необязательно: работает discoverable passkey
  return mode.value === 'login' || username.value.trim().length >= 2
})

function switchMode(next: Mode): void {
  mode.value = next
  auth.clearError()
  submitted.value = false
}

async function submit(): Promise<void> {
  if (!canSubmit.value) {
    return
  }
  submitted.value = true
  try {
    if (mode.value === 'register') {
      await auth.register(username.value.trim())
    } else if (mode.value === 'login') {
      await auth.login(username.value.trim() || undefined)
    } else {
      await auth.loginByRecoveryCode(recoveryCode.value)
    }
    // Вход успешен: экран /auth больше не нужен.
    // Коды восстановления показываются уже внутри чата отдельным уведомлением.
    await router.push({ name: 'home' })
  } catch {
    // Текст ошибки уже в сторе
  }
}
</script>

<template>
  <section class="auth">
    <div class="card">
      <header class="card__header">
        <h2 class="card__title">
          <template v-if="mode === 'login'">Вход в чат</template>
          <template v-else-if="mode === 'register'">Создание аккаунта</template>
          <template v-else>Вход по коду</template>
        </h2>
        <p class="card__text">
          <template v-if="mode === 'login'">Подтвердите вход нажатием на passkey — пароль не нужен.</template>
          <template v-else-if="mode === 'register'">
            Придумайте имя — устройство создаст passkey (Touch ID, Face ID или ключ безопасности).
          </template>
          <template v-else>Введите одноразовый код, который выдали при регистрации.</template>
        </p>
      </header>

      <form class="auth__form" @submit.prevent="submit">
        <template v-if="mode !== 'recovery'">
          <label class="auth__label" for="auth-username">
            Имя пользователя
            <span v-if="mode === 'login'" class="auth__optional">(необязательно)</span>
          </label>
          <input
            id="auth-username"
            v-model="username"
            class="field"
            autocomplete="username webauthn"
            maxlength="32"
            placeholder="например, alice"
            :required="mode === 'register'"
          />
        </template>

        <template v-else>
          <label class="auth__label" for="auth-code">Код восстановления</label>
          <input
            id="auth-code"
            v-model="recoveryCode"
            class="field auth__code-input"
            placeholder="XXXX-XXXX-XXXX"
            autocomplete="one-time-code"
            maxlength="32"
          />
        </template>

        <p v-if="auth.error" class="alert alert--danger" role="alert">{{ auth.error }}</p>

        <p v-if="!auth.passkeysSupported" class="alert alert--danger" role="alert">
          Браузер не поддерживает passkey. Нужен Safari 16+, Chrome 108+ или Firefox 119+.
        </p>

        <button class="btn btn--primary auth__submit" type="submit" :disabled="!canSubmit">
          <template v-if="busy">Подождите…</template>
          <template v-else-if="mode === 'login'">Войти с passkey</template>
          <template v-else-if="mode === 'register'">Создать passkey</template>
          <template v-else>Войти по коду</template>
        </button>
      </form>

      <footer class="auth__footer">
        <template v-if="mode === 'login'">
          <button class="link" type="button" @click="switchMode('register')">Создать аккаунт</button>
          <button class="link" type="button" @click="switchMode('recovery')">Нет доступа к passkey?</button>
        </template>
        <template v-else>
          <button class="link" type="button" @click="switchMode('login')">← Вернуться ко входу</button>
        </template>
      </footer>
    </div>

    <p v-if="submitted && auth.error" class="auth__hint">
      Если окно с passkey не появилось, проверьте, что открыт адрес <code>http://localhost:5173</code>.
    </p>
  </section>
</template>

<style scoped>
.auth {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--gap-lg);
  max-width: 440px;
  margin: 6vh auto 0;
}

.card {
  width: 100%;
  padding: var(--gap-2xl);
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md);
}

.card__header {
  margin-bottom: var(--gap-lg);
}

.card__title {
  font-size: var(--font-size-xl);
  margin-bottom: var(--gap-sm);
}

.card__text {
  color: var(--color-text-muted);
  line-height: 1.5;
  font-size: var(--font-size-sm);
}

.auth__form {
  display: flex;
  flex-direction: column;
  gap: var(--gap-md);
}

.auth__label {
  font-size: var(--font-size-sm);
  font-weight: 600;
  color: var(--color-text-muted);
}

.auth__optional {
  font-weight: 400;
  opacity: 0.75;
}

.auth__submit {
  margin-top: var(--gap-sm);
  height: 46px;
}

.auth__footer {
  display: flex;
  flex-direction: column;
  gap: var(--gap-sm);
  margin-top: var(--gap-lg);
  padding-top: var(--gap-lg);
  border-top: 1px solid var(--color-border);
}

.link {
  align-self: flex-start;
  padding: 0;
  border: none;
  background: none;
  color: var(--color-primary);
  font-size: var(--font-size-sm);
  font-weight: 600;
}

.link:hover {
  text-decoration: underline;
}

.auth__code-input {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.auth__hint {
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
  text-align: center;
}
</style>
