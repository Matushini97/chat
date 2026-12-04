// START_MODULE_CONTRACT
//   ID: M-BACKEND-AUTH-CONTROLLER
//   PURPOSE: REST-эндпоинты passkey-аутентификации
//   SCOPE: Регистрация, вход по passkey и коду восстановления, сессия, выход, второй passkey
//   DEPENDS: M-BACKEND-WEBAUTHN-SERVICE, M-BACKEND-AUTH-GUARD, M-BACKEND-CURRENT-USER, M-BACKEND-DTO-AUTH
//   ROLE: CONTROLLER
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   AuthController — REST-контроллер аутентификации
//   PUBLIC_AUTH_ENDPOINTS — Регистрация и вход (без сессии)
//   PROTECTED_AUTH_ENDPOINTS — Сессия, выход и привязка второго passkey
// END_MODULE_MAP

import { Body, Controller, Get, HttpCode, HttpStatus, Post, Res, UseGuards } from '@nestjs/common'
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger'
import type { Response } from 'express'
import type { AuthenticationResponseJSON, RegistrationResponseJSON } from '@simplewebauthn/server'
import { WebAuthnService } from './webauthn.service'
import { JwtAuthGuard } from './jwt-auth.guard'
import type { AuthenticatedUser } from './jwt-auth.guard'
import { CurrentUser } from './current-user.decorator'
import {
  AddCredentialVerifyDto,
  AuthResultDto,
  FlowOptionsDto,
  LoginVerifyDto,
  MeDto,
  RecoveryLoginDto,
  RegisterVerifyDto,
  StartAuthenticationDto,
  StartRegistrationDto,
} from './dto/auth.dto'

// START_BLOCK_PUBLIC_AUTH_ENDPOINTS
@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly webauthn: WebAuthnService) {}

  @Post('register/options')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Начать регистрацию: опции для создания passkey' })
  startRegistration(@Body() dto: StartRegistrationDto): Promise<FlowOptionsDto> {
    return this.webauthn.registrationOptions(dto.username)
  }

  @Post('register/verify')
  @ApiOperation({ summary: 'Завершить регистрацию: проверить ответ аутентификатора и войти' })
  register(@Body() dto: RegisterVerifyDto, @Res({ passthrough: true }) res: Response): Promise<AuthResultDto> {
    return this.webauthn.verifyRegistration(dto.flowId, dto.response as unknown as RegistrationResponseJSON, res)
  }

  @Post('login/options')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Начать вход: опции для passkey (имя необязательно)' })
  startLogin(@Body() dto: StartAuthenticationDto): Promise<FlowOptionsDto> {
    return this.webauthn.authenticationOptions(dto.username)
  }

  @Post('login/verify')
  @ApiOperation({ summary: 'Завершить вход по passkey' })
  login(@Body() dto: LoginVerifyDto, @Res({ passthrough: true }) res: Response): Promise<{ user: AuthResultDto['user'] }> {
    return this.webauthn.verifyAuthentication(dto.flowId, dto.response as unknown as AuthenticationResponseJSON, res)
  }

  @Post('recovery/verify')
  @ApiOperation({ summary: 'Вход по одноразовому коду восстановления' })
  recovery(@Body() dto: RecoveryLoginDto, @Res({ passthrough: true }) res: Response): Promise<AuthResultDto> {
    return this.webauthn.loginWithRecoveryCode(dto.code, res)
  }
}
// END_BLOCK_PUBLIC_AUTH_ENDPOINTS

// START_BLOCK_PROTECTED_AUTH_ENDPOINTS
@ApiTags('auth')
@ApiCookieAuth()
@UseGuards(JwtAuthGuard)
@Controller('auth')
export class AuthSessionController {
  constructor(private readonly webauthn: WebAuthnService) {}

  @Get('me')
  @ApiOperation({ summary: 'Текущая сессия: кто вошёл и есть ли passkey' })
  me(@CurrentUser() user: AuthenticatedUser): Promise<MeDto> {
    return this.webauthn.me(user.id)
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Выйти: удалить cookie сессии' })
  logout(@Res({ passthrough: true }) res: Response): void {
    this.webauthn.logout(res)
  }

  @Post('add-credential/options')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Опции для привязки второго passkey к текущему аккаунту' })
  addCredentialOptions(@CurrentUser() user: AuthenticatedUser): Promise<FlowOptionsDto> {
    return this.webauthn.addCredentialOptions(user.id, user.username)
  }

  @Post('add-credential/verify')
  @ApiOperation({ summary: 'Завершить привязку второго passkey' })
  addCredential(
    @Body() dto: AddCredentialVerifyDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ credentials: number }> {
    const credentials = this.webauthn.verifyAddCredential(
      dto.flowId,
      dto.response as unknown as RegistrationResponseJSON,
    )
    return credentials.then((count) => ({ credentials: count })).then((result) => {
      void user
      return result
    })
  }
}
// END_BLOCK_PROTECTED_AUTH_ENDPOINTS
