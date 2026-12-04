// START_MODULE_CONTRACT
//   ID: M-E2E-CHAT-SCENARIO
//   PURPOSE: Сквозные сценарии чата с passkey-авторизацией
//   SCOPE: Регистрация passkey, защита маршрутов, реальное время, изоляция комнат, создание чата
//   DEPENDS: M-FRONT-AUTH-VIEW, M-FRONT-CHAT-VIEW, M-E2E-HELPERS
//   ROLE: TEST
//   MAP_MODE: SUMMARY
// END_MODULE_CONTRACT

import { expect, test } from '@playwright/test'
import { API, issueRecoveryCode, listChats, loginWithCode, openAuthorized, registerUser, WEB } from './helpers'

/** Имя должно проходить серверную валидацию: 2–32 символа. */
const uniqueName = (prefix: string): string =>
  `${prefix}${Date.now().toString(36).slice(-6)}${Math.random().toString(36).slice(2, 5)}`.slice(0, 24)

test.describe('Аутентификация', () => {
  test('закрытые маршруты перенаправляют на вход, а passkey даёт доступ', async ({ browser }) => {
    const context = await browser.newContext()
    const page = await context.newPage()

    // Без сессии чат недоступен
    await page.goto(WEB)
    await expect(page).toHaveURL(/\/auth$/)
    await expect(page.getByRole('button', { name: 'Войти с passkey' })).toBeVisible()

    // Регистрация нового аккаунта через passkey (виртуальный аутентификатор)
    const username = uniqueName('user')
    await registerUser(context, page, username)
    // У нового аккаунта нет чатов, поэтому он остаётся на «/» с пустым списком
    await expect(page.locator('.chat-view')).toBeVisible()

    // После регистрации REST доступен, /auth/me отдаёт пользователя
    const me = await page.request.get(`${API}/auth/me`)
    expect(me.status()).toBe(200)
    expect((await me.json()).username).toBe(username)

    // Выход закрывает сессию и возвращает на экран входа
    await page.locator('.user-menu__trigger').click()
    await page.getByRole('menuitem', { name: 'Выйти' }).click()
    await expect(page).toHaveURL(/\/auth$/)
    expect((await page.request.get(`${API}/auth/me`)).status()).toBe(401)

    await context.close()
  })

  test('подделанный userId в запросе не даёт писать от чужого имени', async ({ browser }) => {
    const context = await browser.newContext()
    const page = await context.newPage()
    await registerUser(context, page, uniqueName('spoof'))
    const me = await (await page.request.get(`${API}/auth/me`)).json()

    // Новому пользователю не принадлежит ни один чат: создаём свой
    const created = await page.request.post(`${API}/chats`, { data: { name: `spoof-${Date.now()}` } })
    expect(created.status()).toBe(201)
    const chat = await created.json()

    // Поле userId запрещено валидацией: клиент не может назначить автора
    const rejected = await page.request.post(`${API}/chats/${chat.id}/messages`, {
      data: { userId: '11111111-1111-4111-8111-111111111111', content: 'spoof' },
    })
    expect(rejected.status()).toBe(400)

    // Легитимная отправка: автор — владелец сессии
    const accepted = await page.request.post(`${API}/chats/${chat.id}/messages`, {
      data: { content: 'legit', clientId: `c-${Date.now()}` },
    })
    expect(accepted.status()).toBe(201)
    expect((await accepted.json()).user.id).toBe(me.id)

    await context.close()
  })
})

test.describe('Чат: два пользователя в реальном времени', () => {
  test('история, доставка, изоляция комнат и дубликаты', async ({ browser }) => {
    const aliceCode = await issueRecoveryCode('alice')
    const bobCode = await issueRecoveryCode('bob')
    const alice = await loginWithCode(aliceCode)
    const bob = await loginWithCode(bobCode)

    const a = await openAuthorized(browser, alice)
    const b = await openAuthorized(browser, bob)

    const chats = await listChats(alice)
    const general = chats.find((chat) => chat.name === 'Общий чат')
    const backendChat = chats.find((chat) => chat.name === 'Backend: NestJS')
    expect(general, 'нужен seed-чат «Общий чат»').toBeTruthy()
    expect(backendChat, 'нужен seed-чат «Backend: NestJS»').toBeTruthy()
    if (!general || !backendChat) {
      return
    }

    await a.page.getByRole('button', { name: new RegExp(general.name) }).first().click()
    await b.page.getByRole('button', { name: new RegExp(general.name) }).first().click()
    await expect(b.page.locator('article.bubble').first()).toBeVisible()

    // Доставка в реальном времени без дублей
    const text = `e2e-${Date.now()}`
    await a.page.getByLabel('Текст сообщения').fill(text)
    await a.page.getByRole('button', { name: 'Отправить' }).click()
    await expect(b.page.locator('article.bubble', { hasText: text })).toHaveCount(1, { timeout: 10_000 })
    await expect(a.page.locator('article.bubble--own', { hasText: text })).toHaveCount(1)

    // История сохраняется в БД
    await b.page.reload()
    await expect(b.page.locator('article.bubble', { hasText: text })).toHaveCount(1, { timeout: 20_000 })

    // Изоляция комнат: bob не состоит в «Backend: NestJS»
    await a.page.getByRole('button', { name: new RegExp(backendChat.name) }).first().click()
    const foreign = `foreign-${Date.now()}`
    await a.page.getByLabel('Текст сообщения').fill(foreign)
    await a.page.getByRole('button', { name: 'Отправить' }).click()
    await a.page.waitForTimeout(1000)
    await expect(b.page.locator('article.bubble', { hasText: foreign })).toHaveCount(0)

    await a.context.close()
    await b.context.close()
  })

  test('сообщение из UI нельзя отправить пустым или слишком длинным', async ({ browser }) => {
    const alice = await loginWithCode(await issueRecoveryCode('alice'))
    const { context, page } = await openAuthorized(browser, alice)

    await page.getByLabel('Текст сообщения').fill('   ')
    await expect(page.getByRole('button', { name: 'Отправить' })).toBeDisabled()

    await page.getByLabel('Текст сообщения').fill('x'.repeat(2100))
    await expect(page.locator('.composer__error')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Отправить' })).toBeDisabled()

    await context.close()
  })
})
