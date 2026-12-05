// START_MODULE_CONTRACT
//   ID: M-BACKEND-APP-MODULE
//   PURPOSE: Корневой модуль: собирает инфраструктуру и доменные модули приложения
//   SCOPE: ConfigModule/PrismaModule/RealtimeBusModule/AuthModule, доменные модули и статика UI
//   DEPENDS: M-BACKEND-PRISMA-MODULE, M-BACKEND-REALTIME-BUS-MODULE, M-BACKEND-AUTH-MODULE, M-BACKEND-HEALTH, M-BACKEND-USERS-MODULE, M-BACKEND-CHATS-MODULE, M-BACKEND-MESSAGES-MODULE, M-BACKEND-REALTIME-MODULE, M-BACKEND-STATIC-UI
//   ROLE: RUNTIME
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   AppModule — Корневой модуль приложения
// END_MODULE_MAP

import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { PrismaModule } from './prisma/prisma.module'
import { HealthModule } from './health/health.module'
import { UsersModule } from './users/users.module'
import { ChatsModule } from './chats/chats.module'
import { MessagesModule } from './messages/messages.module'
import { RealtimeModule } from './realtime/realtime.module'
import { RealtimeBusModule } from './realtime/realtime-bus.module'
import { AuthModule } from './auth/auth.module'
import { validateEnv } from './common/config/env.validation'
import { buildStaticUiModule } from './common/static-ui.module'

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, cache: true, validate: validateEnv }),
    PrismaModule,
    RealtimeBusModule,
    AuthModule,
    HealthModule,
    UsersModule,
    ChatsModule,
    MessagesModule,
    RealtimeModule,
    // Статика подключается только при наличии сборки: локальный dev не затрагивается
    ...buildStaticUiModule(),
  ],
})
export class AppModule {}
