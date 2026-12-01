import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const USERS = [
  { username: 'alice', color: 'primary' },
  { username: 'bob', color: 'secondary' },
  { username: 'carol', color: 'tertiary' },
]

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

async function main() {
  console.log('🌱 Сидирование базы данных...')

  const users = new Map<string, string>()
  for (const user of USERS) {
    const record = await prisma.user.upsert({
      where: { username: user.username },
      update: {},
      create: { username: user.username },
    })
    users.set(user.username, record.id)
  }

  for (const chat of CHATS) {
    const existing = await prisma.chat.findFirst({ where: { name: chat.name } })
    const record =
      existing ??
      (await prisma.chat.create({
        data: {
          name: chat.name,
          members: {
            create: chat.members.map((username) => ({ userId: users.get(username)! })),
          },
        },
      }))

    const messageCount = await prisma.message.count({ where: { chatId: record.id } })
    if (messageCount === 0) {
      for (const message of chat.messages) {
        await prisma.message.create({
          data: {
            chatId: record.id,
            userId: users.get(message.author)!,
            content: message.content,
          },
        })
      }
    }

    console.log(`  • чат «${chat.name}» (${chat.members.length} участника)`)
  }

  console.log('✅ Готово. Пользователи:', [...users.keys()].join(', '))
}

main()
  .catch((error) => {
    console.error('❌ Ошибка сидирования:', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
