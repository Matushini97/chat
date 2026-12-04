// START_MODULE_CONTRACT
//   ID: M-E2E-HELPERS
//   PURPOSE: Общие помощники e2e: вход по recovery-коду и подготовка авторизованной страницы
//   SCOPE: Выпуск recovery-кода через API, вход в UI, виртуальный WebAuthn-аутентификатор
//   DEPENDS: M-FRONT-AUTH-VIEW
//   ROLE: TEST
//   MAP_MODE: SUMMARY
// END_MODULE_CONTRACT

import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { expect } from '@playwright/test'
import type { Browser, BrowserContext, Page } from '@playwright/test'

export const API = process.env.E2E_API_URL ?? 'http://localhost:3000/api'
export const WEB = process.env.E2E_WEB_URL ?? 'http://localhost:5173'

export interface ApiUser {
  id: string
  username: string
}

export interface ApiChat {
  id: string
  name: string
}

export interface Session {
  cookie: string
  user: ApiUser
}

async function apiJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API}${path}`, init)
  if (!response.ok) {
    throw new Error(`API ${path} вернул ${response.status}: ${await response.text()}`)
  }
  return (await response.json()) as T
}

/**
 * Выпускает recovery-код существующему пользователю через dev-скрипт backend.
 * Отдельный процесс с доступом к БД: в API такого эндпоинта сознательно нет.
 */
export function issueRecoveryCode(username: string): string {
  const script = path.resolve(process.cwd(), 'backend/scripts/issue-recovery-code.ts')
  const output = execFileSync('npx', ['tsx', script, username], {
    cwd: path.resolve(process.cwd(), 'backend'),
    encoding: 'utf8',
  })
  return output.trim().split('\n').at(-1) ?? ''
}

/** Вход по одноразовому коду восстановления — так тест получает сессию без биометрии. */
export async function loginWithCode(code: string): Promise<Session> {
  const response = await fetch(`${API}/auth/recovery/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  })
  if (response.status !== 201) {
    throw new Error(`Не удалось войти по коду: ${response.status} ${await response.text()}`)
  }
  const cookie = response.headers.getSetCookie()[0].split(';')[0]
  const user = await apiJson<ApiUser>('/auth/me', { headers: { Cookie: cookie } })
  return { cookie, user }
}

/**
 * Регистрирует нового пользователя через UI с виртуальным аутентификатором CDP.
 * Возвращает имя зарегистрированного аккаунта.
 */
export async function registerUser(context: BrowserContext, page: Page, username: string): Promise<ApiUser> {
  const cdp = await context.newCDPSession(page)
  await cdp.send('WebAuthn.enable')
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  })

  await page.goto(`${WEB}/auth`)
  await page.getByRole('button', { name: 'Создать аккаунт' }).click()
  await page.getByLabel('Имя пользователя').fill(username)
  await page.getByRole('button', { name: 'Создать passkey' }).click()

  // После регистрации показывается код восстановления, затем открывается чат.
  // У нового пользователя может не быть ни одного чата — ждём сам экран чата.
  await expect(page.locator('.card__code')).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Я сохранил' }).click()
  await expect(page.locator('.chat-view')).toBeVisible({ timeout: 20_000 })

  // Имя подтверждаем через запрос, выполненный браузером (cookie живёт только в контексте)
  const me = await page.request.get(`${API}/auth/me`)
  if (me.status() !== 200) {
    throw new Error(`Регистрация не дала сессию: ${me.status()}`)
  }
  return (await me.json()) as ApiUser
}

/** Открывает страницу уже с cookie сессии: браузер не хранит её между контекстами. */
export async function openAuthorized(browser: Browser, session: Session): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext()
  await context.addCookies([
    {
      name: session.cookie.split('=')[0],
      value: session.cookie.split('=').slice(1).join('='),
      domain: 'localhost',
      path: '/',
      httpOnly: true,
      sameSite: 'Lax',
    },
  ])
  const page = await context.newPage()
  await page.goto(WEB)
  await expect(page.locator('span.badge')).toContainText('Онлайн', { timeout: 20_000 })
  return { context, page }
}

export async function listChats(session: Session): Promise<ApiChat[]> {
  return apiJson<ApiChat[]>('/chats', { headers: { Cookie: session.cookie } })
}
