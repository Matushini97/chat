# Code Map — backend/src

<!-- Сгенерировано автоматически командой `map` скилла code-markup (node "<BASE_DIR>/scripts/cli.ts" map). Не редактировать вручную: пересобирается из маркеров в исходниках. -->

Модулей: 31.

## Модули

| Модуль | Файл | Роль | Назначение | Зависит от |
|---|---|---|---|---|
| M-BACKEND-APP-MODULE | `backend/src/app.module.ts` | RUNTIME | Корневой модуль: собирает инфраструктуру и доменные модули приложения | M-BACKEND-PRISMA-MODULE, M-BACKEND-REALTIME-BUS-MODULE, M-BACKEND-HEALTH, M-BACKEND-USERS-MODULE, M-BACKEND-CHATS-MODULE, M-BACKEND-MESSAGES-MODULE, M-BACKEND-REALTIME-MODULE |
| M-BACKEND-CHAT-MAPPER | `backend/src/chats/chat.mapper.ts` | LIB | Маппинг Prisma-структур чата в DTO | — |
| M-BACKEND-CHATS-CONTROLLER | `backend/src/chats/chats.controller.ts` | CONTROLLER | REST-эндпоинты чатов | M-BACKEND-CHATS-SERVICE, M-BACKEND-MESSAGES-SERVICE |
| M-BACKEND-CHATS-MODULE | `backend/src/chats/chats.module.ts` | RUNTIME | Модуль чатов | M-BACKEND-CHATS-CONTROLLER, M-BACKEND-CHATS-SERVICE, M-BACKEND-MESSAGES-MODULE |
| M-BACKEND-CHATS-SERVICE | `backend/src/chats/chats.service.ts` | LIB | Бизнес-логика чатов: список, карточка чата, участники, проверка членства | M-BACKEND-PRISMA-SERVICE, M-BACKEND-CHAT-MAPPER |
| M-BACKEND-CONSTANTS | `backend/src/common/constants.ts` | LIB | Общие константы домена и имён WebSocket-событий | — |
| M-BACKEND-DTO-CHAT | `backend/src/chats/dto/chat.dto.ts` | MODEL | Контракты чатов для REST API | — |
| M-BACKEND-DTO-MESSAGE | `backend/src/messages/dto/message.dto.ts` | MODEL | Контракты сообщений: ответ, отправка через REST и через WebSocket | — |
| M-BACKEND-DTO-USER | `backend/src/users/dto/user.dto.ts` | MODEL | Контракты пользователя для REST-ответов и создания | — |
| M-BACKEND-ENV-VALIDATION | `backend/src/common/config/env.validation.ts` | LIB | Проверяет обязательные переменные окружения до старта приложения | — |
| M-BACKEND-HEALTH | `backend/src/health/health.module.ts` | CONTROLLER | Технический endpoint /api/health для проверки живости API и БД | M-BACKEND-PRISMA-SERVICE |
| M-BACKEND-MAIN | `backend/src/main.ts` | RUNTIME | Точка входа NestJS-приложения: bootstrap HTTP + WebSocket на одном порту | M-BACKEND-APP-MODULE |
| M-BACKEND-MESSAGE-MAPPER | `backend/src/messages/message.mapper.ts` | LIB | Маппинг сообщения Prisma (с автором) в MessageDto | — |
| M-BACKEND-MESSAGES-CONTROLLER | `backend/src/messages/messages.controller.ts` | CONTROLLER | REST-отправка сообщений в чат (fallback, когда WebSocket недоступен) | M-BACKEND-MESSAGES-SERVICE, M-BACKEND-REALTIME-BROADCASTER |
| M-BACKEND-MESSAGES-MODULE | `backend/src/messages/messages.module.ts` | RUNTIME | Модуль сообщений | M-BACKEND-MESSAGES-CONTROLLER, M-BACKEND-MESSAGES-SERVICE, M-BACKEND-CHATS-MODULE |
| M-BACKEND-MESSAGES-SERVICE | `backend/src/messages/messages.service.ts` | LIB | Бизнес-логика сообщений: история с пагинацией, создание с идемпотентностью | M-BACKEND-PRISMA-SERVICE, M-BACKEND-CHATS-SERVICE, M-BACKEND-MESSAGE-MAPPER |
| M-BACKEND-PRISMA-FILTER | `backend/src/common/filters/prisma-exception.filter.ts` | LIB | Переводит ошибки Prisma в корректные HTTP-ответы вместо 500 | — |
| M-BACKEND-PRISMA-MODULE | `backend/src/prisma/prisma.module.ts` | RUNTIME | Глобальный модуль доступа к БД — PrismaService доступен всем модулям без повторного импорта | M-BACKEND-PRISMA-SERVICE |
| M-BACKEND-PRISMA-SERVICE | `backend/src/prisma/prisma.service.ts` | MODEL | Единый экземпляр PrismaClient на всё приложение с корректным disconnect | — |
| M-BACKEND-REALTIME-BROADCASTER | `backend/src/realtime/realtime.broadcaster.ts` | LIB | Единая точка рассылки WebSocket-событий из любого слоя приложения | M-BACKEND-REALTIME-TYPES |
| M-BACKEND-REALTIME-BUS-MODULE | `backend/src/realtime/realtime-bus.module.ts` | RUNTIME | Global-модуль шины событий реального времени | M-BACKEND-REALTIME-BROADCASTER |
| M-BACKEND-REALTIME-DTO | `backend/src/realtime/realtime.dto.ts` | MODEL | Валидируемые DTO WebSocket-событий | — |
| M-BACKEND-REALTIME-GATEWAY | `backend/src/realtime/chat.gateway.ts` | GATEWAY | WebSocket-шлюз: подключение, комнаты чатов, отправка и рассылка сообщений | M-BACKEND-MESSAGES-SERVICE, M-BACKEND-CHATS-SERVICE, M-BACKEND-USERS-SERVICE, M-BACKEND-REALTIME-BROADCASTER |
| M-BACKEND-REALTIME-MODULE | `backend/src/realtime/realtime.module.ts` | RUNTIME | Модуль реального времени: WebSocket-шлюз | M-BACKEND-REALTIME-GATEWAY, M-BACKEND-MESSAGES-MODULE, M-BACKEND-CHATS-MODULE, M-BACKEND-USERS-MODULE |
| M-BACKEND-REALTIME-TYPES | `backend/src/realtime/realtime.types.ts` | MODEL | Типы WebSocket-протокола: handshake, payload'ы, ack-ответы | — |
| M-BACKEND-TEST-GATEWAY | `backend/src/realtime/chat.gateway.spec.ts` | TEST | Юнит-тесты ChatGateway: handshake-middleware, join/leave комнаты, отправка с проверками | M-BACKEND-REALTIME-GATEWAY |
| M-BACKEND-TEST-MESSAGES | `backend/src/messages/messages.service.spec.ts` | TEST | Юнит-тесты MessagesService: пагинация, идемпотентность, права доступа | M-BACKEND-MESSAGES-SERVICE |
| M-BACKEND-USER-MAPPER | `backend/src/users/user.mapper.ts` | LIB | Приводит запись Prisma User к публичному DTO | — |
| M-BACKEND-USERS-CONTROLLER | `backend/src/users/users.controller.ts` | CONTROLLER | REST-эндпоинты пользователей | M-BACKEND-USERS-SERVICE |
| M-BACKEND-USERS-MODULE | `backend/src/users/users.module.ts` | RUNTIME | Модуль пользователей | M-BACKEND-USERS-CONTROLLER, M-BACKEND-USERS-SERVICE |
| M-BACKEND-USERS-SERVICE | `backend/src/users/users.service.ts` | LIB | Бизнес-логика пользователей: чтение списка/одного и создание | M-BACKEND-PRISMA-SERVICE, M-BACKEND-USER-MAPPER |

