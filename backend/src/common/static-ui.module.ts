// START_MODULE_CONTRACT
//   ID: M-BACKEND-STATIC-UI
//   PURPOSE: Отдача собранного Vue-приложения из NestJS для деплоя на одном origin
//   SCOPE: ServeStaticModule при наличии frontend/dist; исключение API, Swagger и Socket.IO
//   DEPENDS: none
//   ROLE: CONFIG
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   frontendDistPath — Абсолютный путь к собранному фронтенду
//   hasFrontendBuild — Существует ли сборка фронтенда
//   STATIC_UI_EXCLUDES — Префиксы, которые не должны перехватываться статикой
//   buildStaticUiModule — Модуль отдачи UI (или пустой список, если сборки нет)
//   STATIC_UI — Конфигурация статики и SPA-fallback
// END_MODULE_MAP

import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { ServeStaticModule } from '@nestjs/serve-static'
import type { DynamicModule } from '@nestjs/common'

/**
 * Путь нельзя считать только от process.cwd(): при `nest start --watch`
 * рабочий каталог — `backend/`, а при `node backend/dist/main.js` — корень.
 * Поэтому кандидаты перебираются: от расположения скомпилированного модуля
 * (backend/dist/common → ../../.. = корень репозитория) и от cwd.
 */
function resolveFrontendDist(): string {
  const candidates = [
    // <root>/backend/dist/common/static-ui.module.js -> <root>/frontend/dist
    resolve(__dirname, '..', '..', '..', 'frontend', 'dist'),
    // запуск из корня: <root>/frontend/dist
    resolve(process.cwd(), 'frontend', 'dist'),
    // запуск из backend/: <root>/frontend/dist
    resolve(process.cwd(), '..', 'frontend', 'dist'),
  ]

  return candidates.find((candidate) => existsSync(join(candidate, 'index.html'))) ?? candidates[0]
}

export const frontendDistPath = resolveFrontendDist()

export function hasFrontendBuild(): boolean {
  return existsSync(join(frontendDistPath, 'index.html'))
}

/**
 * ВАЖНО: serve-static использует path-to-regexp v8, где `*` без имени —
 * синтаксическая ошибка (`Missing parameter name`). Поэтому используется
 * именованный wildcard `{*any}`, иначе модуль падает на старте.
 *
 * `/api` и `/api/docs` нужны отдельно: `/api/{*any}` не матчит сам `/api`.
 */
export const STATIC_UI_EXCLUDES = [
  '/api',
  '/api/{*any}',
  '/socket.io',
  '/socket.io/{*any}',
  '/api/docs/{*any}',
]

// START_BLOCK_STATIC_UI
/**
 * Ключевое решение: модуль подключается только если фронтенд собран.
 * Без этого условия `npm run dev` на чистом клоне падал бы на старте,
 * потому что ServeStaticModule не находит каталог с файлами.
 *
 * renderPath `{*any}` покрывает и «/», и клиентские маршруты вроде `/chats/:id`:
 * при перезагрузке страницы отдаётся index.html, а дальше работает Vue Router.
 */
export function buildStaticUiModule(): DynamicModule[] {
  // Аварийный выключатель: на деплое можно отдать UI отдельно, не меняя код
  if (process.env.SERVE_STATIC_UI === 'off') {
    return []
  }
  if (!hasFrontendBuild()) {
    return []
  }

  return [
    ServeStaticModule.forRoot({
      rootPath: frontendDistPath,
      exclude: STATIC_UI_EXCLUDES,
      renderPath: '{*any}',
      serveStaticOptions: {
        fallthrough: true,
        index: false,
      },
    }),
  ]
}
// END_BLOCK_STATIC_UI
