// START_MODULE_CONTRACT
//   ID: M-BACKEND-DTO-AUTH
//   PURPOSE: Контракты REST-эндпоинтов аутентификации
//   SCOPE: DTO регистрации, входа, восстановления и ответы с flowId
//   DEPENDS: none
//   ROLE: MODEL
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   StartRegistrationDto — Имя для регистрации нового аккаунта
//   RegisterVerifyDto — Ответ аутентификатора + flowId
//   StartAuthenticationDto — Опциональное имя для не-дискаверируемого входа
//   LoginVerifyDto — Ответ аутентификатора + flowId
//   RecoveryLoginDto — Вход по коду восстановления
//   FlowOptionsDto — Опции WebAuthn и flowId для клиента
//   AuthUserDto — Авторизованный пользователь
//   AuthResultDto — Пользователь + одноразовые коды восстановления
//   MeDto — Текущая сессия
//   VERIFY_DTOS — Тела верификации WebAuthn и recovery
// END_MODULE_MAP

import { ApiProperty } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import { IsObject, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator'

export class StartRegistrationDto {
  @ApiProperty({ example: 'alice', minLength: 2, maxLength: 32 })
  @IsString({ message: 'username должен быть строкой' })
  @MinLength(2, { message: 'username короче 2 символов' })
  @MaxLength(32, { message: 'username длиннее 32 символов' })
  @Matches(/^[a-zA-Zа-яА-Я0-9_.-]+$/, { message: 'username может содержать только буквы, цифры, _, . и -' })
  username!: string
}

// START_BLOCK_VERIFY_DTOS
/**
 * Ответ аутентификатора — структура из WebAuthn-спецификации, поэтому
 * валидируем «объект с полями» и отдаём проверку подписи библиотеке.
 * Жёсткая схема здесь была бы дублированием её типов.
 */
/**
 * Имя в verify не передаётся: сервер сохранил его в challenge-записи при выдаче
 * опций. Так клиент не может подменить имя между шагами регистрации.
 */
export class RegisterVerifyDto {
  @ApiProperty({ description: 'flowId из ответа /auth/register/options' })
  @IsString()
  @MaxLength(64)
  flowId!: string

  @ApiProperty({ description: 'PublicKeyCredential из startRegistration()', type: Object })
  @IsObject({ message: 'response должен быть объектом PublicKeyCredential' })
  @Type(() => Object)
  response!: Record<string, unknown>
}

export class StartAuthenticationDto {
  @ApiProperty({ required: false, description: 'Имя пользователя: необязательно при входе по discoverable passkey' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  username?: string
}

export class AddCredentialVerifyDto {
  @ApiProperty({ description: 'flowId из ответа /auth/add-credential/options' })
  @IsString()
  @MaxLength(64)
  flowId!: string

  @ApiProperty({ description: 'PublicKeyCredential из startRegistration()', type: Object })
  @IsObject({ message: 'response должен быть объектом PublicKeyCredential' })
  @Type(() => Object)
  response!: Record<string, unknown>
}

export class LoginVerifyDto {
  @ApiProperty({ description: 'flowId из ответа /auth/login/options' })
  @IsString()
  @MaxLength(64)
  flowId!: string

  @ApiProperty({ description: 'PublicKeyCredential из startAuthentication()', type: Object })
  @IsObject({ message: 'response должен быть объектом PublicKeyCredential' })
  @Type(() => Object)
  response!: Record<string, unknown>
}

export class RecoveryLoginDto {
  @ApiProperty({ example: 'ABCD-EFGH-JKLM', description: 'Одноразовый код восстановления' })
  @IsString()
  @MinLength(10)
  @MaxLength(32)
  code!: string
}
// END_BLOCK_VERIFY_DTOS

export class AuthUserDto {
  @ApiProperty()
  id!: string

  @ApiProperty({ example: 'alice' })
  username!: string
}

export class FlowOptionsDto {
  @ApiProperty({ description: 'Идентификатор потока: вернуть его при верификации' })
  flowId!: string

  @ApiProperty({ description: 'Опции для navigator.credentials', type: Object })
  options!: Record<string, unknown>
}

export class AuthResultDto {
  @ApiProperty({ type: AuthUserDto })
  user!: AuthUserDto

  @ApiProperty({
    type: [String],
    example: ['ABCD-EFGH-JKLM'],
    description: 'Код восстановления. Показывается один раз — сохраните его',
  })
  recoveryCodes!: string[]
}

export class MeDto extends AuthUserDto {
  @ApiProperty({ description: 'Есть ли у пользователя привязанный passkey' })
  hasPasskeys!: boolean
}
