import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { Observable, throwError } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { LoggingService } from '../logging.service';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  constructor(private readonly logging: LoggingService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context
      .switchToHttp()
      .getRequest<Request & { requestId?: string }>();
    const { method, url } = req;
    const start = Date.now();

    return next.handle().pipe(
      tap(() => {
        const res = context.switchToHttp().getResponse<Response>();
        this.logging.logWithContext('log', 'http_request', {
          method,
          url,
          statusCode: res.statusCode,
          durationMs: Date.now() - start,
          requestId: req.requestId,
        });
      }),
      catchError((err: unknown) => {
        this.logging.logWithContext('warn', 'http_request_error', {
          method,
          url,
          requestId: req.requestId,
          message: err instanceof Error ? err.message : String(err),
          durationMs: Date.now() - start,
        });
        return throwError(() => err);
      }),
    );
  }
}
