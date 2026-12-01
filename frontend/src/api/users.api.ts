// START_MODULE_CONTRACT
//   ID: M-FRONT-USERS-API
//   PURPOSE: REST-вызовы пользователей
//   SCOPE: GET /users, POST /users
//   DEPENDS: M-FRONT-HTTP, M-FRONT-TYPES
//   ROLE: LIB
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   listUsers — Получить список пользователей
//   createUser — Создать пользователя
// END_MODULE_MAP

import { apiGet, apiPost } from './http'
import type { User } from './types'

export function listUsers(): Promise<User[]> {
  return apiGet<User[]>('/users')
}

export function createUser(username: string): Promise<User> {
  return apiPost<User>('/users', { username })
}
