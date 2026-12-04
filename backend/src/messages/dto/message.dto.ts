// START_MODULE_CONTRACT
//   ID: M-BACKEND-DTO-MESSAGE
//   PURPOSE: Контракты сообщений: ответ, отправка через REST и через WebSocket
//   SCOPE: MessageDto, SendMessageDto, WsSendMessagePayload
//   DEPENDS: none
//   ROLE: MODEL
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   MessageAuthorDto — Автор сообщения
//   MessageDto — Полное представление сообщения
//   SendMessageDto — Тело POST /api/chats/:id/messages
//   WsSendMessagePayload — Payload WS-события message:send
//   MessageAck — Ответ на WS-событие message:send
//   MESSAGE_MAX_LENGTH — Максимальная длина текста сообщения
//   SEND_MESSAGE_DTO — Валидируемая форма отправки сообщения
//   WS_SEND_MESSAGE — Payload и ack WebSocket-события message:send
// END_MODULE_MAP

import { ApiProperty } from '@nestjs/swagger'
import { IsOptional, IsString, IsUUID, MaxLength, Matches, MinLength } from 'class-validator'

export const MESSAGE_MAX_LENGTH = 2000

export class MessageAuthorDto {
  @ApiProperty({ example: '6f1b1d4e-1f5b-4a2f-9f7e-3f2a1b0c9d8e' })
  id!: string

  @ApiProperty({ example: 'alice' })
  username!: string
}

export class MessageDto {
  @ApiProperty()
  id!: string

  @ApiProperty()
  chatId!: string

  @ApiProperty({ example: 'Привет!' })
  content!: string

  @ApiProperty()
  createdAt!: Date

  @ApiProperty({ required: false, nullable: true, description: 'Идемпотентный ключ клиента' })
  clientId?: string | null

  @ApiProperty({ type: MessageAuthorDto })
  user!: MessageAuthorDto
}

// START_BLOCK_SEND_MESSAGE_DTO
/**
 * Автор сообщения больше не приходит от клиента: он берётся из сессии
 * (REST) или из handshake сокета (WebSocket). Иначе любой мог бы писать
 * от чужого имени, подставив чужой userId.
 */
export class SendMessageDto {
  @ApiProperty({ example: 'Привет!', minLength: 1, maxLength: MESSAGE_MAX_LENGTH })
  @IsString({ message: 'content должен быть строкой' })
  @MinLength(1, { message: 'Сообщение не может быть пустым' })
  @MaxLength(MESSAGE_MAX_LENGTH, { message: `Сообщение длиннее ${MESSAGE_MAX_LENGTH} символов` })
  @Matches(/\S/, { message: 'Сообщение не может состоять из пробелов' })
  content!: string

  @ApiProperty({
    required: false,
    description: 'Клиентский ключ идемпотентности: повторная отправка с тем же clientId не создаст дубликат',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  clientId?: string
}

/** Внутренний тип: DTO плюс автор, которого проставил контроллер. */
export interface CreateMessageInput {
  userId: string
  content: string
  clientId?: string
}
// END_BLOCK_SEND_MESSAGE_DTO

// START_BLOCK_WS_SEND_MESSAGE
export class WsSendMessagePayload extends SendMessageDto {
  @ApiProperty({ description: 'id чата (комната Socket.IO)' })
  @IsUUID('4', { message: 'chatId должен быть UUID' })
  chatId!: string
}

export type MessageAck =
  | { ok: true; message: MessageDto; duplicate: boolean }
  | { ok: false; error: string; code: 'VALIDATION' | 'FORBIDDEN' | 'NOT_FOUND' | 'INTERNAL' }
// END_BLOCK_WS_SEND_MESSAGE
