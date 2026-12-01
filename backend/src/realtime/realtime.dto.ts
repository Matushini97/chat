// START_MODULE_CONTRACT
//   ID: M-BACKEND-REALTIME-DTO
//   PURPOSE: Валидируемые DTO WebSocket-событий
//   SCOPE: ChatJoinRequestDto (chat:join)
//   DEPENDS: none
//   ROLE: MODEL
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   ChatJoinRequestDto — Payload chat:join с валидацией
// END_MODULE_MAP

import { IsUUID } from 'class-validator'

export class ChatJoinRequestDto {
  @IsUUID('4', { message: 'chatId должен быть UUID' })
  chatId!: string

  @IsUUID('4', { message: 'userId должен быть UUID' })
  userId!: string
}
