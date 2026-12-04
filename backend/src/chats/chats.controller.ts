// START_MODULE_CONTRACT
//   ID: M-BACKEND-CHATS-CONTROLLER
//   PURPOSE: REST-эндпоинты чатов
//   SCOPE: GET /chats, GET /chats/:id, GET /chats/:id/messages, POST /chats, POST /chats/:id/members, POST /chats/:id/read
//   DEPENDS: M-BACKEND-CHATS-SERVICE, M-BACKEND-MESSAGES-SERVICE, M-BACKEND-AUTH-GUARD
//   ROLE: CONTROLLER
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   ChatsController — REST-контроллер чатов
//   CHATS_CONTROLLER — REST-эндпоинты чатов и истории
// END_MODULE_MAP

import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common'
import { ApiCookieAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger'
import { IsOptional, IsString } from 'class-validator'
import { ChatsService } from './chats.service'
import { MessagesService } from '../messages/messages.service'
import { AddChatMemberDto, ChatDetailDto, ChatSummaryDto, CreateChatDto } from './dto/chat.dto'
import { MessageDto } from '../messages/dto/message.dto'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import type { AuthenticatedUser } from '../auth/jwt-auth.guard'
import { CurrentUser } from '../auth/current-user.decorator'

class MessagesQueryDto {
  @IsOptional()
  @IsString()
  before?: string

  @IsOptional()
  @IsString()
  limit?: string
}

// START_BLOCK_CHATS_CONTROLLER
@ApiTags('chats')
@ApiCookieAuth()
@UseGuards(JwtAuthGuard)
@Controller('chats')
export class ChatsController {
  constructor(
    private readonly chatsService: ChatsService,
    private readonly messagesService: MessagesService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Список чатов текущего пользователя с непрочитанными' })
  findAll(@CurrentUser() user: AuthenticatedUser): Promise<ChatSummaryDto[]> {
    // userId не принимается из query — только из проверенной сессии
    return this.chatsService.findAllForUser(user.id)
  }

  @Get(':id')
  @ApiOperation({ summary: 'Информация о чате с участниками' })
  findOne(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ChatDetailDto> {
    return this.chatsService.findOne(id, user.id)
  }

  @Get(':id/messages')
  @ApiOperation({ summary: 'История сообщений чата (курсорная пагинация)' })
  @ApiQuery({ name: 'before', required: false, description: 'ISO-дата: вернуть сообщения старше неё' })
  @ApiQuery({ name: 'limit', required: false, description: 'Размер страницы (1..100)' })
  async findMessages(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: MessagesQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ items: MessageDto[]; hasMore: boolean }> {
    // Читать историю может только участник чата
    await this.chatsService.assertMember(id, user.id)
    return this.messagesService.findHistory(id, { before: query.before, limit: query.limit })
  }

  @Post()
  @ApiOperation({ summary: 'Создать чат (создатель автоматически становится участником)' })
  async create(@Body() dto: CreateChatDto, @CurrentUser() user: AuthenticatedUser): Promise<ChatDetailDto> {
    const memberIds = [...new Set([...(dto.memberIds ?? []), user.id])]
    return this.chatsService.create({ name: dto.name, memberIds })
  }

  @Post(':id/members')
  @ApiOperation({ summary: 'Добавить участника в чат (доступно участникам чата)' })
  async addMember(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AddChatMemberDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ChatDetailDto> {
    await this.chatsService.assertMember(id, user.id)
    return this.chatsService.addMember(id, dto.userId)
  }

  @Post(':id/read')
  @ApiOperation({ summary: 'Отметить чат прочитанным' })
  markRead(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ chatId: string; lastReadAt: Date }> {
    return this.chatsService.markRead(id, user.id)
  }
}
// END_BLOCK_CHATS_CONTROLLER
