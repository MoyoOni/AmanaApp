import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';
import { map, Observable } from 'rxjs';

import type { AuthUser } from '../../modules/auth/strategies/jwt.strategy';

const HIDDEN = '[contact hidden by Amana]';
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
// Nigerian mobile numbers, such as 0803 123 4567 and +234 (0) 803-123-4567
const PHONE = /(?<!\d)(?:\+?234[ ().-]*0?[ ().-]*|0[ .-]*)[789][ .-]*[01](?:[ .-]*\d){8}(?!\d)/g;

// The records that hold text written by the other side
const WRITTEN_BY_OTHERS: Partial<Record<UserRole, string[]>> = {
  [UserRole.BUYER]: ['quote', 'quotes'],
  [UserRole.VENDOR]: ['request'],
};
const TEXT_FIELDS = ['description', 'subCategory', 'deliveryAddress', 'paymentTerms', 'buyerNotes', 'notes', 'unit', 'fileName'];

export const hideContacts = (text: string) => text.replace(EMAIL, HIDDEN).replace(PHONE, HIDDEN);

function hideIn(value: unknown, records: string[], isOther = false): unknown {
  if (Array.isArray(value)) return value.map((item) => hideIn(item, records, isOther));
  if (typeof value !== 'object' || value === null || value instanceof Date) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, field]) =>
      isOther && typeof field === 'string' && TEXT_FIELDS.includes(key)
        ? [key, hideContacts(field)]
        : [key, hideIn(field, records, isOther || records.includes(key))],
    ),
  );
}

// Buyers and vendors deal through Amana, so neither gets a number or email the other typed into a text field.
// It is hidden on the way out: staff, and the person who wrote it, still see the original.
@Injectable()
export class HideContactsInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler<unknown>): Observable<unknown> {
    const { user } = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const records = user && WRITTEN_BY_OTHERS[user.role];
    return records ? next.handle().pipe(map((result) => hideIn(result, records))) : next.handle();
  }
}
