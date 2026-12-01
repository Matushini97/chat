// START_MODULE_CONTRACT
//   ID: M-BACKEND-HEALTH
//   PURPOSE: Технический endpoint /api/health для проверки живости API и БД
//   SCOPE: Возвращает статус приложения и результат SELECT 1 в PostgreSQL
//   DEPENDS: M-BACKEND-PRISMA-SERVICE
//   ROLE: CONTROLLER
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   HealthController — GET /api/health
//   HealthModule — Модуль health-проверки
// HEALTH — Health-контроллер и модуль
// END_MODULE_MAP

import { Controller, Get, Module, ServiceUnavailableException } from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import { PrismaService } from '../prisma/prisma.service'

// START_BLOCK_HEALTH
@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Проверить доступность API и базы данных' })
  async check(): Promise<{ status: 'ok'; database: 'up'; timestamp: string }> {
    try {
      await this.prisma.$queryRaw`SELECT 1`
    } catch {
      throw new ServiceUnavailableException('PostgreSQL недоступен')
    }
    return { status: 'ok', database: 'up', timestamp: new Date().toISOString() }
  }
}
// END_BLOCK_HEALTH

@Module({ controllers: [HealthController] })
export class HealthModule {}
