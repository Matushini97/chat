# Code Map — frontend/src

<!-- Сгенерировано автоматически командой `map` скилла code-markup (node "<BASE_DIR>/scripts/cli.ts" map). Не редактировать вручную: пересобирается из маркеров в исходниках. -->

Модулей: 30.

## Модули

| Модуль | Файл | Роль | Назначение | Зависит от |
|---|---|---|---|---|
| M-FRONT-APP | `frontend/src/App.vue` | UI | Корневой компонент: каркас приложения, сессия и индикатор соединения | M-FRONT-CONNECTION-BADGE, M-FRONT-USER-MENU, M-FRONT-RECOVERY-NOTICE, M-FRONT-AUTH-STORE, M-FRONT-CONNECTION-STORE |
| M-FRONT-AUTH-API | `frontend/src/api/auth.api.ts` | LIB | REST-вызовы аутентификации: опции WebAuthn, верификация, сессия, recovery | M-FRONT-HTTP, M-FRONT-TYPES |
| M-FRONT-AUTH-STORE | `frontend/src/stores/auth.store.ts` | MODEL | Pinia-стор аутентификации: сессия, вход/регистрация по passkey, recovery | M-FRONT-AUTH-API, M-FRONT-WEBAUTHN-LIB |
| M-FRONT-AUTH-VIEW | `frontend/src/views/AuthView.vue` | UI | Экран входа и регистрации по passkey (+ вход по коду восстановления) | M-FRONT-AUTH-STORE |
| M-FRONT-CHAT-LIST | `frontend/src/components/ChatList.vue` | UI | Список чатов пользователя с превью последнего сообщения и непрочитанными | M-FRONT-CHATS-STORE |
| M-FRONT-CHAT-VIEW | `frontend/src/views/ChatView.vue` | UI | Экран чата: связывает сторы, composable комнаты и презентационные компоненты | M-FRONT-USE-CHAT-ROOM, M-FRONT-AUTH-STORE, M-FRONT-CHATS-STORE, M-FRONT-MESSAGES-STORE, M-FRONT-USERS-STORE, M-FRONT-CHAT-LIST, M-FRONT-MESSAGE-LIST, M-FRONT-COMPOSER, M-FRONT-CREATE-CHAT-DIALOG |
| M-FRONT-CHATS-API | `frontend/src/api/chats.api.ts` | LIB | REST-вызовы чатов и сообщений | M-FRONT-HTTP, M-FRONT-TYPES |
| M-FRONT-CHATS-STORE | `frontend/src/stores/chats.store.ts` | MODEL | Pinia-стор чатов: список для текущего пользователя, активный чат, непрочитанные | M-FRONT-CHATS-API |
| M-FRONT-COMPOSER | `frontend/src/components/MessageComposer.vue` | UI | Поле ввода и отправка сообщения | M-FRONT-TYPES |
| M-FRONT-CONNECTION-BADGE | `frontend/src/components/ConnectionBadge.vue` | UI | Индикатор состояния WebSocket-соединения | M-FRONT-SOCKET-CLIENT |
| M-FRONT-CONNECTION-STORE | `frontend/src/stores/connection.store.ts` | MODEL | Общий статус WebSocket-соединения для UI (шапка и панель чата) | M-FRONT-SOCKET-CLIENT |
| M-FRONT-CREATE-CHAT-DIALOG | `frontend/src/components/CreateChatDialog.vue` | UI | Диалог создания чата с выбором участников | M-FRONT-USERS-STORE, M-FRONT-TYPES |
| M-FRONT-FORMAT | `frontend/src/lib/format.ts` | LIB | Форматирование дат и текста для интерфейса чата | — |
| M-FRONT-HTTP | `frontend/src/api/http.ts` | LIB | Тонкий HTTP-клиент над fetch с cookie-сессией и единой обработкой ошибок | — |
| M-FRONT-MAIN | `frontend/src/main.ts` | RUNTIME | Точка входа Vue-приложения: подключение Pinia, роутера и глобальных стилей | M-FRONT-ROUTER |
| M-FRONT-MESSAGE-BUBBLE | `frontend/src/components/MessageBubble.vue` | UI | Отрисовка одного сообщения: автор, время, статус доставки, повтор отправки | M-FRONT-FORMAT, M-FRONT-TYPES |
| M-FRONT-MESSAGE-LIST | `frontend/src/components/MessageList.vue` | UI | Лента сообщений: группировка по дням, автоскролл, подгрузка истории | M-FRONT-MESSAGE-BUBBLE, M-FRONT-FORMAT |
| M-FRONT-MESSAGES-LIB | `frontend/src/lib/messages.ts` | LIB | Чистые функции слияния сообщений — единое место дедупликации и сортировки | M-FRONT-TYPES |
| M-FRONT-MESSAGES-STORE | `frontend/src/stores/messages.store.ts` | MODEL | Pinia-стор сообщений по чатам: история, пагинация, отправка, оптимистичные сообщения | M-FRONT-CHATS-API, M-FRONT-MESSAGES-LIB, M-FRONT-SOCKET-CLIENT, M-FRONT-TYPES |
| M-FRONT-RECOVERY-NOTICE | `frontend/src/components/RecoveryCodeNotice.vue` | UI | Единожды показывает новый код восстановления после регистрации или recovery-входа | M-FRONT-AUTH-STORE |
| M-FRONT-ROUTER | `frontend/src/router/index.ts` | RUNTIME | Роутер приложения: экран входа и чат с защитой маршрутов сессией | M-FRONT-AUTH-VIEW, M-FRONT-CHAT-VIEW, M-FRONT-AUTH-STORE |
| M-FRONT-SOCKET-CLIENT | `frontend/src/realtime/socket.ts` | GATEWAY | Обёртка над socket.io-client: подключение, статусы, подписки, ack-запросы | M-FRONT-TYPES |
| M-FRONT-TEST-MESSAGES-LIB | `frontend/src/lib/messages.spec.ts` | TEST | Юнит-тесты слияния сообщений: дедупликация, замена pending, сортировка | M-FRONT-MESSAGES-LIB |
| M-FRONT-TEST-MESSAGES-STORE | `frontend/src/stores/messages.store.spec.ts` | TEST | Тесты стора сообщений: история из REST, слияние с live-сообщениями, отправка, retry | M-FRONT-MESSAGES-STORE |
| M-FRONT-TYPES | `frontend/src/api/types.ts` | MODEL | Контракты данных, общие с backend REST и WebSocket-протоколом | — |
| M-FRONT-USE-CHAT-ROOM | `frontend/src/composables/useChatRoom.ts` | LIB | Composable комнаты чата: соединение, join/leave, подписки, переподключение | M-FRONT-SOCKET-CLIENT, M-FRONT-MESSAGES-STORE, M-FRONT-CHATS-STORE, M-FRONT-AUTH-STORE, M-FRONT-CONNECTION-STORE |
| M-FRONT-USER-MENU | `frontend/src/components/UserMenu.vue` | UI | Меню авторизованного пользователя: аккаунт, привязка passkey, выход | M-FRONT-AUTH-STORE |
| M-FRONT-USERS-API | `frontend/src/api/users.api.ts` | LIB | REST-вызовы справочника пользователей | M-FRONT-HTTP, M-FRONT-TYPES |
| M-FRONT-USERS-STORE | `frontend/src/stores/users.store.ts` | MODEL | Pinia-стор справочника пользователей (для выбора участников чата) | M-FRONT-USERS-API |
| M-FRONT-WEBAUTHN-LIB | `frontend/src/lib/webauthn.ts` | LIB | Обёртка над @simplewebauthn/browser с понятными пользователю ошибками | M-FRONT-TYPES |

