// START_MODULE_CONTRACT
//   ID: M-BACKEND-ENV-VALIDATION
//   PURPOSE: Проверяет обязательные переменные окружения до старта приложения
//   SCOPE: Нормализация PORT/CORS_ORIGIN и проверка DATABASE_URL
//   DEPENDS: none
//   ROLE: LIB
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   validateEnv — Провалидировать и нормализовать переменные окружения

// VALIDATE_ENV — Проверка и нормализация переменных окружения
// END_MODULE_MAP

export interface EnvConfig {
  PORT: number
  CORS_ORIGIN: string
  DATABASE_URL: string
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

  const corsOrigin = typeof raw.CORS_ORIGIN === 'string' && raw.CORS_ORIGIN.trim() ? raw.CORS_ORIGIN : 'http://localhost:5173'

  return { PORT: portRaw, CORS_ORIGIN: corsOrigin, DATABASE_URL: databaseUrl }
}
// END_BLOCK_VALIDATE_ENV
