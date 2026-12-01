// START_MODULE_CONTRACT
//   ID: M-BACKEND-DTO-CHAT
//   PURPOSE: Контракты чатов для REST API
//   SCOPE: ChatMemberDto, ChatLastMessageDto, ChatSummaryDto, ChatDetailDto, CreateChatDto, AddChatMemberDto
//   DEPENDS: none
//   ROLE: MODEL
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   ChatMemberDto — Участник чата
//   ChatLastMessageDto — Последнее сообщение в списке чатов
//   ChatSummaryDto — Элемент списка чатов
//   ChatDetailDto — Карточка чата с участниками
//   CreateChatDto — Тело POST /api/chats
//   AddChatMemberDto — Тело POST /api/chats/:id/members

// CREATE_CHAT_DTO — Формы создания чата и добавления участника
// END_MODULE_MAP

import { ApiProperty } from '@nestjs/swagger'
import { ArrayUnique, IsArray, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator'
import { MessageAuthorDto } from '../../messages/dto/message.dto'

export class ChatMemberDto {
  @ApiProperty()
  id!: string

  @ApiProperty()
  username!: string

  @ApiProperty({ example: '2026-01-01T10:00:00.000Z' })
  joinedAt!: Date
}

export class ChatLastMessageDto {
  @ApiProperty()
  id!: string

  @ApiProperty()
  content!: string

  @ApiProperty()
  createdAt!: Date

  @ApiProperty({ type: MessageAuthorDto })
  user!: MessageAuthorDto
}

export class ChatSummaryDto {
  @ApiProperty()
  id!: string

  @ApiProperty({ example: 'Общий чат' })
  name!: string

  @ApiProperty()
  createdAt!: Date

  @ApiProperty({ type: [ChatMemberDto] })
  members!: ChatMemberDto[]

  @ApiProperty({ type: ChatLastMessageDto, nullable: true })
  lastMessage!: ChatLastMessageDto | null

  @ApiProperty({ example: 3, description: 'Сообщений после lastReadAt пользователя' })
  unreadCount!: number
}

export class ChatDetailDto extends ChatSummaryDto {}

// START_BLOCK_CREATE_CHAT_DTO
export class CreateChatDto {
  @ApiProperty({ example: 'Новый чат', minLength: 1, maxLength: 80 })
  @IsString({ message: 'name должен быть строкой' })
  @MinLength(1, { message: 'Название чата не может быть пустым' })
  @MaxLength(80, { message: 'Название чата длиннее 80 символов' })
  name!: string

  @ApiProperty({ required: false, type: [String], description: 'id участников' })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsUUID('4', { each: true, message: 'memberIds должен содержать UUID' })
  memberIds?: string[]
}

export class AddChatMemberDto {
  @ApiProperty({ description: 'id добавляемого пользователя' })
  @IsUUID('4', { message: 'userId должен быть UUID' })
  userId!: string
}
// END_BLOCK_CREATE_CHAT_DTO
