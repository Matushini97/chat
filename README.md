# Чат — Fullstack-приложение (Vue 3 + NestJS + PostgreSQL + passkey)

Тестовый проект: обмен сообщениями в реальном времени через WebSocket, история в PostgreSQL
через Prisma, вход **без пароля** по passkey (WebAuthn).

```
chat/
├── backend/                # NestJS: REST API + Socket.IO шлюз + Prisma + WebAuthn
│   ├── prisma/             # schema.prisma, миграции, seed
│   ├── scripts/            # issue-recovery-code.ts — выдача кода восстановления
│   └── src/
│       ├── auth/           # passkey-регистрация, вход, сессии, recovery-коды
│       ├── chats/          # список чатов, участники, прочтение
│       ├── messages/       # история, отправка, идемпотентность
│       ├── realtime/       # WebSocketGateway и брокер рассылки
│       ├── users/          # справочник пользователей
│       ├── prisma/         # PrismaService (global)
│       └── common/         # константы, фильтры, валидация окружения
├── frontend/               # Vue 3 + Vite + Pinia + Vue Router
│   └── src/
│       ├── api/            # контракты и HTTP-клиент с cookie-сессией
│       ├── lib/            # слияние сообщений, форматирование, WebAuthn
│       ├── realtime/       # обёртка socket.io-client
│       ├── stores/         # auth / users / chats / messages / connection
│       ├── composables/    # useChatRoom — жизнь одной комнаты
│       ├── components/     # список чатов, лента, пузырь, меню пользователя
│       └── views/          # AuthView, ChatView
├── e2e/                    # Playwright: passkey-регистрация и два пользователя
├── codemap/                # карта кода, собранная из разметки исходников
├── DEPLOY.md               # инструкция демо-деплоя (Render + Neon)
└── TASK.md                 # исходное тестовое задание
```

## Аутентификация: passkey (WebAuthn)

Пароля нет. При регистрации устройство создаёт пару ключей: **приватный остаётся в
аутентификаторе** (Touch ID / Face ID / ключ безопасности), на сервере хранится только публичный.

### Как это работает

```
Регистрация                              Вход
1. POST /auth/register/options           1. POST /auth/login/options
   ← challenge + flowId                     ← challenge + flowId
2. navigator.credentials.create()        2. navigator.credentials.get()
   (биометрия, локально)                    (биометрия, локально)
3. POST /auth/register/verify            3. POST /auth/login/verify
   { flowId, response }                     { flowId, response }
   → проверка подписи, создание аккаунта    → проверка подписи, счётчика
   → httpOnly cookie сессии                 → httpOnly cookie сессии
```

**Почему `flowId`.** Ответ аутентификатора не содержит ни имени, ни id пользователя. Без
идентификатора потока серверу пришлось бы перебирать выданные challenge — а это позволило бы
подставить чужой. `flowId` — непрозрачный ключ, его возвращает клиент; challenge гасится
одноразово (TTL 5 минут).

**Счётчик подписей.** Аутентификатор увеличивает счётчик при каждом входе. Если пришло значение
не больше сохранённого, сервер считает это признаком клонированной копии ключа и отказывает.

### Требования и ограничения passkey

| Требование | Значение в проекте |
|---|---|
| Secure context | `http://localhost` браузеры считают безопасным — HTTPS в dev не нужен |
| RP ID | `localhost` (`WEBAUTHN_RP_ID`) |
| Origin | `http://localhost:5173` (`WEBAUTHN_ORIGIN`) — адрес фронтенда, не backend |
| Браузеры | Safari 16+, Chrome 108+, Firefox 119+, Edge 108+ |

Важно: passkey привязан к **origin + RP ID**. Если открыть фронтенд на другом порту или
домене, старый ключ не подойдёт — нужна новая регистрация. Для production обязателен HTTPS,
иначе `navigator.credentials` недоступен.

### Коды восстановления

Passkey может быть потерян вместе с устройством. Поэтому при регистрации выдаётся
одноразовый код вида `ABCD-EFGH-JKLM`:

- код показывается **один раз** (в БД лежит только SHA-256 хеш);
- вход по коду сжигает его и выдаёт новый;
- после входа по коду можно привязать новый passkey (меню пользователя → «Создать passkey»);
- выпустить новый код вне интерфейса: `npm run recovery:issue -- alice`.

### Сессия

