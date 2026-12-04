// START_MODULE_CONTRACT
//   ID: M-BACKEND-AUTH-GUARD
//   PURPOSE: Охрана REST-эндпоинтов и WebSocket-подключений по сессионному токену
//   SCOPE: JwtAuthGuard для HTTP, извлечение пользователя из cookie в handshake сокета
//   DEPENDS: M-BACKEND-SESSION-SERVICE, M-BACKEND-PRISMA-SERVICE
//   ROLE: LIB
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   AuthenticatedUser — Пользователь, положенный в request после проверки
//   JwtAuthGuard — Guard, требующий валидную сессию
//   AUTH_GUARD — Проверка сессии и загрузка пользователя
// END_MODULE_MAP

import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common'
import type { Request } from 'express'
import { PrismaService } from '../prisma/prisma.service'
import { SessionService } from './session.service'

export interface AuthenticatedUser {
  id: string
  username: string
}

declare module 'express' {
  interface Request {
    user?: AuthenticatedUser
  }
}

// START_BLOCK_AUTH_GUARD
/**
 * Проверка двухступенчатая: сначала подпись и срок токена, затем существование
 * пользователя в БД. Вторая ступень нужна, чтобы удалённый пользователь
 * не сохранял доступ по ещё не истёкшему токену.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly sessions: SessionService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>()
    const token = this.sessions.extractToken(request)
    const payload = await this.sessions.verify(token)
    if (!payload) {
      throw new UnauthorizedException('Требуется вход: сессия отсутствует или истекла')
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, username: true },
    })
    if (!user) {
      throw new UnauthorizedException('Пользователь сессии не найден')
    }

    request.user = user
    return true
  }
}
// END_BLOCK_AUTH_GUARD
