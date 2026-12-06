import {
  ArgumentsHost,
  Catch,
  ConflictException,
  ExceptionFilter,
  HttpException,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Prisma } from '../../../generated/prisma/client';

/**
 * Atrapa todos los errores y responde siempre con el mismo formato:
 * { statusCode, error, message, path, timestamp }.
 * Los errores conocidos de Prisma se traducen a 404/409; el resto da 500
 * sin exponer detalles internos al cliente.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    const httpException = this.toHttpException(exception);
    const status = httpException.getStatus();

    if (status >= 500) {
      this.log5xx(exception, request, status, httpException.message);
    }

    const body = httpException.getResponse();
    const { error, message } =
      typeof body === 'string'
        ? { error: httpException.name, message: body }
        : (body as { error?: string; message: string | string[] });

    response.status(status).json({
      statusCode: status,
      error: error ?? httpException.name,
      message,
      path: request.originalUrl,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Un 5xx lanzado a propósito (ej: 503 porque Mercado Pago no responde) se
   * registra en una línea: quien lo lanzó ya registró la causa con su stack.
   * Un error inesperado (un bug, un error de Prisma no contemplado) se
   * registra con el stack completo.
   */
  private log5xx(
    exception: unknown,
    request: Request,
    status: number,
    message: string,
  ) {
    const route = `${request.method} ${request.originalUrl}`;

    if (exception instanceof HttpException) {
      this.logger.warn(`${route} → ${status}: ${message}`);
      return;
    }

    const prismaCode =
      exception instanceof Prisma.PrismaClientKnownRequestError
        ? ` (Prisma ${exception.code})`
        : '';
    this.logger.error(
      `${route}${prismaCode}`,
      exception instanceof Error ? exception.stack : String(exception),
    );
  }

  private toHttpException(exception: unknown): HttpException {
    if (exception instanceof HttpException) {
      return exception;
    }
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      const prismaException = this.fromPrismaError(exception);
      if (prismaException) return prismaException;
    }
    return new InternalServerErrorException('Error interno del servidor');
  }

  private fromPrismaError(
    error: Prisma.PrismaClientKnownRequestError,
  ): HttpException | undefined {
    switch (error.code) {
      case 'P2002': {
        const target = error.meta?.target;
        const fields = Array.isArray(target)
          ? target.join(', ')
          : typeof target === 'string'
            ? target
            : undefined;
        return new ConflictException(
          `Ya existe un registro con ese valor${fields ? ` en: ${fields}` : ''}`,
        );
      }
      case 'P2025':
        return new NotFoundException('No existe el registro solicitado');
      case 'P2003':
        return new ConflictException(
          'La operación viola una relación con otro registro',
        );
      default:
        return undefined;
    }
  }
}
