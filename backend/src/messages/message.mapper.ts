// START_MODULE_CONTRACT
//   ID: M-BACKEND-MESSAGE-MAPPER
//   PURPOSE: Маппинг сообщения Prisma (с автором) в MessageDto
//   SCOPE: Только преобразование структуры
//   DEPENDS: none
//   ROLE: LIB
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   MessageWithAuthor — Тип сообщения Prisma с включённым автором
//   toMessageDto — Преобразовать сообщение в DTO
// END_MODULE_MAP

import type { Message, User } from '@prisma/client'
import type { MessageDto } from './dto/message.dto'

export type MessageWithAuthor = Message & { user: Pick<User, 'id' | 'username'> }

export function toMessageDto(message: MessageWithAuthor): MessageDto {
  return {
    id: message.id,
    chatId: message.chatId,
    content: message.content,
    createdAt: message.createdAt,
    clientId: message.clientId,
    user: {
      id: message.user.id,
      username: message.user.username,
    },
  }
}
