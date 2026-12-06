import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Observable } from 'rxjs';

/**
 * Registra cada request como "GET /products?page=2 200 - 12ms".
 * Lee el status cuando la respuesta termina de enviarse, así refleja
 * también los códigos que asigna el filtro de excepciones.
 */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const startedAt = Date.now();

    response.once('finish', () => {
      const { statusCode } = response;
      const message = `${request.method} ${request.originalUrl} ${statusCode} - ${Date.now() - startedAt}ms`;

      if (statusCode >= 500) this.logger.error(message);
      else if (statusCode >= 400) this.logger.warn(message);
      else this.logger.log(message);
    });

    return next.handle();
  }
}
