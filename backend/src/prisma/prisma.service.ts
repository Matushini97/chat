// START_MODULE_CONTRACT
//   ID: M-BACKEND-PRISMA-SERVICE
//   PURPOSE: Единый экземпляр PrismaClient на всё приложение с корректным disconnect
//   SCOPE: Инициализация соединения при старте модуля, закрытие при остановке
//   DEPENDS: none
//   ROLE: MODEL
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   PrismaService — Сервис доступа к БД через Prisma Client

// PRISMA_SERVICE — Жизненный цикл соединения Prisma
// END_MODULE_MAP

import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { PrismaClient } from '@prisma/client'

// START_BLOCK_PRISMA_SERVICE
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name)

  async onModuleInit(): Promise<void> {
    await this.$connect()
    this.logger.log('Подключение к PostgreSQL установлено')
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect()
    this.logger.log('Соединение с PostgreSQL закрыто')
  }
}
// END_BLOCK_PRISMA_SERVICE
