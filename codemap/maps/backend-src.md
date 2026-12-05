# Code Map — backend/src

<!-- Сгенерировано автоматически командой `map` скилла code-markup (node "<BASE_DIR>/scripts/cli.ts" map). Не редактировать вручную: пересобирается из маркеров в исходниках. -->

Модулей: 42.

## Модули

| Модуль | Файл | Роль | Назначение | Зависит от |
|---|---|---|---|---|
| M-BACKEND-APP-MODULE | `backend/src/app.module.ts` | RUNTIME | Корневой модуль: собирает инфраструктуру и доменные модули приложения | M-BACKEND-PRISMA-MODULE, M-BACKEND-REALTIME-BUS-MODULE, M-BACKEND-AUTH-MODULE, M-BACKEND-HEALTH, M-BACKEND-USERS-MODULE, M-BACKEND-CHATS-MODULE, M-BACKEND-MESSAGES-MODULE, M-BACKEND-REALTIME-MODULE, M-BACKEND-STATIC-UI |
| M-BACKEND-AUTH-CONTROLLER | `backend/src/auth/auth.controller.ts` | CONTROLLER | REST-эндпоинты passkey-аутентификации | M-BACKEND-WEBAUTHN-SERVICE, M-BACKEND-AUTH-GUARD, M-BACKEND-CURRENT-USER, M-BACKEND-DTO-AUTH |
| M-BACKEND-AUTH-GUARD | `backend/src/auth/jwt-auth.guard.ts` | LIB | Охрана REST-эндпоинтов и WebSocket-подключений по сессионному токену | M-BACKEND-SESSION-SERVICE, M-BACKEND-PRISMA-SERVICE |
| M-BACKEND-AUTH-MODULE | `backend/src/auth/auth.module.ts` | RUNTIME | Модуль аутентификации: сессии, WebAuthn, recovery-коды | M-BACKEND-AUTH-CONTROLLER, M-BACKEND-WEBAUTHN-SERVICE, M-BACKEND-SESSION-SERVICE, M-BACKEND-AUTH-GUARD, M-BACKEND-RECOVERY-CODES |
| M-BACKEND-CHAT-MAPPER | `backend/src/chats/chat.mapper.ts` | LIB | Маппинг Prisma-структур чата в DTO | — |
| M-BACKEND-CHATS-CONTROLLER | `backend/src/chats/chats.controller.ts` | CONTROLLER | REST-эндпоинты чатов | M-BACKEND-CHATS-SERVICE, M-BACKEND-MESSAGES-SERVICE, M-BACKEND-AUTH-GUARD |
| M-BACKEND-CHATS-MODULE | `backend/src/chats/chats.module.ts` | RUNTIME | Модуль чатов | M-BACKEND-CHATS-CONTROLLER, M-BACKEND-CHATS-SERVICE, M-BACKEND-MESSAGES-MODULE |
| M-BACKEND-CHATS-SERVICE | `backend/src/chats/chats.service.ts` | LIB | Бизнес-логика чатов: список, карточка чата, участники, проверка членства | M-BACKEND-PRISMA-SERVICE, M-BACKEND-CHAT-MAPPER |
| M-BACKEND-CONSTANTS | `backend/src/common/constants.ts` | LIB | Общие константы домена и имён WebSocket-событий | — |
| M-BACKEND-CURRENT-USER | `backend/src/auth/current-user.decorator.ts` | LIB | Декоратор для получения авторизованного пользователя в контроллерах | M-BACKEND-AUTH-GUARD |
| M-BACKEND-DTO-AUTH | `backend/src/auth/dto/auth.dto.ts` | MODEL | Контракты REST-эндпоинтов аутентификации | — |
| M-BACKEND-DTO-CHAT | `backend/src/chats/dto/chat.dto.ts` | MODEL | Контракты чатов для REST API | — |
| M-BACKEND-DTO-MESSAGE | `backend/src/messages/dto/message.dto.ts` | MODEL | Контракты сообщений: ответ, отправка через REST и через WebSocket | — |
| M-BACKEND-DTO-USER | `backend/src/users/dto/user.dto.ts` | MODEL | Контракты пользователя для REST-ответов и создания | — |
| M-BACKEND-ENV-VALIDATION | `backend/src/common/config/env.validation.ts` | LIB | Проверяет обязательные переменные окружения до старта приложения | — |
| M-BACKEND-HEALTH | `backend/src/health/health.module.ts` | CONTROLLER | Технический endpoint /api/health для проверки живости API и БД | M-BACKEND-PRISMA-SERVICE |
| M-BACKEND-MAIN | `backend/src/main.ts` | RUNTIME | Точка входа NestJS-приложения: bootstrap HTTP + WebSocket на одном порту | M-BACKEND-APP-MODULE |
| M-BACKEND-MESSAGE-MAPPER | `backend/src/messages/message.mapper.ts` | LIB | Маппинг сообщения Prisma (с автором) в MessageDto | — |
| M-BACKEND-MESSAGES-CONTROLLER | `backend/src/messages/messages.controller.ts` | CONTROLLER | REST-отправка сообщений в чат (fallback, когда WebSocket недоступен) | M-BACKEND-MESSAGES-SERVICE, M-BACKEND-REALTIME-BROADCASTER, M-BACKEND-AUTH-GUARD |
| M-BACKEND-MESSAGES-MODULE | `backend/src/messages/messages.module.ts` | RUNTIME | Модуль сообщений | M-BACKEND-MESSAGES-CONTROLLER, M-BACKEND-MESSAGES-SERVICE, M-BACKEND-CHATS-MODULE |
| M-BACKEND-MESSAGES-SERVICE | `backend/src/messages/messages.service.ts` | LIB | Бизнес-логика сообщений: история с пагинацией, создание с идемпотентностью | M-BACKEND-PRISMA-SERVICE, M-BACKEND-CHATS-SERVICE, M-BACKEND-MESSAGE-MAPPER |
| M-BACKEND-PRISMA-FILTER | `backend/src/common/filters/prisma-exception.filter.ts` | LIB | Переводит ошибки Prisma в корректные HTTP-ответы вместо 500 | — |
| M-BACKEND-PRISMA-MODULE | `backend/src/prisma/prisma.module.ts` | RUNTIME | Глобальный модуль доступа к БД — PrismaService доступен всем модулям без повторного импорта | M-BACKEND-PRISMA-SERVICE |
| M-BACKEND-PRISMA-SERVICE | `backend/src/prisma/prisma.service.ts` | MODEL | Единый экземпляр PrismaClient на всё приложение с корректным disconnect | — |
| M-BACKEND-REALTIME-BROADCASTER | `backend/src/realtime/realtime.broadcaster.ts` | LIB | Единая точка рассылки WebSocket-событий из любого слоя приложения | M-BACKEND-REALTIME-TYPES |
| M-BACKEND-REALTIME-BUS-MODULE | `backend/src/realtime/realtime-bus.module.ts` | RUNTIME | Global-модуль шины событий реального времени | M-BACKEND-REALTIME-BROADCASTER |
| M-BACKEND-REALTIME-DTO | `backend/src/realtime/realtime.dto.ts` | MODEL | Валидируемые DTO WebSocket-событий | — |
| M-BACKEND-REALTIME-GATEWAY | `backend/src/realtime/chat.gateway.ts` | GATEWAY | WebSocket-шлюз: подключение, комнаты чатов, отправка и рассылка сообщений | M-BACKEND-MESSAGES-SERVICE, M-BACKEND-CHATS-SERVICE, M-BACKEND-SESSION-SERVICE, M-BACKEND-REALTIME-BROADCASTER |
| M-BACKEND-REALTIME-MODULE | `backend/src/realtime/realtime.module.ts` | RUNTIME | Модуль реального времени: WebSocket-шлюз | M-BACKEND-REALTIME-GATEWAY, M-BACKEND-MESSAGES-MODULE, M-BACKEND-CHATS-MODULE, M-BACKEND-AUTH-MODULE |
| M-BACKEND-REALTIME-TYPES | `backend/src/realtime/realtime.types.ts` | MODEL | Типы WebSocket-протокола: handshake, payload'ы, ack-ответы | — |
| M-BACKEND-RECOVERY-CODES | `backend/src/auth/recovery-codes.ts` | LIB | Одноразовые коды восстановления доступа к аккаунту | M-BACKEND-PRISMA-SERVICE |
| M-BACKEND-SESSION-SERVICE | `backend/src/auth/session.service.ts` | LIB | Выпуск и проверка сессионных JWT, установка httpOnly cookie | M-BACKEND-ENV-VALIDATION |
| M-BACKEND-STATIC-UI | `backend/src/common/static-ui.module.ts` | CONFIG | Отдача собранного Vue-приложения из NestJS для деплоя на одном origin | — |
| M-BACKEND-TEST-CHALLENGE-RECOVERY | `backend/src/auth/auth.spec.ts` | TEST | Юнит-тесты challenge-хранилища и recovery-кодов | M-BACKEND-WEBAUTHN-CHALLENGE-STORE, M-BACKEND-RECOVERY-CODES |
| M-BACKEND-TEST-GATEWAY | `backend/src/realtime/chat.gateway.spec.ts` | TEST | Юнит-тесты ChatGateway: авторизация по cookie, join/leave, отправка с проверками | M-BACKEND-REALTIME-GATEWAY |
| M-BACKEND-TEST-MESSAGES | `backend/src/messages/messages.service.spec.ts` | TEST | Юнит-тесты MessagesService: пагинация, идемпотентность, права доступа | M-BACKEND-MESSAGES-SERVICE |
| M-BACKEND-USER-MAPPER | `backend/src/users/user.mapper.ts` | LIB | Приводит запись Prisma User к публичному DTO | — |
| M-BACKEND-USERS-CONTROLLER | `backend/src/users/users.controller.ts` | CONTROLLER | REST-эндпоинты пользователей (справочник для выбора участников чата) | M-BACKEND-USERS-SERVICE, M-BACKEND-AUTH-GUARD |
| M-BACKEND-USERS-MODULE | `backend/src/users/users.module.ts` | RUNTIME | Модуль пользователей | M-BACKEND-USERS-CONTROLLER, M-BACKEND-USERS-SERVICE |
| M-BACKEND-USERS-SERVICE | `backend/src/users/users.service.ts` | LIB | Бизнес-логика пользователей: чтение списка/одного и создание | M-BACKEND-PRISMA-SERVICE, M-BACKEND-USER-MAPPER |
| M-BACKEND-WEBAUTHN-CHALLENGE-STORE | `backend/src/auth/challenge.store.ts` | LIB | Хранилище WebAuthn-challenge, адресуемое по одноразовому flowId | — |
| M-BACKEND-WEBAUTHN-SERVICE | `backend/src/auth/webauthn.service.ts` | LIB | Регистрация passkey, вход по passkey и вход по коду восстановления | M-BACKEND-WEBAUTHN-CHALLENGE-STORE, M-BACKEND-RECOVERY-CODES, M-BACKEND-SESSION-SERVICE, M-BACKEND-PRISMA-SERVICE |

