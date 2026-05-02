import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  HttpException,
  Logger,
} from '@nestjs/common';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import * as Sentry from '@sentry/node';
import { Request } from 'express';

@Injectable()
export class SentryInterceptor implements NestInterceptor {
  private readonly logger = new Logger(SentryInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      catchError((error: unknown) => {
        // Do not alert Sentry for standard expected client errors (400-499)
        if (error instanceof HttpException && error.getStatus() < 500) {
          return throwError(() => error);
        }

        const req = context.switchToHttp().getRequest<Request>();
        
        if (error instanceof Error) {
          this.logger.error(`Unhandled Exception: ${error.message}`, error.stack);
          
          // Only capture to Sentry if the environment has it configured (e.g. Staging/Prod)
          if (process.env.SENTRY_DSN) {
            Sentry.captureException(error, {
              tags: { 
                context: context.getType(),
                alert_priority: (error.message.includes('Payment API') || error.message.includes('Gateway')) ? 'critical' : 'standard',
              },
              extra: {
                handler: context.getHandler()?.name,
                class: context.getClass()?.name,
                path: req?.url,
                method: req?.method,
              },
            });
          }
        } else {
          this.logger.error(`Unknown Error: ${String(error)}`);
        }

        return throwError(() => error);
      }),
    );
  }
}