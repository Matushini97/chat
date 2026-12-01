// START_MODULE_CONTRACT
//   ID: M-BACKEND-USERS-SERVICE
//   PURPOSE: Бизнес-логика пользователей: чтение списка/одного и создание
//   SCOPE: Работа через PrismaService, ошибки домена в виде Nest-исключений
//   DEPENDS: M-BACKEND-PRISMA-SERVICE, M-BACKEND-USER-MAPPER
//   ROLE: LIB
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   UsersService — Сервис пользователей

// USERS_SERVICE — Операции чтения и создания пользователей
// END_MODULE_MAP

import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import type { CreateUserDto } from './dto/user.dto'
import type { UserDto } from './dto/user.dto'
import { toUserDto } from './user.mapper'

// START_BLOCK_USERS_SERVICE
@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  /** Список всех пользователей — нужен для выбора «кто я» и добавления в чат. */
  async findAll(): Promise<UserDto[]> {
    const users = await this.prisma.user.findMany({ orderBy: { createdAt: 'asc' } })
    return users.map(toUserDto)
  }

  async findOne(id: string): Promise<UserDto> {
    const user = await this.prisma.user.findUnique({ where: { id } })
    if (!user) {
      throw new NotFoundException(`Пользователь ${id} не найден`)
    }
    return toUserDto(user)
  }

  /**
   * Возвращает существующего пользователя, если username уже занят.
   * Это упрощает UX «вход по имени» без отдельной авторизации.
   */
  async create(dto: CreateUserDto): Promise<UserDto> {
    try {
      const user = await this.prisma.user.create({ data: { username: dto.username } })
      return toUserDto(user)
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(`Пользователь с именем «${dto.username}» уже существует`)
      }
      throw error
    }
  }

  async findOrCreateByUsername(username: string): Promise<UserDto> {
    const existing = await this.prisma.user.findUnique({ where: { username } })
    if (existing) {
      return toUserDto(existing)
    }
    return this.create({ username })
  }

  /** Проверка существования без исключения — используется в валидации участников. */
  async exists(id: string): Promise<boolean> {
    const count = await this.prisma.user.count({ where: { id } })
    return count > 0
  }
}
// END_BLOCK_USERS_SERVICE