## Семантические блоки

| Модуль | Файл | Блоки |
|---|---|---|
| M-BACKEND-CHATS-CONTROLLER | `backend/src/chats/chats.controller.ts` | CHATS_CONTROLLER |
| M-BACKEND-CHATS-SERVICE | `backend/src/chats/chats.service.ts` | CHATS_SERVICE |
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
| M-BACKEND-USERS-CONTROLLER | `backend/src/users/users.controller.ts` | USERS_CONTROLLER |
| M-BACKEND-USERS-SERVICE | `backend/src/users/users.service.ts` | USERS_SERVICE |

## Публичные символы

| Модуль | Символ | Назначение |
|---|---|---|
| M-BACKEND-APP-MODULE | `AppModule` | Корневой модуль приложения |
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
| M-BACKEND-ENV-VALIDATION | `validateEnv` | Провалидировать и нормализовать переменные окружения |
| M-BACKEND-ENV-VALIDATION | `VALIDATE_ENV` | Проверка и нормализация переменных окружения |
| M-BACKEND-HEALTH | `HealthController` | GET /api/health |
| M-BACKEND-HEALTH | `HealthModule` | Модуль health-проверки |
| M-BACKEND-HEALTH | `HEALTH` | Health-контроллер и модуль |
| M-BACKEND-MAIN | `bootstrap` | Запустить HTTP-сервер NestJS с REST, WebSocket и Swagger |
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
| M-BACKEND-REALTIME-GATEWAY | `handleConnection` | Зарегистрировать пользователя по handshake |
| M-BACKEND-REALTIME-GATEWAY | `handleDisconnect` | Уведомить комнаты о выходе пользователя |
| M-BACKEND-REALTIME-GATEWAY | `onJoinChat` | Подключить сокет к комнате чата |
| M-BACKEND-REALTIME-GATEWAY | `onLeaveChat` | Отключить сокет от комнаты |
| M-BACKEND-REALTIME-GATEWAY | `onSendMessage` | Сохранить сообщение и разослать участникам комнаты |
| M-BACKEND-REALTIME-GATEWAY | `GATEWAY` | Тело шлюза: декораторы и зависимости |
| M-BACKEND-REALTIME-GATEWAY | `GATEWAY_INIT` | Middleware handshake и регистрация сервера |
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
| M-BACKEND-USER-MAPPER | `toUserDto` | Преобразовать Prisma User в UserDto |
| M-BACKEND-USERS-CONTROLLER | `UsersController` | REST-контроллер пользователей |
| M-BACKEND-USERS-CONTROLLER | `USERS_CONTROLLER` | REST-эндпоинты пользователей |
| M-BACKEND-USERS-MODULE | `UsersModule` | Модуль пользователей |
| M-BACKEND-USERS-SERVICE | `UsersService` | Сервис пользователей |
| M-BACKEND-USERS-SERVICE | `USERS_SERVICE` | Операции чтения и создания пользователей |
