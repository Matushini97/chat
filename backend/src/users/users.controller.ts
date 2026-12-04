// START_MODULE_CONTRACT
//   ID: M-BACKEND-USERS-CONTROLLER
//   PURPOSE: REST-эндпоинты пользователей (справочник для выбора участников чата)
//   SCOPE: GET /users, GET /users/:id; создание пользователя перенесено в passkey-регистрацию
//   DEPENDS: M-BACKEND-USERS-SERVICE, M-BACKEND-AUTH-GUARD
//   ROLE: CONTROLLER
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   UsersController — REST-контроллер пользователей
//   USERS_CONTROLLER — REST-эндпоинты пользователей
// END_MODULE_MAP

import { Controller, Get, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common'
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger'
import { UsersService } from './users.service'
import { UserDto } from './dto/user.dto'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'

// START_BLOCK_USERS_CONTROLLER
@ApiTags('users')
@ApiCookieAuth()
@UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'Список пользователей (для выбора участников чата)' })
  findAll(): Promise<UserDto[]> {
    return this.usersService.findAll()
  }

  @Get(':id')
  @ApiOperation({ summary: 'Получить пользователя по id' })
  findOne(@Param('id', new ParseUUIDPipe()) id: string): Promise<UserDto> {
    return this.usersService.findOne(id)
  }
}
// END_BLOCK_USERS_CONTROLLER
