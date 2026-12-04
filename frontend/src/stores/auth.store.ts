// START_MODULE_CONTRACT
//   ID: M-FRONT-AUTH-STORE
//   PURPOSE: Pinia-стор аутентификации: сессия, вход/регистрация по passkey, recovery
//   SCOPE: Загрузка /auth/me, регистрация, вход, recovery-вход, выход, добавление устройства
//   DEPENDS: M-FRONT-AUTH-API, M-FRONT-WEBAUTHN-LIB
//   ROLE: MODEL
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   useAuthStore — Стор аутентификации
// END_MODULE_MAP

import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  fetchMe,
  loginWithRecovery,
  logout as logoutRequest,
  startAddCredential,
  startAuthentication,
  startRegistration,
  verifyAddCredential,
  verifyAuthentication,
  verifyRegistration,
} from '../api/auth.api'
import type { AuthUser } from '../api/types'
import {
  browserSupportsPasskeys,
  createCredential,
  getCredential,
  PasskeyError,
  toPasskeyError,
} from '../lib/webauthn'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<AuthUser | null>(null)
  const hasPasskeys = ref(false)
  const loading = ref(false)
  const checked = ref(false)
  const error = ref<string | null>(null)
  /** Одноразовые коды восстановления — показываем ровно один раз. */
  const freshRecoveryCodes = ref<string[]>([])

  const isAuthenticated = computed(() => user.value !== null)
  const passkeysSupported = computed(() => browserSupportsPasskeys())

  function clearError(): void {
    error.value = null
  }

  async function restore(): Promise<void> {
    // Повторный вызов не должен затирать только что полученную сессию
    if (checked.value) {
      return
    }
    loading.value = true
    try {
      const me = await fetchMe()
      user.value = { id: me.id, username: me.username }
      hasPasskeys.value = me.hasPasskeys
    } catch {
      // 401 — нормальное состояние «не вошёл», а не ошибка для пользователя
      user.value = null
      hasPasskeys.value = false
    } finally {
      loading.value = false
      checked.value = true
    }
  }

  /** Регистрация: опции → WebAuthn в браузере → верификация на сервере. */
  async function register(username: string): Promise<void> {
    error.value = null
    loading.value = true
    try {
      const { flowId, options } = await startRegistration(username)
      const credential = await createCredential(options)
      const result = await verifyRegistration(flowId, credential)
      user.value = result.user
      hasPasskeys.value = true
      freshRecoveryCodes.value = result.recoveryCodes
    } catch (cause) {
      error.value = messageOf(cause)
      throw cause
    } finally {
      loading.value = false
    }
  }

  async function login(username?: string): Promise<void> {
    error.value = null
    loading.value = true
    try {
      const { flowId, options } = await startAuthentication(username)
      const assertion = await getCredential(options)
      const result = await verifyAuthentication(flowId, assertion)
      user.value = result.user
      hasPasskeys.value = true
    } catch (cause) {
      error.value = messageOf(cause)
      throw cause
    } finally {
      loading.value = false
    }
  }

  async function loginByRecoveryCode(code: string): Promise<void> {
    error.value = null
    loading.value = true
    try {
      const result = await loginWithRecovery(code.trim())
      user.value = result.user
      freshRecoveryCodes.value = result.recoveryCodes
      // После входа по коду passkey может отсутствовать — уточняем состояние
      const me = await fetchMe().catch(() => null)
      hasPasskeys.value = me?.hasPasskeys ?? false
    } catch (cause) {
      error.value = messageOf(cause)
      throw cause
    } finally {
      loading.value = false
    }
  }

  /** Вход по коду восстановления даёт возможность привязать новый passkey. */
  async function addPasskey(): Promise<void> {
    error.value = null
    if (!user.value) {
      throw new PasskeyError('Сначала войдите в аккаунт')
    }
    loading.value = true
    try {
      const { flowId, options } = await startAddCredential()
      // Имя и id аккаунта подставляет сервер: подменять их на клиенте нельзя
      const credential = await createCredential(options)
      await verifyAddCredential(flowId, credential)
      hasPasskeys.value = true
    } catch (cause) {
      error.value = messageOf(cause)
      throw cause
    } finally {
      loading.value = false
    }
  }

  async function logout(): Promise<void> {
    try {
      await logoutRequest()
    } finally {
      user.value = null
      hasPasskeys.value = false
      freshRecoveryCodes.value = []
    }
  }

  function dismissRecoveryCodes(): void {
    freshRecoveryCodes.value = []
  }

  return {
    user,
    hasPasskeys,
    loading,
    checked,
    error,
    freshRecoveryCodes,
    isAuthenticated,
    passkeysSupported,
    restore,
    register,
    login,
    loginByRecoveryCode,
    addPasskey,
    logout,
    clearError,
    dismissRecoveryCodes,
  }
})

/** Единое превращение ошибки в текст: WebAuthn-ошибки понятны пользователю. */
function messageOf(cause: unknown): string {
  const passkeyError = toPasskeyError(cause)
  if (passkeyError) {
    return passkeyError.message
  }
  if (cause instanceof Error) {
    return cause.message
  }
  return 'Не удалось выполнить операцию'
}