## Семантические блоки

| Модуль | Файл | Блоки |
|---|---|---|
| M-BACKEND-AUTH-CONTROLLER | `backend/src/auth/auth.controller.ts` | PROTECTED_AUTH_ENDPOINTS, PUBLIC_AUTH_ENDPOINTS |
| M-BACKEND-AUTH-GUARD | `backend/src/auth/jwt-auth.guard.ts` | AUTH_GUARD |
| M-BACKEND-CHATS-CONTROLLER | `backend/src/chats/chats.controller.ts` | CHATS_CONTROLLER |
| M-BACKEND-CHATS-SERVICE | `backend/src/chats/chats.service.ts` | CHATS_SERVICE |
| M-BACKEND-DTO-AUTH | `backend/src/auth/dto/auth.dto.ts` | VERIFY_DTOS |
| M-BACKEND-DTO-CHAT | `backend/src/chats/dto/chat.dto.ts` | CREATE_CHAT_DTO |
| M-BACKEND-DTO-MESSAGE | `backend/src/messages/dto/message.dto.ts` | SEND_MESSAGE_DTO, WS_SEND_MESSAGE |
| M-BACKEND-DTO-USER | `backend/src/users/dto/user.dto.ts` | CREATE_USER_DTO |
| M-BACKEND-ENV-VALIDATION | `backend/src/common/config/env.validation.ts` | VALIDATE_ENV |
| M-BACKEND-HEALTH | `backend/src/health/health.module.ts` | HEALTH |
| M-BACKEND-MAIN | `backend/src/main.ts` | BOOTSTRAP |
| M-BACKEND-MESSAGES-CONTROLLER | `backend/src/messages/messages.controller.ts` | MESSAGES_CONTROLLER |
| M-BACKEND-MESSAGES-SERVICE | `backend/src/messages/messages.service.ts` | MESSAGES_SERVICE |
| M-BACKEND-PRISMA-FILTER | `backend/src/common/filters/prisma-exception.filter.ts` | FILTER |
| M-BACKEND-PRISMA-SERVICE | `backend/src/prisma/prisma.service.ts` | PRISMA_SERVICE |
| M-BACKEND-REALTIME-BROADCASTER | `backend/src/realtime/realtime.broadcaster.ts` | BROADCASTER |
| M-BACKEND-REALTIME-GATEWAY | `backend/src/realtime/chat.gateway.ts` | GATEWAY, GATEWAY_DISCONNECT, GATEWAY_HELPERS, GATEWAY_INIT, GATEWAY_JOIN, GATEWAY_LEAVE, GATEWAY_SEND |
| M-BACKEND-RECOVERY-CODES | `backend/src/auth/recovery-codes.ts` | GENERATE, RECOVERY_SERVICE |
| M-BACKEND-SESSION-SERVICE | `backend/src/auth/session.service.ts` | COOKIE_OPTIONS, SESSION_SERVICE |
| M-BACKEND-STATIC-UI | `backend/src/common/static-ui.module.ts` | STATIC_UI |
| M-BACKEND-USERS-CONTROLLER | `backend/src/users/users.controller.ts` | USERS_CONTROLLER |
| M-BACKEND-USERS-SERVICE | `backend/src/users/users.service.ts` | USERS_SERVICE |
| M-BACKEND-WEBAUTHN-CHALLENGE-STORE | `backend/src/auth/challenge.store.ts` | CHALLENGE_STORE |
| M-BACKEND-WEBAUTHN-SERVICE | `backend/src/auth/webauthn.service.ts` | AUTHENTICATION, RECOVERY_FLOW, REGISTRATION_OPTIONS, REGISTRATION_VERIFY, UUID_HELPERS, WEBAUTHN_HELPERS, WEBAUTHN_SERVICE |

