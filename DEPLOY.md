# Деплой демо на Render + Neon

Демонстрационный стенд: **один сервис, один origin**. NestJS отдаёт REST, WebSocket
и собранный Vue — так cookie-сессия и passkey работают без кросс-доменных настроек.

```
https://<service>.onrender.com
├── /              → Vue (frontend/dist)
├── /api/*         → REST
├── /socket.io/*   → WebSocket
└── PostgreSQL     → Neon (внешняя, бесплатная)
```

Почему не «фронт на Vercel + бэк на Render»: `SameSite=Lax` cookie не отправится между
разными сайтами, и вход сломается. Отдельный фронт потребовал бы `SameSite=None`
(который режут Safari/Brave) либо прокси.

## Что важно знать до начала

| Ограничение | Следствие |
|---|---|
| Render Free засыпает через 15 мин без трафика | первый заход ~1 минута, дальше быстро |
| Активный чат держит сервис (WS-сообщения — тоже трафик) | пока кто-то в чате, засыпания нет |
| Файловая система ephemeral | БД только внешняя (Neon) |
| Passkey привязан к origin | ключи с `localhost` не переносятся — на стенде нужна новая регистрация |
| `ChallengeStore` в памяти | корректно только при одном инстансе (Free = 1) |

## Шаг 1. Neon (база)

1. https://neon.com → Sign up (через GitHub).
2. Create project → регион ближе к Render (например, `eu-central-1`).
3. Скопируйте **connection string** вида:

```
postgresql://USER:PASSWORD@ep-xxx.eu-central-1.aws.neon.tech/neondb?sslmode=require
```

Важно: параметр `?sslmode=require` обязателен — без него Prisma не подключится.
Строку «Pooler» (`-pooler` в хосте) для одного инстанса использовать не нужно.

## Шаг 2. Render (сервис)

1. https://render.com → Sign up (через GitHub), дайте доступ к репозиторию `chat`.
2. **New → Web Service** → выберите репозиторий.
3. Настройки:

| Поле | Значение |
|---|---|
| Branch | `deploy/demo` (после проверки — `main`) |
| Runtime | Node |
| Build Command | `npm ci && npm run build:prod && npm run db:deploy` |
| Start Command | `node backend/dist/main.js` |
| Health Check Path | `/api/health` |
| Instance Type | Free |

4. **Environment** (Advanced → Add Environment Variable):

| Переменная | Значение |
|---|---|
| `DATABASE_URL` | строка из Neon |
| `JWT_SECRET` | результат `openssl rand -base64 32` |
| `SESSION_TTL_HOURS` | `168` |
| `WEBAUTHN_RP_ID` | `<service>.onrender.com` — **без** `https://` и порта |
| `WEBAUTHN_ORIGIN` | `https://<service>.onrender.com` |
| `CORS_ORIGIN` | `https://<service>.onrender.com` |
| `NODE_ENV` | `production` |

Самая частая ошибка — схема в `WEBAUTHN_RP_ID` (там только домен) или расхождение
домена с реальным адресом сервиса: браузер тогда откажет в создании passkey.

## Шаг 3. Данные

Миграции применяются на этапе сборки (`npm run db:deploy`). Демо-данные — один раз,
через **Shell** в дашборде Render:

```bash
npm run db:seed
```

Seed печатает коды восстановления для `alice`/`bob`/`carol`. Они **не публикуются**
в репозитории: любой, кто знает код, входит в аккаунт.

## Шаг 4. Проверка

```bash
curl https://<service>.onrender.com/api/health     # {"status":"ok","database":"up"}
curl -o /dev/null -w "%{http_code}\n" https://<service>.onrender.com/api/chats   # 401
```

В браузере:

1. Открыть `https://<service>.onrender.com` → редирект на `/auth`.
2. «Создать аккаунт» → имя → «Создать passkey» → биометрия.
3. Сохранить код восстановления.
4. Войти вторым пользователем (другое устройство/браузер/приватное окно) → общий чат.
5. Обмен сообщениями без перезагрузки; F5 сохраняет историю.

Автоматический прогон REST/WS на произвольном origin:

```bash
node /tmp/prod-check.mjs https://<service>.onrender.com
```

## Откат

- Render → **Deploys** → предыдущий деплой → **Redeploy**.
- Или вернуть ветку: `git checkout main` и переключить Render на `main`.
- Полный отказ от стенда: удалить Web Service; Neon-проект удалить отдельно.

## Что меняется в коде относительно локального запуска

Изменения изолированы и не влияют на `npm run dev`:

| Файл | Что добавлено |
|---|---|
| `backend/src/common/static-ui.module.ts` | статика + SPA-fallback, подключается **только если есть** `frontend/dist` |
| `backend/src/app.module.ts` | подключение модуля статики |
| `backend/src/main.ts` | лог о режиме UI |
| `package.json` (root) | `build:prod`, `start:prod` |

Проверено:

- `npm run dev` на чистом клоне (без `frontend/dist`) — работает;
- `npm run dev` при наличии `frontend/dist` — API не перехватывается статикой;
- `node backend/dist/main.js` из корня и из `backend/` — оба варианта отдают UI;
- на прод-сборке проходят: вход по коду, passkey в браузере, WebSocket-доставка,
  SPA-роут после F5.
