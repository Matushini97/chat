// START_MODULE_CONTRACT
//   ID: M-BACKEND-MESSAGES-CONTROLLER
//   PURPOSE: REST-отправка сообщений в чат (fallback, когда WebSocket недоступен)
//   SCOPE: POST /chats/:chatId/messages
//   DEPENDS: M-BACKEND-MESSAGES-SERVICE, M-BACKEND-REALTIME-BROADCASTER
//   ROLE: CONTROLLER
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   MessagesController — REST-контроллер сообщений

// MESSAGES_CONTROLLER — REST-эндпоинт отправки с рассылкой в комнату
// END_MODULE_MAP

import { Body, Controller, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post } from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import { MessagesService } from './messages.service'
import { SendMessageDto } from './dto/message.dto'
import type { MessageDto } from './dto/message.dto'
import { RealtimeBroadcaster } from '../realtime/realtime.broadcaster'

// START_BLOCK_MESSAGES_CONTROLLER
@ApiTags('messages')
@Controller('chats/:chatId/messages')
export class MessagesController {
  constructor(
    private readonly messagesService: MessagesService,
    private readonly broadcaster: RealtimeBroadcaster,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Отправить сообщение через REST (сообщение уйдёт в WebSocket-комнату)' })
  async create(
    @Param('chatId', new ParseUUIDPipe()) chatId: string,
    @Body() dto: SendMessageDto,
  ): Promise<MessageDto> {
    const { message, duplicate } = await this.messagesService.create(chatId, dto)
    if (!duplicate) {
      this.broadcaster.emitNewMessage(chatId, message)
    }
    return message
  }
}
// END_BLOCK_MESSAGES_CONTROLLER
