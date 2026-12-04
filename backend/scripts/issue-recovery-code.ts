/**
 * Dev-утилита: выпустить новый код восстановления пользователю.
 *
 * Нужна, когда passkey потерян, а также для e2e-тестов: они получают сессию
 * без биометрии. Это НЕ эндпоинт API — отдельный процесс с доступом к БД,
 * поэтому в production его нет.
 *
 * Запуск: npm run recovery:issue -- alice
 */
import { PrismaClient } from '@prisma/client'
import { createHash, randomInt } from 'node:crypto'

const prisma = new PrismaClient()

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
  return createHash('sha256')
    .update(code.replace(/[\s-]/g, '').toUpperCase())
    .digest('hex')
}

async function main(): Promise<void> {
  const username = process.argv[2]
  if (!username) {
    console.error('Использование: npm run recovery:issue -- <username>')
    process.exitCode = 1
    return
  }

  const user = await prisma.user.findUnique({ where: { username } })
  if (!user) {
    console.error(`Пользователь «${username}» не найден`)
    process.exitCode = 1
    return
  }

  // Старые коды сгорают: у пользователя всегда ровно один действующий код
  await prisma.recoveryCode.updateMany({
    where: { userId: user.id, usedAt: null },
    data: { usedAt: new Date() },
  })

  const code = generateRecoveryCode()
  await prisma.recoveryCode.create({ data: { userId: user.id, codeHash: hashRecoveryCode(code) } })
  console.log(code)
}

main()
  .catch((error) => {
    console.error('Ошибка:', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