- JWT в **httpOnly + SameSite=Lax** cookie `chat_session`, срок 7 дней (`SESSION_TTL_HOURS`);
- `secure` включается автоматически, если `WEBAUTHN_ORIGIN` начинается с `https://`;
- WebSocket читает **ту же cookie** из handshake — источник личности один для REST и сокета;
- `JwtAuthGuard` проверяет и подпись, и существование пользователя в БД.

## Что реализовано

### Backend (NestJS 11)

| Модуль | Возможности |
|---|---|
| `AuthModule` | passkey-регистрация и вход, recovery-вход, `/auth/me`, logout, второй passkey |
| `ChatsModule` | список чатов пользователя, карточка, история, добавление участника, прочтение |
| `MessagesModule` | история с курсорной пагинацией, отправка через REST, идемпотентность по `clientId` |
| `RealtimeModule` | Socket.IO: комнаты, отправка, рассылка, presence, обработка отключений |
| `UsersModule` | справочник пользователей (для выбора участников) |

- Глобальная валидация `class-validator` с `whitelist` + `forbidNonWhitelisted` — лишние поля
  в теле запроса отклоняются с 400 (в том числе попытка передать `userId`).
- `PrismaExceptionFilter` переводит коды Prisma в 404/409/400 вместо 500.
- Swagger: `http://localhost:3000/api/docs`.
- Проверка окружения на старте: `DATABASE_URL`, `PORT`, `JWT_SECRET` (обязателен в production).

### WebSocket-протокол

Авторизация — по cookie сессии в handshake, **в middleware Socket.IO**, то есть до события
`connect`. Это устраняет гонку: клиент сразу после подключения отправляет `chat:join`,
и данные сокета к этому моменту уже заполнены.

| Направление | Событие | Payload / ack |
|---|---|---|
| сервер → клиент | `connection:ready` | `{ userId, username, socketId }` |
| клиент → сервер | `chat:join` | `{ chatId }` → ack `{ ok, chatId, messages, onlineUserIds, lastMessageAt }` |
| клиент → сервер | `chat:leave` | `{ chatId? }` |
| клиент → сервер | `message:send` | `{ chatId, content, clientId }` → ack `{ ok, message, duplicate }` |
| сервер → комната | `message:new` | `MessageDto` |
| сервер → комната | `presence:update` | `{ chatId, userId, username, status, onlineUserIds }` |
| сервер → клиент | `socket:error` | `{ error, code }` |

**Автор сообщения не передаётся клиентом** — ни в REST, ни в WebSocket. Он берётся из сессии
(сокета), поэтому выдать себя за другого пользователя невозможно.

**Порядок операций:** валидация → проверка членства/комнаты → сохранение в БД →
рассылка `message:new` → ack. Сообщение, которого нет в БД, не рассылается.

**Защита от дублей** на трёх уровнях:
1. `clientId` + уникальный индекс `(chatId, clientId)` в БД: повторный retry возвращает
   сохранённое сообщение с `duplicate: true` и ничего не рассылает;
2. на клиенте `upsertMessage` не добавляет сообщение с известным `id` и заменяет
   optimistic-пузырь по `clientId`;
3. при повторном `chat:join` (после переподключения) история сливается по `id`.

### Frontend (Vue 3)

- **Composition API + Pinia**: сторы `auth`, `users`, `chats`, `messages`, `connection`.
- **Router guard**: без сессии — редирект на `/auth`; вошедшему `/auth` недоступен.
- **`useChatRoom`**: одно соединение на вкладку, join/leave при смене чата, автоматический
  повторный join после переподключения, реакция на `visibilitychange`.
- **Оптимистичная отправка**: сообщение сразу со статусом «Отправляется…», затем заменяется
  серверным; при ошибке — «Не отправлено» и кнопка «Повторить».
- **Fallback на REST**, если WebSocket недоступен.
- **Индикация**: состояние соединения, количество online, непрочитанные, разделители по дням,
  группировка сообщений по автору.
- **Доступность**: `label` у полей, `role="log"` с `aria-live` у ленты, `role="status"` у индикатора.

## Требования

- Node.js **>= 22.12** (WebAuthn-библиотека требует 22+, проект проверен на 24.13)
- PostgreSQL **14+** (проверено на 16)
- npm 10+

## Запуск

### 1. Установка зависимостей

```bash
npm install
```

### 2. PostgreSQL

