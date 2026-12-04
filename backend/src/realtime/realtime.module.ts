// START_MODULE_CONTRACT
//   ID: M-BACKEND-REALTIME-MODULE
//   PURPOSE: Модуль реального времени: WebSocket-шлюз
//   SCOPE: Регистрация ChatGateway; рассылка живёт в global RealtimeBusModule
//   DEPENDS: M-BACKEND-REALTIME-GATEWAY, M-BACKEND-MESSAGES-MODULE, M-BACKEND-CHATS-MODULE, M-BACKEND-AUTH-MODULE
//   ROLE: RUNTIME
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   RealtimeModule — Модуль WebSocket
// END_MODULE_MAP

import { Module } from '@nestjs/common'
import { ChatGateway } from './chat.gateway'
import { MessagesModule } from '../messages/messages.module'
import { ChatsModule } from '../chats/chats.module'
import { AuthModule } from '../auth/auth.module'

@Module({
  imports: [MessagesModule, ChatsModule, AuthModule],
  providers: [ChatGateway],
})
export class RealtimeModule {}
