// START_MODULE_CONTRACT
//   ID: M-BACKEND-AUTH-MODULE
//   PURPOSE: Модуль аутентификации: сессии, WebAuthn, recovery-коды
//   SCOPE: Регистрация провайдеров и контроллеров, экспорт guard и сервиса сессий
//   DEPENDS: M-BACKEND-AUTH-CONTROLLER, M-BACKEND-WEBAUTHN-SERVICE, M-BACKEND-SESSION-SERVICE, M-BACKEND-AUTH-GUARD, M-BACKEND-RECOVERY-CODES
//   ROLE: RUNTIME
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   AuthModule — Модуль аутентификации
// END_MODULE_MAP

import { Global, Module } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { JwtModule } from '@nestjs/jwt'
import { AuthController, AuthSessionController } from './auth.controller'
import { WebAuthnService } from './webauthn.service'
import { SessionService } from './session.service'
import { JwtAuthGuard } from './jwt-auth.guard'
import { RecoveryCodeService } from './recovery-codes'
import type { EnvConfig } from '../common/config/env.validation'

@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvConfig, true>) => ({
        secret: config.get('JWT_SECRET', { infer: true }),
      }),
    }),
  ],
  controllers: [AuthController, AuthSessionController],
  providers: [WebAuthnService, SessionService, JwtAuthGuard, RecoveryCodeService],
  exports: [SessionService, JwtAuthGuard, JwtModule],
})
export class AuthModule {}
