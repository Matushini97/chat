// START_MODULE_CONTRACT
//   ID: M-BACKEND-CHATS-SERVICE
//   PURPOSE: Бизнес-логика чатов: список, карточка чата, участники, проверка членства
//   SCOPE: Чтение чатов и участников, создание чата, добавление участника
//   DEPENDS: M-BACKEND-PRISMA-SERVICE, M-BACKEND-CHAT-MAPPER
//   ROLE: LIB
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   ChatsService — Сервис чатов и участников

// CHATS_SERVICE — Операции чатов, участников и прочтения
// END_MODULE_MAP

import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { toChatDetailDto, toChatSummaryDto } from './chat.mapper'
import type { ChatDetailDto, ChatSummaryDto } from './dto/chat.dto'
import type { CreateChatDto } from './dto/chat.dto'

// START_BLOCK_CHATS_SERVICE
@Injectable()
export class ChatsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Список чатов. При передаче userId отдаются только чаты, где пользователь — участник,
   * и в каждом считается количество непрочитанных (по lastReadAt участника).
   */
  async findAllForUser(userId?: string): Promise<ChatSummaryDto[]> {
    const chats = await this.prisma.chat.findMany({
      where: userId ? { members: { some: { userId } } } : undefined,
      orderBy: { createdAt: 'asc' },
      include: {
        members: { include: { user: { select: { id: true, username: true } } } },
        messages: { orderBy: { createdAt: 'desc' }, take: 1, include: { user: { select: { id: true, username: true } } } },
      },
    })

    const memberships = userId
      ? await this.prisma.chatMember.findMany({ where: { userId, chatId: { in: chats.map((chat) => chat.id) } } })
      : []
    const membershipByChat = new Map(memberships.map((member) => [member.chatId, member]))

    return Promise.all(
      chats.map(async (chat) => {
        const membership = membershipByChat.get(chat.id)
        const unreadCount = membership
          ? await this.prisma.message.count({
              where: {
                chatId: chat.id,
                createdAt: { gt: membership.lastReadAt },
                userId: { not: userId },
              },
            })
          : 0
        return toChatSummaryDto(chat, chat.messages[0] ?? null, unreadCount)
      }),
    )
  }

  async findOne(chatId: string, userId?: string): Promise<ChatDetailDto> {
    const chat = await this.prisma.chat.findUnique({
      where: { id: chatId },
      include: {
        members: { include: { user: { select: { id: true, username: true } } }, orderBy: { joinedAt: 'asc' } },
        messages: { orderBy: { createdAt: 'desc' }, take: 1, include: { user: { select: { id: true, username: true } } } },
      },
    })
    if (!chat) {
      throw new NotFoundException(`Чат ${chatId} не найден`)
    }

    const membership = userId
      ? await this.prisma.chatMember.findUnique({ where: { userId_chatId: { userId, chatId } } })
      : null
    const unreadCount = membership
      ? await this.prisma.message.count({
          where: { chatId, createdAt: { gt: membership.lastReadAt }, userId: { not: userId } },
        })
      : 0

    return toChatDetailDto(chat, chat.messages[0] ?? null, unreadCount)
  }

  /** Участие в чате — основа авторизации: без него нет доступа к истории и отправке. */
  async isMember(chatId: string, userId: string): Promise<boolean> {
    const count = await this.prisma.chatMember.count({ where: { chatId, userId } })
    return count > 0
  }

  async assertMember(chatId: string, userId: string): Promise<void> {
    const member = await this.isMember(chatId, userId)
    if (!member) {
      throw new ForbiddenException('Пользователь не является участником чата')
    }
  }

  async exists(chatId: string): Promise<boolean> {
    const count = await this.prisma.chat.count({ where: { id: chatId } })
    return count > 0
  }

  async create(dto: CreateChatDto): Promise<ChatDetailDto> {
    const uniqueMemberIds = [...new Set(dto.memberIds ?? [])]
    if (uniqueMemberIds.length > 0) {
      const found = await this.prisma.user.count({ where: { id: { in: uniqueMemberIds } } })
      if (found !== uniqueMemberIds.length) {
        throw new BadRequestException('Среди участников есть несуществующий пользователь')
      }
    }

    const chat = await this.prisma.chat.create({
      data: {
        name: dto.name.trim(),
        members: { create: uniqueMemberIds.map((userId) => ({ userId })) },
      },
      include: {
        members: { include: { user: { select: { id: true, username: true } } } },
      },
    })

    return toChatDetailDto(chat, null, 0)
  }

  async addMember(chatId: string, userId: string): Promise<ChatDetailDto> {
    const chat = await this.prisma.chat.findUnique({ where: { id: chatId } })
    if (!chat) {
      throw new NotFoundException(`Чат ${chatId} не найден`)
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId } })
    if (!user) {
      throw new NotFoundException(`Пользователь ${userId} не найден`)
    }

    await this.prisma.chatMember.upsert({
      where: { userId_chatId: { userId, chatId } },
      update: {},
      create: { userId, chatId },
    })

    return this.findOne(chatId)
  }

  /**
   * Отметка прочтения: двигает lastReadAt и обнуляет счётчик непрочитанных.
   * Нужна для индикатора непрочитанных и корректного восстановления истории.
   */
  async markRead(chatId: string, userId: string): Promise<{ chatId: string; lastReadAt: Date }> {
    const membership = await this.prisma.chatMember.findUnique({ where: { userId_chatId: { userId, chatId } } })
    if (!membership) {
      throw new ForbiddenException('Пользователь не является участником чата')
    }
    const updated = await this.prisma.chatMember.update({
      where: { userId_chatId: { userId, chatId } },
      data: { lastReadAt: new Date() },
    })
    return { chatId, lastReadAt: updated.lastReadAt }
  }
}
// END_BLOCK_CHATS_SERVICE