Если PostgreSQL ещё не установлен:

```bash
# macOS (Homebrew)
brew install postgresql@16 && brew services start postgresql@16
# бинарники не в PATH — добавьте:
echo 'export PATH="/opt/homebrew/opt/postgresql@16/bin:$PATH"' >> ~/.zshrc

# Debian/Ubuntu
sudo apt install postgresql && sudo systemctl start postgresql
```

Создайте базу:

```bash
createdb chat_app
```

### 3. Переменные окружения

```bash
cp backend/.env.example backend/.env
```

Заполните `DATABASE_URL` под свои креденшелы и сгенерируйте секрет сессии:

```bash
openssl rand -base64 32   # → JWT_SECRET
```

Для локальной разработки `WEBAUTHN_RP_ID=localhost` и `WEBAUTHN_ORIGIN=http://localhost:5173`
уже выставлены в примере — менять не нужно.

Фронтенд настраивать не обязательно: адрес API и прокси `/api`, `/socket.io` заданы в
`vite.config.ts`. При необходимости `cp frontend/.env.example frontend/.env`.

### 4. Миграции и данные

```bash
npm run db:migrate    # применить миграции
npm run db:seed       # alice/bob/carol, три чата и recovery-коды
```

Seed печатает коды восстановления — сохраните их, именно так входят в seed-аккаунты:

```
🔑 Коды восстановления (вход без passkey):
  alice: XXXX-XXXX-XXXX
  bob:   XXXX-XXXX-XXXX
  carol: XXXX-XXXX-XXXX
```

### 5. Запуск

```bash
npm run dev
```

| Сервис | Адрес |
|---|---|
| Frontend | http://localhost:5173 |
| REST API | http://localhost:3000/api |
| Swagger | http://localhost:3000/api/docs |
| Health | http://localhost:3000/api/health |
| WebSocket | ws://localhost:3000/socket.io (в dev проксируется через :5173) |

## Как проверить

### Вход и регистрация

1. Откройте http://localhost:5173 — перекинет на `/auth`.
2. **Новый аккаунт:** «Создать аккаунт» → имя → «Создать passkey» → подтвердите биометрией.
   Покажется код восстановления — сохраните его.
3. **Выход и вход:** меню пользователя (справа сверху) → «Выйти»; затем «Войти с passkey»
   (имя можно не указывать) → подтверждение биометрии.
4. **Вход без passkey:** «Нет доступа к passkey?» → код восстановления.

### Два пользователя в реальном времени

1. Окно №1: откройте http://localhost:5173, войдите как **alice** (по коду из seed
   или создайте passkey после входа по коду).
2. Окно №2 (приватное): войдите как **bob**.
3. Оба выберите «Общий чат» — индикаторы покажут «Онлайн», в шапке «онлайн: 2».
4. Напишите из alice — у bob сообщение появится без перезагрузки.
5. Нажмите F5 — история восстановится из PostgreSQL.

### Обрыв соединения

```bash
lsof -ti:3000 | xargs kill -9      # роняем только backend
npm run dev:backend                 # поднимаем снова
```

Бейдж покажет «Переподключение…», затем «Онлайн»; возврат в комнату выполняется автоматически,
сообщения снова доходят.

## Тесты

```bash
npm test           # backend 29 (Jest) + frontend 16 (Vitest)
npm run test:e2e   # Playwright: passkey-регистрация, защита API, два пользователя
npm run lint       # ESLint: backend + frontend + e2e
npm run typecheck  # vue-tsc
npm run build      # сборка обоих приложений
npm run build:prod # прод-сборка: сначала фронт, затем бэк (для деплоя)
npm run start:prod # запуск прод-сборки из корня репозитория
npm run deploy:build # сборка как на Render (npm ci --include=dev + build + миграции)
```

Покрыто:

| Файл | Что проверяет |
|---|---|
| `backend/src/messages/messages.service.spec.ts` | пагинация, идемпотентность, права, валидация |
| `backend/src/realtime/chat.gateway.spec.ts` | авторизация по cookie, подделка данных сокета, join/leave, ack-коды, presence |
| `backend/src/auth/auth.spec.ts` | одноразовость challenge, TTL, генерация и хеширование recovery-кодов |
| `frontend/src/lib/messages.spec.ts` | дедупликация, замена pending, сортировка |
| `frontend/src/stores/messages.store.spec.ts` | слияние истории с live-сообщениями, сокет/REST, retry |
| `e2e/chat.spec.ts` | регистрация passkey, guard маршрутов, запрет `userId`, реальное время, изоляция комнат |

