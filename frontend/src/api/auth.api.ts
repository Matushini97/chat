// START_MODULE_CONTRACT
//   ID: M-FRONT-AUTH-API
//   PURPOSE: REST-вызовы аутентификации: опции WebAuthn, верификация, сессия, recovery
//   SCOPE: register/login options и verify, me, logout, добавление второго passkey
//   DEPENDS: M-FRONT-HTTP, M-FRONT-TYPES
//   ROLE: LIB
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   FlowOptionsResponse — flowId + опции для navigator.credentials
//   AuthResultResponse — пользователь + recovery-коды
//   MeResponse — текущая сессия
//   startRegistration — Получить опции регистрации
//   verifyRegistration — Отправить ответ аутентификатора
//   startAuthentication — Получить опции входа
//   verifyAuthentication — Отправить подтверждение входа
//   loginWithRecovery — Вход по коду восстановления
//   fetchMe — Текущая сессия
//   logout — Выход
//   startAddCredential — Опции для второго passkey
//   verifyAddCredential — Подтверждение второго passkey
// END_MODULE_MAP

import { apiGet, apiPost } from './http'
import type { AuthUser, WebAuthnOptionsJSON } from './types'

export interface FlowOptionsResponse {
  flowId: string
  options: WebAuthnOptionsJSON
}

export interface AuthResultResponse {
  user: AuthUser
  recoveryCodes: string[]
}

export interface MeResponse extends AuthUser {
  hasPasskeys: boolean
}

export function startRegistration(username: string): Promise<FlowOptionsResponse> {
  return apiPost<FlowOptionsResponse>('/auth/register/options', { username })
}

export function verifyRegistration(
  flowId: string,
  response: unknown,
): Promise<AuthResultResponse> {
  return apiPost<AuthResultResponse>('/auth/register/verify', { flowId, response })
}

export function startAuthentication(username?: string): Promise<FlowOptionsResponse> {
  return apiPost<FlowOptionsResponse>('/auth/login/options', username ? { username } : {})
}

export function verifyAuthentication(flowId: string, response: unknown): Promise<{ user: AuthUser }> {
  return apiPost<{ user: AuthUser }>('/auth/login/verify', { flowId, response })
}

export function loginWithRecovery(code: string): Promise<AuthResultResponse> {
  return apiPost<AuthResultResponse>('/auth/recovery/verify', { code })
}

export function fetchMe(): Promise<MeResponse> {
  return apiGet<MeResponse>('/auth/me')
}

export function logout(): Promise<void> {
  return apiPost<void>('/auth/logout')
}

export function startAddCredential(): Promise<FlowOptionsResponse> {
  return apiPost<FlowOptionsResponse>('/auth/add-credential/options', {})
}

export function verifyAddCredential(flowId: string, response: unknown): Promise<{ credentials: number }> {
  return apiPost<{ credentials: number }>('/auth/add-credential/verify', { flowId, response })
}
