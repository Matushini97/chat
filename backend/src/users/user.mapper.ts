// START_MODULE_CONTRACT
//   ID: M-BACKEND-USER-MAPPER
//   PURPOSE: Приводит запись Prisma User к публичному DTO
//   SCOPE: Только маппинг, без обращения к БД
//   DEPENDS: none
//   ROLE: LIB
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   toUserDto — Преобразовать Prisma User в UserDto
// END_MODULE_MAP

import type { User } from '@prisma/client'
import type { UserDto } from './dto/user.dto'

export function toUserDto(user: User): UserDto {
  return {
    id: user.id,
    username: user.username,
    createdAt: user.createdAt,
  }
}
