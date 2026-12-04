// START_MODULE_CONTRACT
//   ID: M-BACKEND-CURRENT-USER
//   PURPOSE: Декоратор для получения авторизованного пользователя в контроллерах
//   SCOPE: Достаёт request.user, заполненный JwtAuthGuard
//   DEPENDS: M-BACKEND-AUTH-GUARD
//   ROLE: LIB
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   CurrentUser — Параметр-декоратор с авторизованным пользователем
// END_MODULE_MAP

import { createParamDecorator, ExecutionContext, UnauthorizedException } from '@nestjs/common'
import type { Request } from 'express'
import type { AuthenticatedUser } from './jwt-auth.guard'

export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext): AuthenticatedUser => {
  const request = context.switchToHttp().getRequest<Request>()
  if (!request.user) {
    // Страховка: сюда не должны попадать без JwtAuthGuard
    throw new UnauthorizedException('Пользователь не аутентифицирован')
  }
  return request.user
})
