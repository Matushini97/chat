// START_MODULE_CONTRACT
//   ID: M-FRONT-HTTP
//   PURPOSE: Тонкий HTTP-клиент над fetch с cookie-сессией и единой обработкой ошибок
//   SCOPE: GET/POST с credentials: include, нормализация ошибок в ApiError, парсинг JSON
//   DEPENDS: none
//   ROLE: LIB
//   MAP_MODE: EXPORTS
//   END_MODULE_CONTRACT

// START_MODULE_MAP
//   ApiError — Ошибка запроса с HTTP-статусом и сообщением сервера
//   apiGet — GET-запрос
//   apiPost — POST-запрос
//   HTTP — Реализация HTTP-клиента и ApiError
// END_MODULE_MAP

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

// START_BLOCK_HTTP
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly details?: unknown,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

interface ErrorBody {
  message?: string | string[]
  error?: string
}

function normalizeMessage(body: unknown, status: number): string {
  if (body && typeof body === 'object') {
    const payload = body as ErrorBody
    if (Array.isArray(payload.message)) {
      return payload.message.join('; ')
    }
    if (typeof payload.message === 'string' && payload.message) {
      return payload.message
    }
  }
  if (status === 0) {
    return 'Сервер недоступен. Проверьте, запущен ли backend.'
  }
  return `Ошибка запроса (HTTP ${status})`
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
      // Сессия живёт в httpOnly cookie: без include браузер её не отправит
      credentials: 'include',
      ...init,
    })
  } catch (error) {
    throw new ApiError('Сервер недоступен. Проверьте, запущен ли backend.', 0, error)
  }

  if (response.status === 204) {
    return undefined as T
  }

  const text = await response.text()
  const body: unknown = text ? safeParse(text) : null

  if (!response.ok) {
    throw new ApiError(normalizeMessage(body, response.status), response.status, body)
  }
  return body as T
}

function safeParse(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

export function apiGet<T>(path: string, params?: Record<string, string | number | undefined>): Promise<T> {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined && value !== '') {
      query.set(key, String(value))
    }
  }
  const suffix = query.size > 0 ? `?${query.toString()}` : ''
  return request<T>(`${path}${suffix}`)
}

export function apiPost<T>(path: string, payload?: unknown): Promise<T> {
  return request<T>(path, {
    method: 'POST',
    body: payload === undefined ? undefined : JSON.stringify(payload),
  })
}
// END_BLOCK_HTTP
