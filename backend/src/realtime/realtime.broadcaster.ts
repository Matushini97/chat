// START_MODULE_CONTRACT
//   ID: M-BACKEND-REALTIME-BROADCASTER
//   PURPOSE: Единая точка рассылки WebSocket-событий из любого слоя приложения
//   SCOPE: Хранит ссылку на Socket.IO Server, публикует message:new и presence:update, считает online
//   DEPENDS: M-BACKEND-REALTIME-TYPES
//   ROLE: LIB
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   RealtimeBroadcaster — Рассылка событий в комнаты чатов
//   BROADCASTER — Реализация рассылки, presence и подсчёта online
// END_MODULE_MAP

import { Injectable, Logger } from '@nestjs/common'
import type { Server } from 'socket.io'
import type { MessageDto } from '../messages/dto/message.dto'
import { SocketEvents, chatRoom } from '../common/constants'
import type { PresencePayload, SocketData } from './realtime.types'

// START_BLOCK_BROADCASTER
/**
 * Контроллеры REST не должны знать про Socket.IO. Шлюз регистрирует сервер
 * через attach(), а REST-слой публикует событие через этот сервис —
 * так одно сообщение доходит до всех клиентов независимо от транспорта отправки.
 */
@Injectable()
export class RealtimeBroadcaster {
  private readonly logger = new Logger(RealtimeBroadcaster.name)
  private server: Server | null = null

  attach(server: Server): void {
    this.server = server
  }

  isReady(): boolean {
    return this.server !== null
  }

  emitNewMessage(chatId: string, message: MessageDto): void {
    if (!this.server) {
      this.logger.warn('Socket.IO сервер не инициализирован — событие message:new не отправлено')
      return
    }
    this.server.to(chatRoom(chatId)).emit(SocketEvents.MessageNew, message)
  }

  emitPresence(chatId: string, payload: PresencePayload): void {
    this.server?.to(chatRoom(chatId)).emit(SocketEvents.PresenceUpdate, payload)
  }

  /** Уникальные id пользователей, у которых есть хотя бы один сокет в комнате. */
  async onlineUserIds(chatId: string): Promise<string[]> {
    if (!this.server) {
      return []
    }
    const sockets = await this.server.in(chatRoom(chatId)).fetchSockets()
    const ids = new Set<string>()
    for (const socket of sockets) {
      const userId = (socket.data as SocketData).userId
      if (userId) {
        ids.add(userId)
      }
    }
    return [...ids]
  }
}
// END_BLOCK_BROADCASTER
