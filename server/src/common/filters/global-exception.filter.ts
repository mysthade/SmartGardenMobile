import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ApiErrorBody, ApiErrorCode } from '@smart-garden/types';
import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request & { requestId?: string }>();
    const requestId = request.requestId ?? randomUUID();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let code: ApiErrorCode = 'INTERNAL_ERROR';
    let message = 'Внутрішня помилка сервера';
    let fieldErrors: Record<string, string[]> | undefined;

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const payload = exception.getResponse();
      if (typeof payload === 'string') {
        message = payload;
      } else if (typeof payload === 'object' && payload !== null) {
        const body = payload as Record<string, unknown>;
        if (typeof body['message'] === 'string') {
          message = body['message'];
        } else if (Array.isArray(body['message'])) {
          message = 'Некоректні дані';
          fieldErrors = { _: body['message'].map(String) };
        }
        if (typeof body['code'] === 'string') {
          code = body['code'] as ApiErrorCode;
        } else {
          code = this.mapStatusToCode(statusCode);
        }
        if (body['fieldErrors'] && typeof body['fieldErrors'] === 'object') {
          fieldErrors = body['fieldErrors'] as Record<string, string[]>;
        }
      } else {
        code = this.mapStatusToCode(statusCode);
      }
    } else if (
      (exception instanceof Prisma.PrismaClientKnownRequestError &&
        ['P2024', 'P2028', 'P1001', 'P1008', 'P1017'].includes(exception.code)) ||
      exception instanceof Prisma.PrismaClientInitializationError
    ) {
      statusCode = HttpStatus.SERVICE_UNAVAILABLE;
      code = 'DATABASE_UNAVAILABLE';
      message = 'Сервіс тимчасово перевантажений. Спробуйте ще раз.';
    }

    if (statusCode >= 500) {
      this.logger.error(
        {
          requestId,
          path: (request.url ?? '').split('?')[0],
          method: request.method,
          err: exception instanceof Error ? exception.message : 'unknown',
        },
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    const body: ApiErrorBody = {
      statusCode,
      code,
      message,
      fieldErrors,
      requestId,
    };

    response.status(statusCode).json(body);
  }

  private mapStatusToCode(status: number): ApiErrorCode {
    switch (status) {
      case 400:
        return 'VALIDATION_ERROR';
      case 401:
        return 'UNAUTHORIZED';
      case 403:
        return 'FORBIDDEN';
      case 404:
        return 'NOT_FOUND';
      case 409:
        return 'CONFLICT';
      case 413:
        return 'PAYLOAD_TOO_LARGE';
      case 415:
        return 'UNSUPPORTED_MEDIA_TYPE';
      case 429:
        return 'RATE_LIMITED';
      case 503:
        return 'DATABASE_UNAVAILABLE';
      default:
        return 'INTERNAL_ERROR';
    }
  }
}
