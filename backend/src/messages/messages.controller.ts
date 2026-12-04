// START_MODULE_CONTRACT
//   ID: M-BACKEND-MESSAGES-CONTROLLER
//   PURPOSE: REST-отправка сообщений в чат (fallback, когда WebSocket недоступен)
//   SCOPE: POST /chats/:chatId/messages; автор берётся из сессии
//   DEPENDS: M-BACKEND-MESSAGES-SERVICE, M-BACKEND-REALTIME-BROADCASTER, M-BACKEND-AUTH-GUARD
//   ROLE: CONTROLLER
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   MessagesController — REST-контроллер сообщений
//   MESSAGES_CONTROLLER — REST-эндпоинт отправки с рассылкой в комнату
// END_MODULE_MAP

import { Body, Controller, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common'
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger'
import { MessagesService } from './messages.service'
import { SendMessageDto } from './dto/message.dto'
import type { MessageDto } from './dto/message.dto'
import { RealtimeBroadcaster } from '../realtime/realtime.broadcaster'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import type { AuthenticatedUser } from '../auth/jwt-auth.guard'
import { CurrentUser } from '../auth/current-user.decorator'

// START_BLOCK_MESSAGES_CONTROLLER
@ApiTags('messages')
@ApiCookieAuth()
@UseGuards(JwtAuthGuard)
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
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<MessageDto> {
    // Автор — из проверенной сессии, а не из тела запроса
    const { message, duplicate } = await this.messagesService.create(chatId, {
      userId: user.id,
      content: dto.content,
      clientId: dto.clientId,
    })
    if (!duplicate) {
      this.broadcaster.emitNewMessage(chatId, message)
    }
    return message
  }
}
// END_BLOCK_MESSAGES_CONTROLLER
