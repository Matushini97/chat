// START_MODULE_CONTRACT
//   ID: M-BACKEND-MAIN
//   PURPOSE: Точка входа NestJS-приложения: bootstrap HTTP + WebSocket на одном порту
//   SCOPE: Создание приложения, глобальные pipes/filters/CORS, Swagger, graceful shutdown
//   DEPENDS: M-BACKEND-APP-MODULE
//   ROLE: RUNTIME
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   bootstrap — Запустить HTTP-сервер NestJS с REST, WebSocket и Swagger
// END_MODULE_MAP

import { NestFactory } from '@nestjs/core'
import { Logger, ValidationPipe } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import { AppModule } from './app.module'
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter'

// START_BLOCK_BOOTSTRAP
/**
 * Поднимает приложение. REST и Socket.IO живут на одном порту:
 * NestFactory.create получает HTTP-сервер, к которому адаптер WebSocket
 * подключает Socket.IO, поэтому клиенту не нужен отдельный адрес.
 */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { cors: false })
  const config = app.get(ConfigService)
  const logger = new Logger('Bootstrap')

  const port = config.get<number>('PORT', 3000)
  const origins = config
    .get<string>('CORS_ORIGIN', 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)

  app.setGlobalPrefix('api')
  app.enableCors({ origin: origins, credentials: true })
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  )
  app.useGlobalFilters(new PrismaExceptionFilter())

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Chat API')
    .setDescription('REST API приложения «Чат». WebSocket-события описаны в README.')
    .setVersion('1.0')
    .addTag('health', 'Проверка доступности')
    .addTag('users', 'Пользователи')
    .addTag('chats', 'Чаты и участники')
    .addTag('messages', 'Сообщения')
    .build()
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, swaggerConfig))

  app.enableShutdownHooks()

  await app.listen(port)
  logger.log(`HTTP:      http://localhost:${port}/api`)
  logger.log(`Swagger:   http://localhost:${port}/api/docs`)
  logger.log(`WebSocket: ws://localhost:${port}/socket.io`)
}

void bootstrap()
// END_BLOCK_BOOTSTRAP
