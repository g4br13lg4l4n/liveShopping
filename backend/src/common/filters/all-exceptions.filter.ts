import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

/**
 * Filtro global de errores: uniforma la forma de la respuesta de error y
 * evita filtrar detalles internos (stack traces, mensajes de driver de
 * base de datos) al cliente cuando el error no es una HttpException
 * controlada.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionsFilter');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const isHttpException = exception instanceof HttpException;
    const status = isHttpException
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

    const responseBody = isHttpException ? exception.getResponse() : null;
    const message = isHttpException
      ? (typeof responseBody === 'string'
          ? responseBody
          : ((responseBody as Record<string, unknown>)?.message ?? exception.message))
      : 'Ocurrio un error inesperado. Intenta de nuevo en unos minutos.';

    if (!isHttpException) {
      this.logger.error(
        `${request.method} ${request.url} -> error no controlado`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    response.status(status).json({
      statusCode: status,
      path: request.url,
      timestamp: new Date().toISOString(),
      message,
    });
  }
}
