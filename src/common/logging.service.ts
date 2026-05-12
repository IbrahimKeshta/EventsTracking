import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class LoggingService {
  private readonly logger = new Logger(LoggingService.name);

  constructor(private readonly config: ConfigService) {}

  log(message: string, context?: string) {
    this.logger.log(message, context);
  }

  error(message: string, trace?: string, context?: string) {
    this.logger.error(message, trace, context);
  }

  warn(message: string, context?: string) {
    this.logger.warn(message, context);
  }

  debug(message: string, context?: string) {
    if (this.config.get<string>('logLevel') === 'debug') {
      this.logger.debug(message, context);
    }
  }

  logWithContext(
    level: 'log' | 'warn' | 'error' | 'debug',
    message: string,
    meta: Record<string, unknown>,
  ) {
    const line = `${message} ${JSON.stringify(meta)}`;
    if (level === 'debug') {
      this.debug(line);
    } else {
      this.logger[level](line, LoggingService.name);
    }
  }
}
