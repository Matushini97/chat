// START_MODULE_CONTRACT
//   ID: M-BACKEND-TEST-MESSAGES
//   PURPOSE: Юнит-тесты MessagesService: пагинация, идемпотентность, права доступа
//   SCOPE: Мок PrismaService и ChatsService, проверка порядка операций
//   DEPENDS: M-BACKEND-MESSAGES-SERVICE
//   ROLE: TEST
//   MAP_MODE: SUMMARY
// END_MODULE_CONTRACT

import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { MessagesService } from './messages.service'
import type { PrismaService } from '../prisma/prisma.service'
import type { ChatsService } from '../chats/chats.service'

interface MessageRecord {
  id: string
  chatId: string
  userId: string
  content: string
  clientId: string | null
  createdAt: Date
  user: { id: string; username: string }
}

function makeMessage(overrides: Partial<MessageRecord> = {}): MessageRecord {
  return {
    id: 'm-1',
    chatId: 'chat-1',
    userId: 'user-1',
    content: 'hello',
    clientId: null,
    createdAt: new Date('2026-01-01T10:00:00.000Z'),
    user: { id: 'user-1', username: 'alice' },
    ...overrides,
  }
}

function createPrismaMock() {
  const store: MessageRecord[] = []
  return {
    store,
    message: {
      findMany: jest.fn(async ({ where, take }: { where: { chatId: string; createdAt?: { lt: Date } }; take: number }) => {
        let rows = store.filter((message) => message.chatId === where.chatId)
        if (where.createdAt?.lt) {
          const boundary = where.createdAt.lt.getTime()
          rows = rows.filter((message) => message.createdAt.getTime() < boundary)
        }
        return rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, take)
      }),
      findUnique: jest.fn(async ({ where }: { where: { chatId_clientId: { chatId: string; clientId: string } } }) => {
        const { chatId, clientId } = where.chatId_clientId
        return store.find((message) => message.chatId === chatId && message.clientId === clientId) ?? null
      }),
      create: jest.fn(async ({ data }: { data: Omit<MessageRecord, 'id' | 'createdAt' | 'user'> }) => {
        if (data.clientId && store.some((m) => m.chatId === data.chatId && m.clientId === data.clientId)) {
          throw new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
            code: 'P2002',
            clientVersion: 'test',
          })
        }
        const record = makeMessage({ ...data, id: `m-${store.length + 1}`, createdAt: new Date() })
        store.push(record)
        return record
      }),
      count: jest.fn(async ({ where }: { where: { chatId: string } }) =>
        store.filter((message) => message.chatId === where.chatId).length,
      ),
    },
  }
}

function createChatsMock(options: { exists?: boolean; isMember?: boolean } = {}) {
  return {
    exists: jest.fn(async () => options.exists ?? true),
    isMember: jest.fn(async () => options.isMember ?? true),
  }
}

describe('MessagesService', () => {
  it('возвращает историю в хронологическом порядке и сообщает hasMore', async () => {
    const prisma = createPrismaMock()
    const chats = createChatsMock()
    const service = new MessagesService(prisma as unknown as PrismaService, chats as unknown as ChatsService)

    for (let index = 0; index < 3; index += 1) {
      prisma.store.push(
        makeMessage({
          id: `m-${index}`,
          createdAt: new Date(`2026-01-01T10:0${index}:00.000Z`),
          content: `message ${index}`,
        }),
      )
    }

    const page = await service.findHistory('chat-1', { limit: '2' })

    expect(page.items.map((item) => item.content)).toEqual(['message 1', 'message 2'])
    expect(page.hasMore).toBe(true)
  })

  it('курсорная пагинация отдаёт сообщения старше before', async () => {
    const prisma = createPrismaMock()
    const chats = createChatsMock()
    const service = new MessagesService(prisma as unknown as PrismaService, chats as unknown as ChatsService)
    prisma.store.push(
      makeMessage({ id: 'old', createdAt: new Date('2026-01-01T09:00:00.000Z'), content: 'old' }),
      makeMessage({ id: 'new', createdAt: new Date('2026-01-01T11:00:00.000Z'), content: 'new' }),
    )

    const page = await service.findHistory('chat-1', { before: '2026-01-01T10:00:00.000Z' })

    expect(page.items.map((item) => item.content)).toEqual(['old'])
    expect(page.hasMore).toBe(false)
  })

  it('отклоняет некорректный limit и before', async () => {
    const service = new MessagesService(
      createPrismaMock() as unknown as PrismaService,
      createChatsMock() as unknown as ChatsService,
    )

    await expect(service.findHistory('chat-1', { limit: '0' })).rejects.toBeInstanceOf(BadRequestException)
    await expect(service.findHistory('chat-1', { limit: 'abc' })).rejects.toBeInstanceOf(BadRequestException)
    await expect(service.findHistory('chat-1', { before: 'не дата' })).rejects.toBeInstanceOf(BadRequestException)
  })

  it('не создаёт дубликат при повторной отправке с тем же clientId', async () => {
    const prisma = createPrismaMock()
    const service = new MessagesService(
      prisma as unknown as PrismaService,
      createChatsMock() as unknown as ChatsService,
    )

    const first = await service.create('chat-1', { userId: 'user-1', content: 'hello', clientId: 'c-1' })
    const second = await service.create('chat-1', { userId: 'user-1', content: 'hello', clientId: 'c-1' })

    expect(first.duplicate).toBe(false)
    expect(second.duplicate).toBe(true)
    expect(second.message.id).toBe(first.message.id)
    expect(prisma.store).toHaveLength(1)
  })

  it('обрезает пробелы и отклоняет пустое сообщение', async () => {
    const service = new MessagesService(
      createPrismaMock() as unknown as PrismaService,
      createChatsMock() as unknown as ChatsService,
    )

    const created = await service.create('chat-1', { userId: 'user-1', content: '  hi  ' })
    expect(created.message.content).toBe('hi')

    await expect(service.create('chat-1', { userId: 'user-1', content: '   ' })).rejects.toBeInstanceOf(
      BadRequestException,
    )
  })

  it('проверяет существование чата и членство до записи', async () => {
    const prisma = createPrismaMock()
    const missingChat = new MessagesService(
      prisma as unknown as PrismaService,
      createChatsMock({ exists: false }) as unknown as ChatsService,
    )
    await expect(missingChat.create('chat-1', { userId: 'user-1', content: 'hi' })).rejects.toBeInstanceOf(
      NotFoundException,
    )

    const notMember = new MessagesService(
      prisma as unknown as PrismaService,
      createChatsMock({ isMember: false }) as unknown as ChatsService,
    )
    await expect(notMember.create('chat-1', { userId: 'user-2', content: 'hi' })).rejects.toBeInstanceOf(
      ForbiddenException,
    )
    expect(prisma.store).toHaveLength(0)
  })
})