## Публичные символы

| Модуль | Символ | Назначение |
|---|---|---|
| M-BACKEND-APP-MODULE | `AppModule` | Корневой модуль приложения |
| M-BACKEND-AUTH-CONTROLLER | `AuthController` | REST-контроллер аутентификации |
| M-BACKEND-AUTH-CONTROLLER | `PUBLIC_AUTH_ENDPOINTS` | Регистрация и вход (без сессии) |
| M-BACKEND-AUTH-CONTROLLER | `PROTECTED_AUTH_ENDPOINTS` | Сессия, выход и привязка второго passkey |
| M-BACKEND-AUTH-GUARD | `AuthenticatedUser` | Пользователь, положенный в request после проверки |
| M-BACKEND-AUTH-GUARD | `JwtAuthGuard` | Guard, требующий валидную сессию |
| M-BACKEND-AUTH-GUARD | `AUTH_GUARD` | Проверка сессии и загрузка пользователя |
| M-BACKEND-AUTH-MODULE | `AuthModule` | Модуль аутентификации |
| M-BACKEND-CHAT-MAPPER | `ChatWithMembers` | Тип чата Prisma с участниками |
| M-BACKEND-CHAT-MAPPER | `toChatSummaryDto` | Собрать ChatSummaryDto из чата и последнего сообщения |
| M-BACKEND-CHAT-MAPPER | `toChatDetailDto` | Собрать ChatDetailDto |
| M-BACKEND-CHATS-CONTROLLER | `ChatsController` | REST-контроллер чатов |
| M-BACKEND-CHATS-CONTROLLER | `CHATS_CONTROLLER` | REST-эндпоинты чатов и истории |
| M-BACKEND-CHATS-MODULE | `ChatsModule` | Модуль чатов |
| M-BACKEND-CHATS-SERVICE | `ChatsService` | Сервис чатов и участников |
| M-BACKEND-CHATS-SERVICE | `CHATS_SERVICE` | Операции чатов, участников и прочтения |
| M-BACKEND-CONSTANTS | `CHAT_ROOM_PREFIX` | Префикс комнаты Socket.IO для чата |
| M-BACKEND-CONSTANTS | `chatRoom` | Имя комнаты для chatId |
| M-BACKEND-CONSTANTS | `DEFAULT_MESSAGE_PAGE_SIZE` | Размер страницы истории по умолчанию |
| M-BACKEND-CONSTANTS | `MAX_MESSAGE_PAGE_SIZE` | Максимальный размер страницы истории |
| M-BACKEND-CONSTANTS | `SocketEvents` | Каталог событий обмена между клиентом и сервером |
| M-BACKEND-CURRENT-USER | `CurrentUser` | Параметр-декоратор с авторизованным пользователем |
| M-BACKEND-DTO-AUTH | `StartRegistrationDto` | Имя для регистрации нового аккаунта |
| M-BACKEND-DTO-AUTH | `RegisterVerifyDto` | Ответ аутентификатора + flowId |
| M-BACKEND-DTO-AUTH | `StartAuthenticationDto` | Опциональное имя для не-дискаверируемого входа |
| M-BACKEND-DTO-AUTH | `LoginVerifyDto` | Ответ аутентификатора + flowId |
| M-BACKEND-DTO-AUTH | `RecoveryLoginDto` | Вход по коду восстановления |
| M-BACKEND-DTO-AUTH | `FlowOptionsDto` | Опции WebAuthn и flowId для клиента |
| M-BACKEND-DTO-AUTH | `AuthUserDto` | Авторизованный пользователь |
| M-BACKEND-DTO-AUTH | `AuthResultDto` | Пользователь + одноразовые коды восстановления |
| M-BACKEND-DTO-AUTH | `MeDto` | Текущая сессия |
| M-BACKEND-DTO-AUTH | `VERIFY_DTOS` | Тела верификации WebAuthn и recovery |
| M-BACKEND-DTO-CHAT | `ChatMemberDto` | Участник чата |
| M-BACKEND-DTO-CHAT | `ChatLastMessageDto` | Последнее сообщение в списке чатов |
| M-BACKEND-DTO-CHAT | `ChatSummaryDto` | Элемент списка чатов |
| M-BACKEND-DTO-CHAT | `ChatDetailDto` | Карточка чата с участниками |
| M-BACKEND-DTO-CHAT | `CreateChatDto` | Тело POST /api/chats |
| M-BACKEND-DTO-CHAT | `AddChatMemberDto` | Тело POST /api/chats/:id/members |
| M-BACKEND-DTO-CHAT | `CREATE_CHAT_DTO` | Формы создания чата и добавления участника |
| M-BACKEND-DTO-MESSAGE | `MessageAuthorDto` | Автор сообщения |
| M-BACKEND-DTO-MESSAGE | `MessageDto` | Полное представление сообщения |
| M-BACKEND-DTO-MESSAGE | `SendMessageDto` | Тело POST /api/chats/:id/messages |
| M-BACKEND-DTO-MESSAGE | `WsSendMessagePayload` | Payload WS-события message:send |
| M-BACKEND-DTO-MESSAGE | `MessageAck` | Ответ на WS-событие message:send |
| M-BACKEND-DTO-MESSAGE | `MESSAGE_MAX_LENGTH` | Максимальная длина текста сообщения |
| M-BACKEND-DTO-MESSAGE | `SEND_MESSAGE_DTO` | Валидируемая форма отправки сообщения |
| M-BACKEND-DTO-MESSAGE | `WS_SEND_MESSAGE` | Payload и ack WebSocket-события message:send |
| M-BACKEND-DTO-USER | `UserDto` | Публичное представление пользователя |
| M-BACKEND-DTO-USER | `CreateUserDto` | Тело запроса POST /api/users |
| M-BACKEND-DTO-USER | `CREATE_USER_DTO` | Валидируемая форма создания пользователя |
| M-BACKEND-ENV-VALIDATION | `EnvConfig` | Нормализованная конфигурация приложения |
| M-BACKEND-ENV-VALIDATION | `validateEnv` | Провалидировать и нормализовать переменные окружения |
| M-BACKEND-ENV-VALIDATION | `VALIDATE_ENV` | Проверка и нормализация переменных окружения |
| M-BACKEND-HEALTH | `HealthController` | GET /api/health |
| M-BACKEND-HEALTH | `HealthModule` | Модуль health-проверки |
| M-BACKEND-HEALTH | `HEALTH` | Health-контроллер и модуль |
| M-BACKEND-MAIN | `bootstrap` | Запустить HTTP-сервер NestJS с REST, WebSocket и Swagger |
| M-BACKEND-MAIN | `BOOTSTRAP` | Инициализация приложения и middleware |
| M-BACKEND-MESSAGE-MAPPER | `MessageWithAuthor` | Тип сообщения Prisma с включённым автором |
| M-BACKEND-MESSAGE-MAPPER | `toMessageDto` | Преобразовать сообщение в DTO |
| M-BACKEND-MESSAGES-CONTROLLER | `MessagesController` | REST-контроллер сообщений |
| M-BACKEND-MESSAGES-CONTROLLER | `MESSAGES_CONTROLLER` | REST-эндпоинт отправки с рассылкой в комнату |
| M-BACKEND-MESSAGES-MODULE | `MessagesModule` | Модуль сообщений |
| M-BACKEND-MESSAGES-SERVICE | `MessagesService` | Сервис сообщений |
| M-BACKEND-MESSAGES-SERVICE | `MessagePage` | Страница истории сообщений |
| M-BACKEND-MESSAGES-SERVICE | `MESSAGES_SERVICE` | Операции истории и создания сообщений |
| M-BACKEND-PRISMA-FILTER | `PrismaExceptionFilter` | ExceptionFilter для PrismaClientKnownRequestError |
| M-BACKEND-PRISMA-FILTER | `FILTER` | Маппинг кодов Prisma в HTTP-статусы |
| M-BACKEND-PRISMA-MODULE | `PrismaModule` | Global-модуль с PrismaService |
| M-BACKEND-PRISMA-SERVICE | `PrismaService` | Сервис доступа к БД через Prisma Client |
| M-BACKEND-PRISMA-SERVICE | `PRISMA_SERVICE` | Жизненный цикл соединения Prisma |
| M-BACKEND-REALTIME-BROADCASTER | `RealtimeBroadcaster` | Рассылка событий в комнаты чатов |
| M-BACKEND-REALTIME-BROADCASTER | `BROADCASTER` | Реализация рассылки, presence и подсчёта online |
| M-BACKEND-REALTIME-BUS-MODULE | `RealtimeBusModule` | Global-модуль рассылки WebSocket-событий |
| M-BACKEND-REALTIME-DTO | `ChatJoinRequestDto` | Payload chat:join с валидацией |
| M-BACKEND-REALTIME-GATEWAY | `ChatGateway` | Socket.IO шлюз реального времени |
| M-BACKEND-REALTIME-GATEWAY | `handleConnection` | Поприветствовать авторизованный сокет |
| M-BACKEND-REALTIME-GATEWAY | `handleDisconnect` | Уведомить комнаты о выходе пользователя |
| M-BACKEND-REALTIME-GATEWAY | `onJoinChat` | Подключить сокет к комнате чата |
| M-BACKEND-REALTIME-GATEWAY | `onLeaveChat` | Отключить сокет от комнаты |
| M-BACKEND-REALTIME-GATEWAY | `onSendMessage` | Сохранить сообщение и разослать участникам комнаты |
| M-BACKEND-REALTIME-GATEWAY | `GATEWAY` | Тело шлюза: декораторы и зависимости |
| M-BACKEND-REALTIME-GATEWAY | `GATEWAY_INIT` | Авторизация по cookie и регистрация сервера |
| M-BACKEND-REALTIME-GATEWAY | `GATEWAY_DISCONNECT` | Обработка отключения и presence offline |
| M-BACKEND-REALTIME-GATEWAY | `GATEWAY_JOIN` | Подключение к комнате чата с проверкой членства |
| M-BACKEND-REALTIME-GATEWAY | `GATEWAY_LEAVE` | Выход из комнаты и обновление presence |
| M-BACKEND-REALTIME-GATEWAY | `GATEWAY_SEND` | Отправка сообщения: сохранение, рассылка, ack |
| M-BACKEND-REALTIME-GATEWAY | `GATEWAY_HELPERS` | Валидация payload и маппинг ошибок домена в коды ack |
| M-BACKEND-REALTIME-MODULE | `RealtimeModule` | Модуль WebSocket |
| M-BACKEND-REALTIME-TYPES | `SocketData` | Данные, привязанные к сокету после handshake |
| M-BACKEND-REALTIME-TYPES | `ChatJoinPayload` | Payload chat:join |
| M-BACKEND-REALTIME-TYPES | `ChatJoinAck` | Ответ на chat:join |
| M-BACKEND-REALTIME-TYPES | `PresencePayload` | Событие presence:update |
| M-BACKEND-RECOVERY-CODES | `generateRecoveryCode` | Сгенерировать код вида XXXX-XXXX-XXXX |
| M-BACKEND-RECOVERY-CODES | `hashRecoveryCode` | Нормализовать и захешировать код |
| M-BACKEND-RECOVERY-CODES | `RecoveryCodeService` | Работа с кодами в БД |
| M-BACKEND-RECOVERY-CODES | `GENERATE` | Генерация и хеширование кодов восстановления |
| M-BACKEND-RECOVERY-CODES | `RECOVERY_SERVICE` | Выпуск и погашение кодов в БД |
| M-BACKEND-SESSION-SERVICE | `SessionPayload` | Данные внутри сессионного токена |
| M-BACKEND-SESSION-SERVICE | `SESSION_COOKIE` | Имя cookie сессии |
| M-BACKEND-SESSION-SERVICE | `SessionService` | Подпись, проверка и установка сессии |
| M-BACKEND-SESSION-SERVICE | `buildCookieOptions` | Политика cookie в зависимости от окружения |
| M-BACKEND-SESSION-SERVICE | `COOKIE_OPTIONS` | Политика cookie сессии |
| M-BACKEND-SESSION-SERVICE | `SESSION_SERVICE` | Подпись, проверка и установка сессии |
| M-BACKEND-STATIC-UI | `frontendDistPath` | Абсолютный путь к собранному фронтенду |
| M-BACKEND-STATIC-UI | `hasFrontendBuild` | Существует ли сборка фронтенда |
| M-BACKEND-STATIC-UI | `STATIC_UI_EXCLUDES` | Префиксы, которые не должны перехватываться статикой |
| M-BACKEND-STATIC-UI | `buildStaticUiModule` | Модуль отдачи UI (или пустой список, если сборки нет) |
| M-BACKEND-STATIC-UI | `STATIC_UI` | Конфигурация статики и SPA-fallback |
| M-BACKEND-USER-MAPPER | `toUserDto` | Преобразовать Prisma User в UserDto |
| M-BACKEND-USERS-CONTROLLER | `UsersController` | REST-контроллер пользователей |
| M-BACKEND-USERS-CONTROLLER | `USERS_CONTROLLER` | REST-эндпоинты пользователей |
| M-BACKEND-USERS-MODULE | `UsersModule` | Модуль пользователей |
| M-BACKEND-USERS-SERVICE | `UsersService` | Сервис пользователей |
| M-BACKEND-USERS-SERVICE | `USERS_SERVICE` | Операции чтения и создания пользователей |
| M-BACKEND-WEBAUTHN-CHALLENGE-STORE | `ChallengeKind` | Назначение потока (регистрация или вход) |
| M-BACKEND-WEBAUTHN-CHALLENGE-STORE | `ChallengeEntry` | Данные потока: challenge, пользователь, имя |
| M-BACKEND-WEBAUTHN-CHALLENGE-STORE | `IssueChallengeResult` | flowId и сохранённая запись |
| M-BACKEND-WEBAUTHN-CHALLENGE-STORE | `ChallengeStore` | In-memory хранилище challenge по flowId |
| M-BACKEND-WEBAUTHN-CHALLENGE-STORE | `CHALLENGE_STORE` | Хранение challenge по flowId с одноразовым погашением |
| M-BACKEND-WEBAUTHN-SERVICE | `AuthenticatedUserPayload` | Пользователь в ответах аутентификации |
| M-BACKEND-WEBAUTHN-SERVICE | `RegistrationResult` | Итог регистрации: пользователь и recovery-коды |
| M-BACKEND-WEBAUTHN-SERVICE | `AuthResult` | Итог входа |
| M-BACKEND-WEBAUTHN-SERVICE | `WebAuthnService` | Оркестрация passkey-регистрации, входа и recovery-flow |
| M-BACKEND-WEBAUTHN-SERVICE | `REGISTRATION_OPTIONS` | Генерация опций регистрации по flowId |
| M-BACKEND-WEBAUTHN-SERVICE | `REGISTRATION_VERIFY` | Верификация регистрации и создание аккаунта |
| M-BACKEND-WEBAUTHN-SERVICE | `AUTHENTICATION` | Опции и верификация входа по passkey |
| M-BACKEND-WEBAUTHN-SERVICE | `RECOVERY_FLOW` | Вход по коду восстановления и выпуск новых кодов |
| M-BACKEND-WEBAUTHN-SERVICE | `WEBAUTHN_HELPERS` | me/logout и вспомогательные функции |
| M-BACKEND-WEBAUTHN-SERVICE | `UUID_HELPERS` | Преобразование UUID в userID аутентификатора |
| M-BACKEND-WEBAUTHN-SERVICE | `WEBAUTHN_SERVICE` | Сценарии регистрации, входа и recovery |