## Семантические блоки

| Модуль | Файл | Блоки |
|---|---|---|
| M-FRONT-CHAT-VIEW | `frontend/src/views/ChatView.vue` | CHAT_VIEW |
| M-FRONT-HTTP | `frontend/src/api/http.ts` | HTTP |
| M-FRONT-MESSAGES-LIB | `frontend/src/lib/messages.ts` | UPSERT |
| M-FRONT-MESSAGES-STORE | `frontend/src/stores/messages.store.ts` | MESSAGES_STORE |
| M-FRONT-SOCKET-CLIENT | `frontend/src/realtime/socket.ts` | SOCKET_CLIENT |
| M-FRONT-TYPES | `frontend/src/api/types.ts` | AUTH_TYPES |
| M-FRONT-USE-CHAT-ROOM | `frontend/src/composables/useChatRoom.ts` | USE_CHAT_ROOM |
| M-FRONT-WEBAUTHN-LIB | `frontend/src/lib/webauthn.ts` | PASSKEY_WRAPPER |

## Публичные символы

| Модуль | Символ | Назначение |
|---|---|---|
| M-FRONT-APP | `APP` | Каркас приложения: шапка, сессия, роут-вью |
| M-FRONT-AUTH-API | `FlowOptionsResponse` | flowId + опции для navigator.credentials |
| M-FRONT-AUTH-API | `AuthResultResponse` | пользователь + recovery-коды |
| M-FRONT-AUTH-API | `MeResponse` | текущая сессия |
| M-FRONT-AUTH-API | `startRegistration` | Получить опции регистрации |
| M-FRONT-AUTH-API | `verifyRegistration` | Отправить ответ аутентификатора |
| M-FRONT-AUTH-API | `startAuthentication` | Получить опции входа |
| M-FRONT-AUTH-API | `verifyAuthentication` | Отправить подтверждение входа |
| M-FRONT-AUTH-API | `loginWithRecovery` | Вход по коду восстановления |
| M-FRONT-AUTH-API | `fetchMe` | Текущая сессия |
| M-FRONT-AUTH-API | `logout` | Выход |
| M-FRONT-AUTH-API | `startAddCredential` | Опции для второго passkey |
| M-FRONT-AUTH-API | `verifyAddCredential` | Подтверждение второго passkey |
| M-FRONT-AUTH-STORE | `useAuthStore` | Стор аутентификации |
| M-FRONT-AUTH-VIEW | `(компонент)` | экран аутентификации |
| M-FRONT-AUTH-VIEW | `AUTH_FORM` | Форма входа, регистрации и восстановления |
| M-FRONT-AUTH-VIEW | `RECOVERY_CODES` | Показ одноразовых кодов восстановления |
| M-FRONT-CHAT-VIEW | `CHAT_VIEW` | Экран чата и связывание состояния |
| M-FRONT-CHATS-API | `listChats` | Список чатов текущего пользователя |
| M-FRONT-CHATS-API | `getMessages` | История сообщений |
| M-FRONT-CHATS-API | `sendMessageRest` | Отправка сообщения через REST (fallback без сокета) |
| M-FRONT-CHATS-API | `createChat` | Создать чат |
| M-FRONT-CHATS-API | `markChatRead` | Отметить чат прочитанным |
| M-FRONT-CHATS-STORE | `useChatsStore` | Стор чатов |
| M-FRONT-CONNECTION-STORE | `useConnectionStore` | Стор состояния соединения |
| M-FRONT-FORMAT | `formatTime` | Время сообщения ЧЧ:ММ |
| M-FRONT-FORMAT | `formatDateTime` | Полная дата и время |
| M-FRONT-FORMAT | `formatDayLabel` | Заголовок дня («Сегодня», «Вчера», дата) |
| M-FRONT-FORMAT | `pluralizeRu` | Правильная форма слова по числу |
| M-FRONT-HTTP | `ApiError` | Ошибка запроса с HTTP-статусом и сообщением сервера |
| M-FRONT-HTTP | `apiGet` | GET-запрос |
| M-FRONT-HTTP | `apiPost` | POST-запрос |
| M-FRONT-HTTP | `HTTP` | Реализация HTTP-клиента и ApiError |
| M-FRONT-MAIN | `(side effects)` | инициализация Vue-приложения |
| M-FRONT-MESSAGES-LIB | `toChatMessage` | Привести серверное сообщение к модели UI |
| M-FRONT-MESSAGES-LIB | `sortMessages` | Отсортировать по времени создания |
| M-FRONT-MESSAGES-LIB | `upsertMessage` | Вставить/заменить сообщение без дублей |
| M-FRONT-MESSAGES-LIB | `prependMessages` | Добавить более старую страницу истории |
| M-FRONT-MESSAGES-LIB | `markMessageFailed` | Пометить сообщение как недоставленное |
| M-FRONT-MESSAGES-LIB | `UPSERT` | Функция слияния сообщений без дублей |
| M-FRONT-MESSAGES-STORE | `useMessagesStore` | Стор сообщений |
| M-FRONT-MESSAGES-STORE | `ChatMessagesState` | Состояние ленты одного чата |
| M-FRONT-MESSAGES-STORE | `MESSAGES_STORE` | Реализация стора сообщений: загрузка, слияние, отправка |
| M-FRONT-RECOVERY-NOTICE | `RECOVERY_NOTICE` | Модальное уведомление с одноразовым кодом |
| M-FRONT-ROUTER | `router` | Экземпляр Vue Router |
| M-FRONT-SOCKET-CLIENT | `ConnectionStatus` | Состояние WebSocket-соединения для индикатора в UI |
| M-FRONT-SOCKET-CLIENT | `ChatSocket` | Клиент Socket.IO с типизированными событиями |
| M-FRONT-SOCKET-CLIENT | `createChatSocket` | Создать клиент сокета |
| M-FRONT-SOCKET-CLIENT | `SOCKET_CLIENT` | Реализация клиента Socket.IO с таймаутами ack |
| M-FRONT-TYPES | `User` | Пользователь |
| M-FRONT-TYPES | `ChatMember` | Участник чата |
| M-FRONT-TYPES | `ChatLastMessage` | Последнее сообщение чата |
| M-FRONT-TYPES | `ChatSummary` | Элемент списка чатов |
| M-FRONT-TYPES | `ChatDetail` | Карточка чата |
| M-FRONT-TYPES | `Message` | Сообщение с сервера |
| M-FRONT-TYPES | `ChatMessage` | Сообщение в UI (с локальным статусом отправки) |
| M-FRONT-TYPES | `MessagePage` | Страница истории |
| M-FRONT-TYPES | `ChatJoinAck` | Ответ на chat:join |
| M-FRONT-TYPES | `MessageAck` | Ответ на message:send |
| M-FRONT-TYPES | `PresencePayload` | Событие присутствия |
| M-FRONT-TYPES | `SocketEventNames` | Имена WS-событий, зеркало backend common/constants.ts |
| M-FRONT-TYPES | `SendMessageInput` | Payload отправки сообщения |
| M-FRONT-TYPES | `AuthUser` | Авторизованный пользователь |
| M-FRONT-TYPES | `WebAuthnOptionsJSON` | Опции WebAuthn с base64url-строками |
| M-FRONT-TYPES | `AUTH_TYPES` | Типы аутентификации и WebAuthn-опций |
| M-FRONT-USE-CHAT-ROOM | `useChatRoom` | Composable активной комнаты чата |
| M-FRONT-USE-CHAT-ROOM | `USE_CHAT_ROOM` | Реализация composable: соединение, join/leave, подписки и переподключение |
| M-FRONT-USER-MENU | `USER_MENU` | Меню пользователя в шапке |
| M-FRONT-USERS-API | `listUsers` | Получить список пользователей |
| M-FRONT-USERS-STORE | `useUsersStore` | Стор справочника пользователей |
| M-FRONT-WEBAUTHN-LIB | `PasskeyError` | Ошибка сценария passkey с человекочитаемым текстом |
| M-FRONT-WEBAUTHN-LIB | `browserSupportsPasskeys` | Доступен ли WebAuthn в этом браузере |
| M-FRONT-WEBAUTHN-LIB | `createCredential` | Создать passkey (регистрация) |
| M-FRONT-WEBAUTHN-LIB | `getCredential` | Получить подпись passkey (вход) |
| M-FRONT-WEBAUTHN-LIB | `toPasskeyError` | Привести ошибку браузера к PasskeyError |
| M-FRONT-WEBAUTHN-LIB | `PASSKEY_WRAPPER` | Вызовы WebAuthn и маппинг ошибок |
