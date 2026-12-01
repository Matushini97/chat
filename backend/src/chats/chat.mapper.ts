// START_MODULE_CONTRACT
//   ID: M-BACKEND-CHAT-MAPPER
//   PURPOSE: Маппинг Prisma-структур чата в DTO
//   SCOPE: Только преобразование, без запросов к БД
//   DEPENDS: none
//   ROLE: LIB
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   ChatWithMembers — Тип чата Prisma с участниками
//   toChatSummaryDto — Собрать ChatSummaryDto из чата и последнего сообщения
//   toChatDetailDto — Собрать ChatDetailDto
// END_MODULE_MAP

import type { Chat, ChatMember as PrismaChatMember, Message, User } from '@prisma/client'
import type { ChatDetailDto, ChatSummaryDto } from './dto/chat.dto'

export type ChatWithMembers = Chat & {
  members: (PrismaChatMember & { user: Pick<User, 'id' | 'username'> })[]
}

type LastMessage = Message & { user: Pick<User, 'id' | 'username'> }

export function toChatSummaryDto(
  chat: ChatWithMembers,
  lastMessage: LastMessage | null,
  unreadCount: number,
): ChatSummaryDto {
  return {
    id: chat.id,
    name: chat.name,
    createdAt: chat.createdAt,
    members: chat.members
      .map((member) => ({
        id: member.user.id,
        username: member.user.username,
        joinedAt: member.joinedAt,
      }))
      .sort((a, b) => a.username.localeCompare(b.username)),
    lastMessage: lastMessage
      ? {
          id: lastMessage.id,
          content: lastMessage.content,
          createdAt: lastMessage.createdAt,
          user: { id: lastMessage.user.id, username: lastMessage.user.username },
        }
      : null,
    unreadCount,
  }
}

export function toChatDetailDto(
  chat: ChatWithMembers,
  lastMessage: LastMessage | null,
  unreadCount: number,
): ChatDetailDto {
  return toChatSummaryDto(chat, lastMessage, unreadCount)
}