E2E использует **виртуальный аутентификатор** Chrome (CDP `WebAuthn.addVirtualAuthenticator`) —
тесты детерминированы и не требуют биометрии.

## Проверенные сценарии

| Сценарий | Как проверено |
|---|---|
| Регистрация passkey | e2e с виртуальным аутентификатором |
| Вход по passkey без имени | e2e + ручная проверка |
| Вход по коду восстановления | e2e и ручная проверка |
| Cookie httpOnly/SameSite | e2e проверяет флаги в `Set-Cookie` |
| Подделка `userId` | 400 — поле запрещено валидацией |
| Подделка cookie | 401 на невалидной подписи |
| Сокет без сессии | handshake отклоняется |
| Доставка в реальном времени | два браузера, e2e |
| Отсутствие дублей | повторный `clientId`, e2e по количеству пузырей |
| Изоляция комнат | сообщение из второго чата не приходит первому пользователю |
| Обрыв соединения | остановка backend → «Переподключение…» → «Онлайн» |
| Некорректные данные | 400 на пустое сообщение, невалидный UUID, лишние поля |

## Архитектурные решения

**Почему REST + WebSocket.** REST отвечает за состояние (чаты, история, справочник),
WebSocket — за события (новое сообщение, presence). История грузится по REST, поэтому UI
не зависит от сокета при первом рендере.

**Почему `RealtimeBusModule` global.** REST-контроллер отправки и шлюз нуждаются в одном
брокере в разных направлениях; вынос его в `@Global()` разрывает цикл импортов, и сообщение,
сохранённое через REST, всё равно попадает в комнату.

**Почему `AuthModule` global.** `JwtAuthGuard` и `SessionService` используются в
пользовательских модулях; глобальный модуль избавляет от дублирования импортов в каждом.

**Почему проверка в middleware сокета.** `handleConnection` асинхронный, и клиент успевает
отправить `chat:join` до заполнения `socket.data`. Порядок «middleware → connect → события»
устраняет эту гонку (найдено сквозным тестом с перезапуском backend).

**Почему challenge в памяти.** Для одного инстанса достаточно `Map` с TTL. При горизонтальном
масштабировании нужен Redis — иначе запрос опций и верификация могут попасть в разные процессы.

## Ограничения и следующий шаг

- **Challenge-хранилище в памяти** — один инстанс backend. Для нескольких: Redis.
- **Нет аттестации** (`attestationType: 'none'`) — учебный проект не проверяет производителя
  аутентификатора. Для корпоративных требований нужна политика attestation.
- **Recovery-код — единственный резерв.** В production стоит добавить: несколько кодов,
  резервный e-mail, уведомления о новом устройстве.
- **Масштабирование рассылки**: несколько инстансов требуют `@socket.io/redis-adapter`.
- **Нет статусов прочтения по сообщениям** (только `lastReadAt` у участника).
- **Сессии не отзываются досрочно** (кроме logout): нет blacklist/refresh-ротации.
- В dev фронтенд ходит через прокси Vite; для production нужен reverse proxy (nginx)
  на `/api` и `/socket.io` либо прямой CORS-доступ к backend.

## Демо-деплой

Приложение разворачивается как **один сервис на одном origin**: NestJS отдаёт REST,
WebSocket и собранный Vue. Это принципиально для passkey и cookie-сессии — на разных
доменах браузер не отправит `SameSite=Lax` cookie, и вход перестанет работать.

```bash
npm run build:prod          # frontend/dist + backend/dist
npm run start:prod          # прод-режим локально (проверка сборки)
```

Полная инструкция: **[DEPLOY.md](DEPLOY.md)** (Render Free + Neon Free).

Особенности стенда: сервис засыпает после 15 минут простоя (первый заход до минуты),
passkey на `*.onrender.com` — новый, ключи с `localhost` не переносятся.

## Полезные команды

```bash
npm run db:studio                                  # Prisma Studio
npm run db:reset                                   # сброс схемы + миграции + seed
npm run recovery:issue --workspace backend -- alice # новый код восстановления
npm run codemap                                    # пересобрать карту кода
npm run codemap:lint                               # проверить разметку исходников
```
