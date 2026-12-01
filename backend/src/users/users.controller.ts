// START_MODULE_CONTRACT
//   ID: M-BACKEND-USERS-CONTROLLER
//   PURPOSE: REST-эндпоинты пользователей
//   SCOPE: GET /users, GET /users/:id, POST /users
//   DEPENDS: M-BACKEND-USERS-SERVICE
//   ROLE: CONTROLLER
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   UsersController — REST-контроллер пользователей

// USERS_CONTROLLER — REST-эндпоинты пользователей
// END_MODULE_MAP

import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import { UsersService } from './users.service'
import { CreateUserDto, UserDto } from './dto/user.dto'

// START_BLOCK_USERS_CONTROLLER
@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'Получить список пользователей' })
  findAll(): Promise<UserDto[]> {
    return this.usersService.findAll()
  }

  @Get(':id')
  @ApiOperation({ summary: 'Получить пользователя по id' })
  findOne(@Param('id', new ParseUUIDPipe()) id: string): Promise<UserDto> {
    return this.usersService.findOne(id)
  }

  @Post()
  @ApiOperation({ summary: 'Создать пользователя' })
  create(@Body() dto: CreateUserDto): Promise<UserDto> {
    return this.usersService.create(dto)
  }
}
// END_BLOCK_USERS_CONTROLLER
