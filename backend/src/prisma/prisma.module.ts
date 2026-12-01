// START_MODULE_CONTRACT
//   ID: M-BACKEND-PRISMA-MODULE
//   PURPOSE: Глобальный модуль доступа к БД — PrismaService доступен всем модулям без повторного импорта
//   SCOPE: Регистрация и экспорт PrismaService
//   DEPENDS: M-BACKEND-PRISMA-SERVICE
//   ROLE: RUNTIME
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   PrismaModule — Global-модуль с PrismaService
// END_MODULE_MAP

import { Global, Module } from '@nestjs/common'
import { PrismaService } from './prisma.service'

@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
