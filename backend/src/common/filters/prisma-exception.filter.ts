// START_MODULE_CONTRACT
//   ID: M-BACKEND-PRISMA-FILTER
//   PURPOSE: Переводит ошибки Prisma в корректные HTTP-ответы вместо 500
//   SCOPE: Обработка известных кодов Prisma; необработанные ошибки уходят дальше по цепочке
//   DEPENDS: none
//   ROLE: LIB
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   PrismaExceptionFilter — ExceptionFilter для PrismaClientKnownRequestError
// FILTER — Маппинг кодов Prisma в HTTP-статусы
// END_MODULE_MAP

import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus, Logger } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import type { Response } from 'express'

const STATUS_BY_CODE: Record<string, { status: number; message: string }> = {
  P2002: { status: HttpStatus.CONFLICT, message: 'Запись с такими данными уже существует' },
  P2003: { status: HttpStatus.BAD_REQUEST, message: 'Ссылка на несуществующую запись' },
  P2025: { status: HttpStatus.NOT_FOUND, message: 'Запись не найдена' },
  P2014: { status: HttpStatus.BAD_REQUEST, message: 'Нарушена связь между записями' },
}

// START_BLOCK_FILTER
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name)

  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>()
    const mapped = STATUS_BY_CODE[exception.code]

    if (!mapped) {
      this.logger.error(`Необработанная ошибка Prisma ${exception.code}: ${exception.message}`)
      response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        message: 'Внутренняя ошибка базы данных',
        error: 'Internal Server Error',
      })
      return
    }

    this.logger.warn(`Prisma ${exception.code} -> ${mapped.status}: ${mapped.message}`)
    response.status(mapped.status).json({
      statusCode: mapped.status,
      message: mapped.message,
      error: mapped.status === HttpStatus.CONFLICT ? 'Conflict' : 'Bad Request',
    })
  }
}
// END_BLOCK_FILTER
