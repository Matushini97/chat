// START_MODULE_CONTRACT
//   ID: M-FRONT-WEBAUTHN-LIB
//   PURPOSE: Обёртка над @simplewebauthn/browser с понятными пользователю ошибками
//   SCOPE: Проверка поддержки, создание passkey, получение assertion, маппинг DOMException
//   DEPENDS: M-FRONT-TYPES
//   ROLE: LIB
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   PasskeyError — Ошибка сценария passkey с человекочитаемым текстом
//   browserSupportsPasskeys — Доступен ли WebAuthn в этом браузере
//   createCredential — Создать passkey (регистрация)
//   getCredential — Получить подпись passkey (вход)
//   toPasskeyError — Привести ошибку браузера к PasskeyError
//   PASSKEY_WRAPPER — Вызовы WebAuthn и маппинг ошибок
// END_MODULE_MAP

import { startAuthentication, startRegistration } from '@simplewebauthn/browser'
import type { WebAuthnOptionsJSON } from '../api/types'

export class PasskeyError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PasskeyError'
  }
}

// START_BLOCK_PASSKEY_WRAPPER
/**
 * Браузер бросает DOMException с техническими именами (NotAllowedError и т. п.).
 * Пользователю нужно объяснить, что делать, а не показывать код ошибки.
 */
export function browserSupportsPasskeys(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.credentials?.create === 'function'
  )
}

export async function createCredential(options: WebAuthnOptionsJSON): Promise<unknown> {
  if (!browserSupportsPasskeys()) {
    throw new PasskeyError('Браузер не поддерживает passkey. Нужен Safari 16+, Chrome 108+ или Firefox 119+.')
  }
  try {
    return await startRegistration({ optionsJSON: options as never })
  } catch (cause) {
    throw toPasskeyError(cause) ?? cause
  }
}

export async function getCredential(options: WebAuthnOptionsJSON): Promise<unknown> {
  if (!browserSupportsPasskeys()) {
    throw new PasskeyError('Браузер не поддерживает passkey. Нужен Safari 16+, Chrome 108+ или Firefox 119+.')
  }
  try {
    return await startAuthentication({ optionsJSON: options as never })
  } catch (cause) {
    throw toPasskeyError(cause) ?? cause
  }
}

export function toPasskeyError(cause: unknown): PasskeyError | null {
  if (cause instanceof PasskeyError) {
    return cause
  }
  const name = (cause as { name?: string } | null)?.name
  switch (name) {
    case 'NotAllowedError':
      // Самая частая ситуация: пользователь закрыл окно или отменил биометрию
      return new PasskeyError('Подтверждение отменено или истекло время. Попробуйте снова.')
    case 'InvalidStateError':
      return new PasskeyError('Этот passkey уже создан на устройстве. Войдите с его помощью.')
    case 'SecurityError':
      return new PasskeyError('Небезопасный контекст: passkey работает только на https или http://localhost.')
    case 'NotSupportedError':
      return new PasskeyError('Устройство не поддерживает подходящий тип аутентификатора.')
    case 'AbortError':
      return new PasskeyError('Операция прервана. Попробуйте снова.')
    default:
      return null
  }
}
// END_BLOCK_PASSKEY_WRAPPER
