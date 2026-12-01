// START_MODULE_CONTRACT
//   ID: M-BACKEND-REALTIME-BUS-MODULE
//   PURPOSE: Global-модуль шины событий реального времени
//   SCOPE: Предоставляет RealtimeBroadcaster всем слоям без циклических импортов модулей
//   DEPENDS: M-BACKEND-REALTIME-BROADCASTER
//   ROLE: RUNTIME
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   RealtimeBusModule — Global-модуль рассылки WebSocket-событий
// END_MODULE_MAP

import { Global, Module } from '@nestjs/common'
import { RealtimeBroadcaster } from './realtime.broadcaster'

/**
 * Шлюз и REST-контроллеры нуждаются в одном и том же брокере, но зависят друг от друга
 * в обратном направлении. Вынесение брокера в global-модуль разрывает цикл:
 * MessagesModule не импортирует RealtimeModule, а получает брокер из DI.
 */
@Global()
@Module({
  providers: [RealtimeBroadcaster],
  exports: [RealtimeBroadcaster],
})
export class RealtimeBusModule {}
