import { PrismaClient } from '@prisma/client'
import { createHash, randomInt } from 'node:crypto'

const prisma = new PrismaClient()

const USERS = ['alice', 'bob', 'carol']

const CHATS = [
  {
    name: 'Общий чат',
    members: ['alice', 'bob', 'carol'],
    messages: [
      { author: 'alice', content: 'Привет всем! Это «Общий чат» проекта.' },
      { author: 'bob', content: 'Привет! Проверяю, что история грузится из PostgreSQL.' },
      { author: 'carol', content: 'Отлично, сообщения приходят в реальном времени 🚀' },
    ],
  },
  {
    name: 'Backend: NestJS',
    members: ['alice', 'bob'],
    messages: [
      { author: 'bob', content: 'Разобрался, как работает WebSocketGateway и комнаты Socket.IO.' },
      { author: 'alice', content: 'Главное — сначала сохранить сообщение в БД, потом рассылать.' },
    ],
  },
  {
    name: 'Frontend: Vue 3',
    members: ['alice', 'carol'],
    messages: [{ author: 'carol', content: 'Composition API + composables — удобно переиспользовать логику.' }],
  },
]

// Тот же алфавит и формат, что в src/auth/recovery-codes.ts
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

function generateRecoveryCode(): string {
  const groups: string[] = []
  for (let group = 0; group < 3; group += 1) {
    let chunk = ''
    for (let index = 0; index < 4; index += 1) {
      chunk += ALPHABET[randomInt(ALPHABET.length)]
    }
    groups.push(chunk)
  }
  return groups.join('-')
}

function hashRecoveryCode(code: string): string {
  return createHash('sha256').update(code.replace(/[\s-]/g, '').toUpperCase()).digest('hex')
}

async function main() {
  console.log('🌱 Сидирование базы данных...')

  const users = new Map<string, string>()
  for (const username of USERS) {
    const record = await prisma.user.upsert({
      where: { username },
      update: {},
      create: { username },
    })
    users.set(username, record.id)
  }

  for (const chat of CHATS) {
    const existing = await prisma.chat.findFirst({ where: { name: chat.name } })
    const record =
      existing ??
      (await prisma.chat.create({
        data: {
          name: chat.name,
          members: { create: chat.members.map((username) => ({ userId: users.get(username)! })) },
        },
      }))

    const messageCount = await prisma.message.count({ where: { chatId: record.id } })
    if (messageCount === 0) {
      for (const message of chat.messages) {
        await prisma.message.create({
          data: { chatId: record.id, userId: users.get(message.author)!, content: message.content },
        })
      }
    }

    console.log(`  • чат «${chat.name}» (${chat.members.length} участника)`)
  }

  // Recovery-коды: попасть в seed-аккаунт можно только по коду, passkey ещё нет.
  // Печатаются один раз — в БД хранится только хеш.
  console.log('\n🔑 Коды восстановления (вход без passkey):')
  for (const username of USERS) {
    const userId = users.get(username)!
    const unused = await prisma.recoveryCode.count({ where: { userId, usedAt: null } })
    if (unused > 0) {
      console.log(`  ${username}: код уже выпущен ранее — используйте его или пересоздайте seed`)
      continue
    }
    const code = generateRecoveryCode()
    await prisma.recoveryCode.create({ data: { userId, codeHash: hashRecoveryCode(code) } })
    console.log(`  ${username}: ${code}`)
  }

  console.log('\n✅ Готово. После входа по коду можно привязать свой passkey в интерфейсе.')
}

main()
  .catch((error) => {
    console.error('❌ Ошибка сидирования:', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
