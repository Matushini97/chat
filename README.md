# Чат — Fullstack-приложение (Vue 3 + NestJS + PostgreSQL)

Тестовый проект для изучения Vue.js и backend-разработки: обмен сообщениями в реальном времени
через WebSocket, хранение истории в PostgreSQL через Prisma.

```
chat/
├── backend/            # NestJS: REST API + Socket.IO шлюз + Prisma
│   ├── prisma/         # schema.prisma, миграции, seed
│   └── src/
│       ├── chats/      # список чатов, участники, прочтение
│       ├── messages/   # история, отправка, идемпотентность
│       ├── realtime/   # WebSocketGateway, брокер рассылки
│       ├── users/      # пользователи
│       ├── prisma/     # PrismaService (global)
│       └── common/     # константы, фильтры, валидация окружения
├── frontend/           # Vue 3 + Vite + Pinia + Vue Router
│   └── src/
│       ├── api/        # типы контрактов и HTTP-клиент
│       ├── realtime/   # обёртка socket.io-client
│       ├── stores/     # Pinia: users / chats / messages / connection
│       ├── composables # useChatRoom — жизнь одной комнаты
│       ├── components/ # список чатов, лента, пузырь, композер, диалог
│       └── views/      # ChatView — экран чата
├── e2e/                # Playwright: сценарии двух пользователей и создания чата
├── codemap/            # карта кода, собранная из разметки исходников
└── TASK.md             # исходное тестовое задание
```

## Что реализовано

### Backend (NestJS 11)

| Модуль | Возможности |
|---|---|
| `UsersModule` | список пользователей, пользователь по id, создание (409 на дубликат) |
| `ChatsModule` | список чатов (фильтр по участнику), карточка чата, добавление участника, отметка прочтения |
| `MessagesModule` | история чата с курсорной пагинацией, отправка через REST, идемпотентность по `clientId` |
| `RealtimeModule` | Socket.IO-шлюз: комнаты чатов, отправка, рассылка, presence, обработка отключений |

- Глобальная валидация через `class-validator`/`class-transformer` (`whitelist`, `forbidNonWhitelisted`).
- `PrismaExceptionFilter` переводит известные коды Prisma в 404/409/400 вместо 500.
- Swagger: `http://localhost:3000/api/docs`.
- Проверка окружения на старте (`DATABASE_URL`, `PORT`) — приложение не поднимется с неверным конфигом.

### WebSocket-протокол

Клиент передаёт `userId` в handshake (`auth.userId`). Проверка пользователя выполняется
в **middleware** Socket.IO до события `connect`, поэтому `chat:join`, отправленный сразу после
подключения, уже видит авторизованные данные сокета.

| Направление | Событие | Payload / ack |
|---|---|---|
| сервер → клиент | `connection:ready` | `{ userId, username, socketId }` |
| клиент → сервер | `chat:join` | `{ chatId, userId }` → ack `{ ok, chatId, messages, onlineUserIds, lastMessageAt }` |
| клиент → сервер | `chat:leave` | `{ chatId? }` |
| клиент → сервер | `message:send` | `{ chatId, userId, content, clientId }` → ack `{ ok, message, duplicate }` |
| сервер → комната | `message:new` | `MessageDto` |
| сервер → комната | `presence:update` | `{ chatId, userId, username, status, onlineUserIds }` |
| сервер → клиент | `socket:error` | `{ error, code }` |

**Порядок операций при отправке:** валидация → проверка членства в чате → сохранение в БД →
рассылка `message:new` в комнату → ack отправителю. Сообщение, которого нет в БД, никогда не рассылается.

**Защита от дублей** работает на трёх уровнях:
1. `clientId` от клиента + уникальный индекс `(chatId, clientId)` в БД — повторный ретрай возвращает
   уже сохранённое сообщение с `duplicate: true` и ничего не рассылает;
2. на клиенте `upsertMessage` не добавляет сообщение с известным `id` и заменяет optimistic-пузырь
   по `clientId`;
3. при повторном `chat:join` (например, после переподключения) история сливается по `id`.

### Frontend (Vue 3)

- **Composition API + Pinia**: сторы `users`, `chats`, `messages`, `connection`.
- **`useChatRoom`** — composable жизненного цикла комнаты: одно соединение на вкладку, join/leave при
  смене чата, автоматический повторный join после переподключения, реакция на `visibilitychange`.
- **Оптимистичная отправка**: сообщение появляется сразу со статусом «Отправляется…», затем заменяется
  серверным. При ошибке — статус «Не отправлено» и кнопка «Повторить».
- **Fallback на REST**, если WebSocket недоступен: сообщение всё равно сохраняется и уходит в комнату.
- **Индикация**: состояние соединения (Онлайн / Переподключение… / Нет связи), количество online,
  непрочитанные в списке чатов, разделители по дням, группировка сообщений по автору.
- **Доступность**: `label` у поля ввода, `role="log"` с `aria-live` у ленты, `role="status"` у индикатора.

## Требования

- Node.js **>= 22.12**
- PostgreSQL **14+** (проверено на 16)
- npm 10+

## Запуск

### 1. Установка зависимостей

