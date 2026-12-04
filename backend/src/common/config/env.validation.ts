// START_MODULE_CONTRACT
//   ID: M-BACKEND-ENV-VALIDATION
//   PURPOSE: Проверяет обязательные переменные окружения до старта приложения
//   SCOPE: Нормализация PORT/CORS_ORIGIN, проверка DATABASE_URL и параметров WebAuthn/JWT
//   DEPENDS: none
//   ROLE: LIB
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   EnvConfig — Нормализованная конфигурация приложения
//   validateEnv — Провалидировать и нормализовать переменные окружения
//   VALIDATE_ENV — Проверка и нормализация переменных окружения
// END_MODULE_MAP

export interface EnvConfig {
  PORT: number
  CORS_ORIGIN: string
  DATABASE_URL: string
  /** Relying Party ID для WebAuthn: домен без схемы и порта (localhost в dev). */
  WEBAUTHN_RP_ID: string
  WEBAUTHN_RP_NAME: string
  /** Ожидаемый origin, с которого приходит регистрация/вход. */
  WEBAUTHN_ORIGIN: string
  JWT_SECRET: string
  /** Время жизни сессионной cookie в часах. */
  SESSION_TTL_HOURS: number
  NODE_ENV: string
}

// START_BLOCK_VALIDATE_ENV
/**
 * ConfigModule вызывает validate на этапе инициализации: ошибка здесь
 * останавливает приложение сразу, а не при первом запросе в БД.
 */
export function validateEnv(raw: Record<string, unknown>): EnvConfig {
  const databaseUrl = typeof raw.DATABASE_URL === 'string' ? raw.DATABASE_URL.trim() : ''
  if (!databaseUrl) {
    throw new Error('DATABASE_URL не задан. Скопируйте backend/.env.example в backend/.env')
  }

  const portRaw = Number(raw.PORT ?? 3000)
  if (!Number.isInteger(portRaw) || portRaw <= 0 || portRaw > 65535) {
    throw new Error(`PORT должен быть числом 1..65535, получено: ${String(raw.PORT)}`)
  }

  const corsOrigin =
    typeof raw.CORS_ORIGIN === 'string' && raw.CORS_ORIGIN.trim() ? raw.CORS_ORIGIN : 'http://localhost:5173'

  const nodeEnv = typeof raw.NODE_ENV === 'string' && raw.NODE_ENV ? raw.NODE_ENV : 'development'

  // JWT_SECRET обязателен в production: дефолт допустим только локально,
  // иначе все сессии становятся подделываемыми.
  const jwtSecretRaw = typeof raw.JWT_SECRET === 'string' ? raw.JWT_SECRET.trim() : ''
  if (!jwtSecretRaw && nodeEnv === 'production') {
    throw new Error('JWT_SECRET обязателен в production')
  }
  const jwtSecret = jwtSecretRaw || 'dev-only-insecure-secret-change-me'

  const webauthnOriginRaw =
    typeof raw.WEBAUTHN_ORIGIN === 'string' && raw.WEBAUTHN_ORIGIN.trim()
      ? raw.WEBAUTHN_ORIGIN.trim()
      : corsOrigin.split(',')[0].trim()

  // rpID — это домен без схемы и порта: https://chat.example.com:8443 -> chat.example.com
  const derivedRpId = (() => {
    try {
      return new URL(webauthnOriginRaw).hostname
    } catch {
      return 'localhost'
    }
  })()
  const rpId =
    typeof raw.WEBAUTHN_RP_ID === 'string' && raw.WEBAUTHN_RP_ID.trim() ? raw.WEBAUTHN_RP_ID.trim() : derivedRpId
  const rpName =
    typeof raw.WEBAUTHN_RP_NAME === 'string' && raw.WEBAUTHN_RP_NAME.trim() ? raw.WEBAUTHN_RP_NAME.trim() : 'Чат'

  const ttlRaw = Number(raw.SESSION_TTL_HOURS ?? 168)
  if (!Number.isInteger(ttlRaw) || ttlRaw <= 0) {
    throw new Error(`SESSION_TTL_HOURS должен быть положительным целым, получено: ${String(raw.SESSION_TTL_HOURS)}`)
  }

  return {
    PORT: portRaw,
    CORS_ORIGIN: corsOrigin,
    DATABASE_URL: databaseUrl,
    WEBAUTHN_RP_ID: rpId,
    WEBAUTHN_RP_NAME: rpName,
    WEBAUTHN_ORIGIN: webauthnOriginRaw,
    JWT_SECRET: jwtSecret,
    SESSION_TTL_HOURS: ttlRaw,
    NODE_ENV: nodeEnv,
  }
}
// END_BLOCK_VALIDATE_ENV
