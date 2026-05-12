import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { I18nService } from 'nestjs-i18n';
import { LoggingService } from '../logging.service';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  constructor(
    private readonly logging: LoggingService,
    private readonly i18n: I18nService,
  ) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request & { requestId?: string }>();
    const requestId = request.requestId ?? 'unknown';
    const langHeader = request.headers['accept-language'];
    const lang =
      typeof langHeader === 'string'
        ? langHeader.split(',')[0]?.trim() || 'en'
        : 'en';

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const res = exception.getResponse();
      const message =
        typeof res === 'string'
          ? res
          : (res as { message?: string | string[] }).message;
      const errors =
        typeof res === 'object' && res !== null && 'errors' in res
          ? res.errors
          : undefined;

      const body: Record<string, unknown> = {
        statusCode: status,
        message: Array.isArray(message) ? message.join('; ') : message,
        requestId,
      };
      if (errors !== undefined) {
        body['errors'] = errors;
      }

      if (Number(status) >= 500) {
        this.logging.error(
          `HTTP ${status} ${request.method} ${request.url}`,
          exception.stack,
          HttpExceptionFilter.name,
        );
      }

      return response.status(status).json(body);
    }

    const message = this.i18n.t('errors.internal_error', { lang });
    this.logging.error(
      `Unhandled ${request.method} ${request.url}`,
      exception instanceof Error ? exception.stack : String(exception),
      HttpExceptionFilter.name,
    );

    return response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message,
      requestId,
    });
  }
}
