import { LoggerService, Injectable } from '@nestjs/common';
import * as Sentry from '@sentry/node';

@Injectable()
export class AppLogger implements LoggerService {
  log(message: string, context?: string) {
    console.log(`[INFO] [${context || 'App'}] ${message}`);
  }

  error(message: string, trace?: string, context?: string) {
    console.error(`[ERROR] [${context || 'App'}] ${message}`, trace);
    
    // E36: Automatically route all critical application errors to Sentry
    if (process.env.SENTRY_DSN) {
      Sentry.captureMessage(message, 'error');
    }
  }

  warn(message: string, context?: string) {
    console.warn(`[WARN] [${context || 'App'}] ${message}`);
  }

  debug(message: string, context?: string) {
    if (process.env.LOG_LEVEL === 'debug') {
      console.debug(`[DEBUG] [${context || 'App'}] ${message}`);
    }
  }

  verbose(message: string, context?: string) {
    if (process.env.LOG_LEVEL === 'verbose' || process.env.LOG_LEVEL === 'debug') {
      console.trace(`[VERBOSE] [${context || 'App'}] ${message}`);
    }
  }
}