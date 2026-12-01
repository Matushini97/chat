// START_MODULE_CONTRACT
//   ID: M-BACKEND-CONSTANTS
//   PURPOSE: Общие константы домена и имён WebSocket-событий
//   SCOPE: Константы лимитов, префикс комнаты чата, каталог событий сокета
//   DEPENDS: none
//   ROLE: LIB
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   CHAT_ROOM_PREFIX — Префикс комнаты Socket.IO для чата
//   chatRoom — Имя комнаты для chatId
//   DEFAULT_MESSAGE_PAGE_SIZE — Размер страницы истории по умолчанию
//   MAX_MESSAGE_PAGE_SIZE — Максимальный размер страницы истории
//   SocketEvents — Каталог событий обмена между клиентом и сервером
// END_MODULE_MAP

export const CHAT_ROOM_PREFIX = 'chat'
export const DEFAULT_MESSAGE_PAGE_SIZE = 50
export const MAX_MESSAGE_PAGE_SIZE = 100

export const SocketEvents = {
  // клиент -> сервер
  ChatJoin: 'chat:join',
  ChatLeave: 'chat:leave',
  MessageSend: 'message:send',
  // сервер -> клиент
  ChatJoined: 'chat:joined',
  ChatLeft: 'chat:left',
  MessageNew: 'message:new',
  PresenceUpdate: 'presence:update',
  SocketError: 'socket:error',
} as const

export function chatRoom(chatId: string): string {
  return `${CHAT_ROOM_PREFIX}:${chatId}`
}
