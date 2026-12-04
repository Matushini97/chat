// START_MODULE_CONTRACT
//   ID: M-FRONT-USERS-API
//   PURPOSE: REST-вызовы справочника пользователей
//   SCOPE: GET /users (создание пользователя выполняет passkey-регистрация)
//   DEPENDS: M-FRONT-HTTP, M-FRONT-TYPES
//   ROLE: LIB
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   listUsers — Получить список пользователей
// END_MODULE_MAP

import { apiGet } from './http'
import type { User } from './types'

export function listUsers(): Promise<User[]> {
  return apiGet<User[]>('/users')
}