```bash
npm install
```

### 2. База данных

```bash
createdb chat_app          # или создайте БД в psql/pgAdmin
```

Конфигурация backend:

```bash
cp backend/.env.example backend/.env
# отредактируйте DATABASE_URL под свои креденшелы
```

Конфигурация frontend (необязательно, дефолты подходят для локального запуска):

```bash
cp frontend/.env.example frontend/.env
```

### 3. Миграции и сиды

```bash
npm run db:migrate    # применить миграции (prisma migrate dev)
npm run db:seed       # пользователи alice/bob/carol и три чата с сообщениями
```

### 4. Запуск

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

Vite проксирует `/api` и `/socket.io` на backend, поэтому в dev CORS не нужен.

### Проверка в двух окнах

1. Откройте http://localhost:5173 в двух окнах (или обычном и приватном).
2. В шапке выберите разных пользователей: `alice` и `bob`.
3. Выберите «Общий чат» в обоих окнах.
4. Отправьте сообщение — оно появится у второго пользователя без перезагрузки.
5. Перезагрузите страницу — история восстановится из PostgreSQL.

## Тесты и проверки

```bash
npm test           # unit-тесты backend (Jest) + frontend (Vitest): 18 + 16
npm run test:e2e   # Playwright (3 сценария): два браузера, реальное время, комнаты, дубли, диалог
npm run lint       # ESLint в обоих пакетах
npm run typecheck  # vue-tsc для фронтенда
npm run build      # сборка обоих приложений
```

Покрыто тестами:

- `backend/src/messages/messages.service.spec.ts` — пагинация, идемпотентность, права, валидация;
- `backend/src/realtime/chat.gateway.spec.ts` — handshake-middleware, join/leave, отправка, ack-коды,
  presence при отключении;
- `frontend/src/lib/messages.spec.ts` — дедупликация, замена pending, сортировка;
- `frontend/src/stores/messages.store.spec.ts` — слияние истории с live-сообщениями, сокет/REST, retry;
- `e2e/chat.spec.ts` — сценарий двух пользователей целиком + проверка диалога создания чата.

## Проверенные сценарии

| Сценарий | Как проверено |
|---|---|
| История из БД | перезагрузка страницы, e2e-тест |
| Доставка в реальном времени | два браузера, e2e-тест |
| Отсутствие дублей | повторная отправка с тем же `clientId`, e2e-проверка количества пузырей |
| Смена комнаты | сообщение из второго чата не приходит первому пользователю |
| Обрыв соединения | остановка backend → «Переподключение…» → автозапуск → «Онлайн» |
| Восстановление комнаты | после перезапуска backend сообщения снова доходят без ручных действий |
| Некорректные данные | 400 на пустое сообщение/невалидный UUID, 403 на чужой чат |
| Переподключение | Socket.IO `reconnection: Infinity` + повторный `chat:join` активной комнаты |

## Архитектурные решения

**Почему REST + WebSocket, а не только WebSocket.** REST отвечает за «состояние» (список чатов,
история, участники), WebSocket — за «события» (новое сообщение, presence). История грузится по REST,
поэтому UI не зависит от сокета при первом рендере, а сокет нужен только для живых обновлений.

**Почему `RealtimeBusModule`.** REST-контроллер отправки и шлюз зависят от одного брокера в разных
направлениях. Вынос `RealtimeBroadcaster` в `@Global()` модуль разрывает цикл импортов: сообщение,
сохранённое через REST, всё равно попадает в комнату через сокет.

**Почему проверка пользователя в middleware.** `handleConnection` в NestJS асинхронный, и клиент
успевает отправить `chat:join` до заполнения `socket.data`. Порядок «middleware → connect → события»
устраняет эту гонку (найдено сквозным тестом с перезапуском backend).

**Мягкая идентификация.** Пользователь выбирает себя в интерфейсе, JWT нет. Сервер валидирует
существование `userId` и сверяет его с тем, что пришёл в payload события, поэтому подделать авторство
из браузера нельзя, но полноценной авторизацией это не является.

## Ограничения и следующий шаг

- **Нет аутентификации.** Выбор пользователя — демо-упрощение. Следующий шаг: регистрация, bcrypt,
  JWT access token, guard для REST и проверка токена в handshake сокета.
- **Нет проверки владения `userId` в REST.** Эндпоинты принимают `userId` в теле/query; при JWT он
  будет браться из токена.
- **Presence считается по сокетам в комнате**, а не по глобальному состоянию пользователя.
- **Масштабирование.** При нескольких инстансах backend нужен `@socket.io/redis-adapter`,
  иначе рассылка останется внутри одного процесса.
- **Нет статусов прочтения по сообщениям** (только `lastReadAt` у участника).
- В dev фронтенд ходит через прокси Vite; для production нужен reverse proxy (nginx) на `/api` и `/socket.io`
  либо прямой CORS-доступ к backend.

## Полезные команды

```bash
npm run db:studio --workspace backend   # Prisma Studio
npm run db:reset                        # сброс схемы + миграции + seed
npm run codemap                         # пересобрать карту кода
npm run codemap:lint                    # проверить разметку исходников
```
