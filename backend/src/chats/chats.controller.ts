// START_MODULE_CONTRACT
//   ID: M-BACKEND-CHATS-CONTROLLER
//   PURPOSE: REST-эндпоинты чатов
//   SCOPE: GET /chats, GET /chats/:id, GET /chats/:id/messages, POST /chats, POST /chats/:id/members, POST /chats/:id/read
//   DEPENDS: M-BACKEND-CHATS-SERVICE, M-BACKEND-MESSAGES-SERVICE
//   ROLE: CONTROLLER
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   ChatsController — REST-контроллер чатов

// CHATS_CONTROLLER — REST-эндпоинты чатов и истории
// END_MODULE_MAP

import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common'
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger'
import { IsOptional, IsUUID } from 'class-validator'
import { ChatsService } from './chats.service'
import { MessagesService } from '../messages/messages.service'
import { AddChatMemberDto, ChatDetailDto, ChatSummaryDto, CreateChatDto } from './dto/chat.dto'
import { MessageDto } from '../messages/dto/message.dto'

// START_BLOCK_CHATS_CONTROLLER
class UserQueryDto {
  @IsOptional()
  @IsUUID('4', { message: 'userId должен быть UUID' })
  userId?: string
}

@ApiTags('chats')
@Controller('chats')
export class ChatsController {
  constructor(
    private readonly chatsService: ChatsService,
    private readonly messagesService: MessagesService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Список чатов (с userId — только чаты пользователя)' })
  @ApiQuery({ name: 'userId', required: false, description: 'Фильтр по участнику' })
  findAll(@Query() query: UserQueryDto): Promise<ChatSummaryDto[]> {
    return this.chatsService.findAllForUser(query.userId)
  }

  @Get(':id')
  @ApiOperation({ summary: 'Информация о чате с участниками' })
  findOne(@Param('id', new ParseUUIDPipe()) id: string): Promise<ChatDetailDto> {
    return this.chatsService.findOne(id)
  }

  @Get(':id/messages')
  @ApiOperation({ summary: 'История сообщений чата (курсорная пагинация)' })
  @ApiQuery({ name: 'before', required: false, description: 'ISO-дата: вернуть сообщения старше неё' })
  @ApiQuery({ name: 'limit', required: false, description: 'Размер страницы (1..100)' })
  findMessages(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query('before') before?: string,
    @Query('limit') limit?: string,
  ): Promise<{ items: MessageDto[]; hasMore: boolean }> {
    return this.messagesService.findHistory(id, { before, limit })
  }

  @Post()
  @ApiOperation({ summary: 'Создать чат' })
  create(@Body() dto: CreateChatDto): Promise<ChatDetailDto> {
    return this.chatsService.create(dto)
  }

  @Post(':id/members')
  @ApiOperation({ summary: 'Добавить участника в чат' })
  addMember(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: AddChatMemberDto): Promise<ChatDetailDto> {
    return this.chatsService.addMember(id, dto.userId)
  }

  @Post(':id/read')
  @ApiOperation({ summary: 'Отметить чат прочитанным для пользователя' })
  markRead(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AddChatMemberDto,
  ): Promise<{ chatId: string; lastReadAt: Date }> {
    return this.chatsService.markRead(id, dto.userId)
  }
}
// END_BLOCK_CHATS_CONTROLLER
