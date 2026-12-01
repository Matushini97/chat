// START_MODULE_CONTRACT
//   ID: M-BACKEND-USERS-MODULE
//   PURPOSE: Модуль пользователей
//   SCOPE: Регистрация контроллера и сервиса, экспорт сервиса для других модулей
//   DEPENDS: M-BACKEND-USERS-CONTROLLER, M-BACKEND-USERS-SERVICE
//   ROLE: RUNTIME
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   UsersModule — Модуль пользователей
// END_MODULE_MAP

import { Module } from '@nestjs/common'
import { UsersController } from './users.controller'
import { UsersService } from './users.service'

@Module({
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
