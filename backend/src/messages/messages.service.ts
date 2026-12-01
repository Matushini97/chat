// START_MODULE_CONTRACT
//   ID: M-BACKEND-MESSAGES-SERVICE
//   PURPOSE: Бизнес-логика сообщений: история с пагинацией, создание с идемпотентностью
//   SCOPE: Чтение истории чата, сохранение сообщения, проверка членства перед записью
//   DEPENDS: M-BACKEND-PRISMA-SERVICE, M-BACKEND-CHATS-SERVICE, M-BACKEND-MESSAGE-MAPPER
//   ROLE: LIB
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   MessagesService — Сервис сообщений
//   MessagePage — Страница истории сообщений

// MESSAGES_SERVICE — Операции истории и создания сообщений
// END_MODULE_MAP

import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { ChatsService } from '../chats/chats.service'
import { toMessageDto } from './message.mapper'
import type { MessageWithAuthor } from './message.mapper'
import type { MessageDto, SendMessageDto } from './dto/message.dto'
import { DEFAULT_MESSAGE_PAGE_SIZE, MAX_MESSAGE_PAGE_SIZE } from '../common/constants'

export interface MessagePage {
  items: MessageDto[]
  hasMore: boolean
}

const AUTHOR_SELECT = { user: { select: { id: true, username: true } } } satisfies Prisma.MessageInclude

// START_BLOCK_MESSAGES_SERVICE
@Injectable()
export class MessagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chatsService: ChatsService,
  ) {}

  /**
   * История отдаётся «окном» от новых к старым, но клиенту возвращается
   * в хронологическом порядке. Курсор — createdAt последнего загруженного
   * сообщения, поэтому пагинация не «съезжает» при появлении новых сообщений.
   */
  async findHistory(chatId: string, options: { before?: string; limit?: string } = {}): Promise<MessagePage> {
    const limit = this.parseLimit(options.limit)
    const before = this.parseBefore(options.before)

    const where: Prisma.MessageWhereInput = {
      chatId,
      ...(before ? { createdAt: { lt: before } } : {}),
    }

    const rows = await this.prisma.message.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
      include: AUTHOR_SELECT,
    })

    const hasMore = rows.length > limit
    const page = hasMore ? rows.slice(0, limit) : rows

    return {
      items: page.reverse().map(toMessageDto),
      hasMore,
    }
  }

  /**
   * Порядок операций важен: сначала проверяем участие и валидируем данные,
   * затем сохраняем в БД и только после успешной записи отдаём сообщение
   * на рассылку. Так клиенты не получат сообщение, которого нет в истории.
   */
  async create(chatId: string, dto: SendMessageDto): Promise<{ message: MessageDto; duplicate: boolean }> {
    const content = dto.content.trim()
    if (!content) {
      throw new BadRequestException('Сообщение не может быть пустым')
    }

    const chatExists = await this.chatsService.exists(chatId)
    if (!chatExists) {
      throw new NotFoundException(`Чат ${chatId} не найден`)
    }

    const isMember = await this.chatsService.isMember(chatId, dto.userId)
    if (!isMember) {
      throw new ForbiddenException('Пользователь не является участником чата')
    }

    // Идемпотентность: повторный запрос с тем же clientId возвращает уже сохранённое сообщение.
    if (dto.clientId) {
      const existing = await this.prisma.message.findUnique({
        where: { chatId_clientId: { chatId, clientId: dto.clientId } },
        include: AUTHOR_SELECT,
      })
      if (existing) {
        return { message: toMessageDto(existing), duplicate: true }
      }
    }

    try {
      const created = await this.prisma.message.create({
        data: { chatId, userId: dto.userId, content, clientId: dto.clientId ?? null },
        include: AUTHOR_SELECT,
      })
      return { message: toMessageDto(created), duplicate: false }
    } catch (error) {
      // Гонка двух одновременных ретраев с одинаковым clientId: второй падает на unique-индексе.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002' && dto.clientId) {
        const existing = await this.prisma.message.findUnique({
          where: { chatId_clientId: { chatId, clientId: dto.clientId } },
          include: AUTHOR_SELECT,
        })
        if (existing) {
          return { message: toMessageDto(existing), duplicate: true }
        }
      }
      throw error
    }
  }

  async countInChat(chatId: string): Promise<number> {
    return this.prisma.message.count({ where: { chatId } })
  }

  private parseLimit(raw?: string): number {
    if (raw === undefined || raw === '') {
      return DEFAULT_MESSAGE_PAGE_SIZE
    }
    const parsed = Number(raw)
    if (!Number.isInteger(parsed) || parsed <= 0) {
      throw new BadRequestException('limit должен быть положительным целым числом')
    }
    return Math.min(parsed, MAX_MESSAGE_PAGE_SIZE)
  }

  private parseBefore(raw?: string): Date | undefined {
    if (raw === undefined || raw === '') {
      return undefined
    }
    const date = new Date(raw)
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException('before должен быть корректной датой в формате ISO 8601')
    }
    return date
  }
}
// END_BLOCK_MESSAGES_SERVICE

export type { MessageWithAuthor }
