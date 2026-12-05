// START_MODULE_CONTRACT
//   ID: M-BACKEND-MAIN
//   PURPOSE: Точка входа NestJS-приложения: bootstrap HTTP + WebSocket на одном порту
//   SCOPE: Приложение, cookie-parser, глобальные pipes/filters/CORS, Swagger, graceful shutdown
//   DEPENDS: M-BACKEND-APP-MODULE
//   ROLE: RUNTIME
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   bootstrap — Запустить HTTP-сервер NestJS с REST, WebSocket и Swagger
//   BOOTSTRAP — Инициализация приложения и middleware
// END_MODULE_MAP

import { NestFactory } from '@nestjs/core'
import { Logger, ValidationPipe } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import cookieParser from 'cookie-parser'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { AppModule } from './app.module'
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter'

// START_BLOCK_BOOTSTRAP
/**
 * REST и Socket.IO живут на одном порту: NestFactory.create получает HTTP-сервер,
 * к которому адаптер WebSocket подключает Socket.IO, поэтому клиенту не нужен
 * отдельный адрес. Сессия хранится в httpOnly cookie, которую Socket.IO читает
 * из заголовка handshake — тот же источник личности, что и у REST.
 */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { cors: false })
  const config = app.get(ConfigService)
  const logger = new Logger('Bootstrap')

  const port = config.get<number>('PORT', 3000)
  const origins = config
    .get<string>('CORS_ORIGIN', 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)

  app.setGlobalPrefix('api')
  // credentials: true обязателен, иначе браузер не отправит cookie сессии
  app.enableCors({ origin: origins, credentials: true })
  // cookieParser регистрируется ДО статики: serve-static обязан видеть,
  // что запрос уже обработан API, и не отдавать вместо него index.html
  app.use(cookieParser())
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  )
  app.useGlobalFilters(new PrismaExceptionFilter())

  // В деплое фронтенд отдаётся этим же сервером — сообщаем об этом в логах
  const staticUiEnabled = config.get<string>('SERVE_STATIC_UI', 'auto')
  logger.log(`UI: ${staticUiEnabled === 'off' ? 'отключено' : 'статика из frontend/dist (если есть)'}`)

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Chat API')
    .setDescription(
      'REST API приложения «Чат». Вход — passkey (WebAuthn), сессия хранится в httpOnly cookie. ' +
        'WebSocket-события описаны в README.',
    )
    .setVersion('2.0')
    .addTag('health', 'Проверка доступности')
    .addTag('auth', 'Регистрация и вход по passkey')
    .addTag('users', 'Пользователи')
    .addTag('chats', 'Чаты и участники')
    .addTag('messages', 'Сообщения')
    .addCookieAuth('chat_session')
    .build()
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, swaggerConfig))

  app.enableShutdownHooks()

  await app.listen(port)
  logger.log(`HTTP:      http://localhost:${port}/api`)
  logger.log(`Swagger:   http://localhost:${port}/api/docs`)
  logger.log(`WebSocket: ws://localhost:${port}/socket.io`)
  logger.log(`WebAuthn:  rpID=${config.get('WEBAUTHN_RP_ID')} origin=${config.get('WEBAUTHN_ORIGIN')}`)
}

void bootstrap()
// END_BLOCK_BOOTSTRAP
