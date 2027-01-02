import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import type { Request } from 'express';
import { concatMap, Observable } from 'rxjs';

import { PrismaService } from '../../db/prisma.service';
import type { AuthUser } from '../../modules/auth/strategies/jwt.strategy';

const READ_METHODS = ['GET', 'HEAD', 'OPTIONS'];
// These only group routes; the record type comes after them
const GROUPS = ['admin', 'logistics'];

const textField = (value: unknown, key: string): string | undefined => {
  if (typeof value !== 'object' || value === null) return undefined;
  const field: unknown = Reflect.get(value, key);
  return typeof field === 'string' ? field : undefined;
};

// Records who changed what, and when. The body is left out, because it can hold bank details.
@Injectable()
export class ActivityLogInterceptor implements NestInterceptor {
  private readonly logger = new Logger(ActivityLogInterceptor.name);

  constructor(private readonly prisma: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler<unknown>): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request<{ id?: string }> & { user?: AuthUser }>();
    const route: { path: string } = request.route;
    const path = route.path.replace(/^\/api\/v\d+/, '');
    const segment = path.split('/').find((part) => part && !GROUPS.includes(part)) ?? '';
    // Sign-in routes write their own entries
    if (READ_METHODS.includes(request.method) || segment === 'auth' || !request.user) return next.handle();

    const actorId = request.user.id;
    return next.handle().pipe(
      concatMap(async (result) => {
        try {
          await this.prisma.auditLog.create({
            data: {
              actorId,
              action: `${request.method} ${path}`,
              resource: segment.replace(/s$/, '').toUpperCase(),
              resourceId: textField(result, 'id') ?? request.params.id,
              ipAddress: request.ip,
              metadata: { newStatus: textField(request.body, 'status') },
            },
          });
        } catch (error) {
          // The change is already saved, so the person must not be told that it failed
          this.logger.error(`Could not log ${request.method} ${path} by ${actorId}`, error);
        }
        return result;
      }),
    );
  }
}
