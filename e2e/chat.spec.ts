// START_MODULE_CONTRACT
//   ID: M-E2E-CHAT-SCENARIO
//   PURPOSE: Сквозной сценарий двух пользователей: реальное время, история, комнаты, переподключение
//   SCOPE: Playwright-тест против запущенных frontend+backend; проверяет контракты UI и WS
//   DEPENDS: M-FRONT-CHAT-VIEW
//   ROLE: TEST
//   MAP_MODE: SUMMARY
// END_MODULE_CONTRACT

import { expect, test } from '@playwright/test'

const API = process.env.E2E_API_URL ?? 'http://localhost:3000/api'
const WEB = process.env.E2E_WEB_URL ?? 'http://localhost:5173'

interface ApiUser {
  id: string
  username: string
}

interface ApiChat {
  id: string
  name: string
}

async function apiGet<T>(path: string): Promise<T> {
  const response = await fetch(`${API}${path}`)
  if (!response.ok) {
    throw new Error(`API ${path} вернул ${response.status}`)
  }
  return (await response.json()) as T
}

async function openAs(browser: import('@playwright/test').Browser, user: ApiUser) {
  const context = await browser.newContext()
  await context.addInitScript((id) => localStorage.setItem('chat.currentUserId', id), user.id)
  const page = await context.newPage()
  await page.goto(WEB)
  await expect(page.locator('span.badge')).toContainText('Онлайн', { timeout: 15_000 })
  return { context, page }
}

test.describe('Чат: два пользователя в реальном времени', () => {
  test('история, доставка, изоляция комнат и дубликаты', async ({ browser }) => {
    const users = await apiGet<ApiUser[]>('/users')
    const alice = users.find((user) => user.username === 'alice')
    const bob = users.find((user) => user.username === 'bob')
    expect(alice, 'нужен seed-пользователь alice').toBeTruthy()
    expect(bob, 'нужен seed-пользователь bob').toBeTruthy()
    if (!alice || !bob) {
      return
    }

    const chats = await apiGet<ApiChat[]>('/chats')
    const general = chats.find((chat) => chat.name === 'Общий чат')
    const backendChat = chats.find((chat) => chat.name === 'Backend: NestJS')
    expect(general, 'нужен seed-чат «Общий чат»').toBeTruthy()
    expect(backendChat, 'нужен seed-чат «Backend: NestJS»').toBeTruthy()
    if (!general || !backendChat) {
      return
    }

    const a = await openAs(browser, alice)
    const b = await openAs(browser, bob)

    // История приходит из БД в обе вкладки
    await a.page.getByRole('button', { name: new RegExp(general.name) }).first().click()
    await b.page.getByRole('button', { name: new RegExp(general.name) }).first().click()
    await expect(b.page.locator('article.bubble').first()).toBeVisible()

    // Сообщение доходит в реальном времени и ровно один раз
    const text = `e2e-${Date.now()}`
    await a.page.getByLabel('Текст сообщения').fill(text)
    await a.page.getByRole('button', { name: 'Отправить' }).click()

    await expect(b.page.locator('article.bubble', { hasText: text })).toHaveCount(1, { timeout: 10_000 })
    await expect(a.page.locator('article.bubble--own', { hasText: text })).toHaveCount(1)
    await expect(a.page.locator(`article.bubble--sending`)).toHaveCount(0)

    // Перезагрузка не теряет сообщение: оно сохранено в БД
    await b.page.reload()
    await expect(b.page.locator('article.bubble', { hasText: text })).toHaveCount(1, { timeout: 15_000 })

    // Переключение комнаты: сообщения другого чата не приходят
    await a.page.getByRole('button', { name: new RegExp(backendChat.name) }).first().click()
    await expect(a.page.locator('text=Разобрался, как работает WebSocketGateway')).toBeVisible()

    const foreign = `foreign-${Date.now()}`
    await a.page.getByLabel('Текст сообщения').fill(foreign)
    await a.page.getByRole('button', { name: 'Отправить' }).click()
    await a.page.waitForTimeout(1_000)
    await expect(b.page.locator('article.bubble', { hasText: foreign })).toHaveCount(0)

    await a.context.close()
    await b.context.close()
  })

  test('невалидные данные отклоняются, интерфейс показывает ошибку', async ({ browser }) => {
    const users = await apiGet<ApiUser[]>('/users')
    const alice = users.find((user) => user.username === 'alice')
    if (!alice) {
      test.skip()
      return
    }
    const { context, page } = await openAs(browser, alice)

    // Пустое сообщение не отправляется: кнопка заблокирована
    await page.getByLabel('Текст сообщения').fill('   ')
    await expect(page.getByRole('button', { name: 'Отправить' })).toBeDisabled()

    // Слишком длинное сообщение: ограничение 2000 символов
    await page.getByLabel('Текст сообщения').fill('x'.repeat(2100))
    await expect(page.locator('.composer__error')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Отправить' })).toBeDisabled()

    await context.close()
  })
})

test.describe('Создание чата', () => {
  test('ошибка сервера остаётся в диалоге, успешное создание открывает новый чат', async ({ browser }) => {
    const users = await apiGet<ApiUser[]>('/users')
    const alice = users.find((user) => user.username === 'alice')
    if (!alice) {
      test.skip()
      return
    }
    const { context, page } = await openAs(browser, alice)

    // Сервер вернул ошибку валидации — диалог не должен закрываться
    await page.route('**/api/chats', async (route) => {
      if (route.request().method() === 'POST') {
        await route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({ statusCode: 400, message: 'Среди участников есть несуществующий пользователь' }),
        })
        return
      }
      await route.continue()
    })

    await page.getByRole('button', { name: /Новый чат/ }).click()
    await page.locator('#chat-name').fill('Тестовый чат')
    await page.getByRole('button', { name: 'Создать' }).click()
    await expect(page.locator('[role="dialog"] .alert')).toContainText('несуществующий пользователь')

    // Убираем подмену и создаём чат по-настоящему
    await page.unroute('**/api/chats')
    const name = `E2E чат ${Date.now()}`
    await page.locator('#chat-name').fill(name)
    await page.getByRole('button', { name: 'Создать' }).click()

    await expect(page.locator('.chat-item--active')).toContainText(name)
    await expect(page.locator('[role="dialog"]')).toHaveCount(0)

    await context.close()
  })
})
