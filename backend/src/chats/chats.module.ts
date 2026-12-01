// START_MODULE_CONTRACT
//   ID: M-BACKEND-CHATS-MODULE
//   PURPOSE: Модуль чатов
//   SCOPE: Регистрация контроллера и сервиса, экспорт сервиса для сообщений и WebSocket
//   DEPENDS: M-BACKEND-CHATS-CONTROLLER, M-BACKEND-CHATS-SERVICE, M-BACKEND-MESSAGES-MODULE
//   ROLE: RUNTIME
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   ChatsModule — Модуль чатов
// END_MODULE_MAP

import { forwardRef, Module } from '@nestjs/common'
import { ChatsController } from './chats.controller'
import { ChatsService } from './chats.service'
import { MessagesModule } from '../messages/messages.module'

@Module({
  imports: [forwardRef(() => MessagesModule)],
  controllers: [ChatsController],
  providers: [ChatsService],
  exports: [ChatsService],
})
export class ChatsModule {}
