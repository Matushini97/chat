// START_MODULE_CONTRACT
//   ID: M-BACKEND-DTO-USER
//   PURPOSE: Контракты пользователя для REST-ответов и создания
//   SCOPE: UserDto (ответ), CreateUserDto (вход)
//   DEPENDS: none
//   ROLE: MODEL
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   UserDto — Публичное представление пользователя
//   CreateUserDto — Тело запроса POST /api/users

// CREATE_USER_DTO — Валидируемая форма создания пользователя
// END_MODULE_MAP

import { ApiProperty } from '@nestjs/swagger'
import { IsString, Matches, MaxLength, MinLength } from 'class-validator'

export class UserDto {
  @ApiProperty({ example: '6f1b1d4e-1f5b-4a2f-9f7e-3f2a1b0c9d8e' })
  id!: string

  @ApiProperty({ example: 'alice' })
  username!: string

  @ApiProperty({ example: '2026-01-01T10:00:00.000Z' })
  createdAt!: Date
}

// START_BLOCK_CREATE_USER_DTO
export class CreateUserDto {
  @ApiProperty({ example: 'alice', minLength: 2, maxLength: 32 })
  @IsString({ message: 'username должен быть строкой' })
  @MinLength(2, { message: 'username короче 2 символов' })
  @MaxLength(32, { message: 'username длиннее 32 символов' })
  @Matches(/^[a-zA-Zа-яА-Я0-9_.-]+$/, {
    message: 'username может содержать только буквы, цифры, _, . и -',
  })
  username!: string
}
// END_BLOCK_CREATE_USER_DTO
