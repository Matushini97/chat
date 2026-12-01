// START_MODULE_CONTRACT
//   ID: M-BACKEND-MESSAGES-MODULE
//   PURPOSE: Модуль сообщений
//   SCOPE: Регистрация контроллера и сервиса, экспорт сервиса
//   DEPENDS: M-BACKEND-MESSAGES-CONTROLLER, M-BACKEND-MESSAGES-SERVICE, M-BACKEND-CHATS-MODULE
//   ROLE: RUNTIME
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   MessagesModule — Модуль сообщений
// END_MODULE_MAP

import { forwardRef, Module } from '@nestjs/common'
import { MessagesController } from './messages.controller'
import { MessagesService } from './messages.service'
import { ChatsModule } from '../chats/chats.module'

@Module({
  // forwardRef: ChatsModule также использует MessagesService для истории чата
  imports: [forwardRef(() => ChatsModule)],
  controllers: [MessagesController],
  providers: [MessagesService],
  exports: [MessagesService],
})
export class MessagesModule {}
