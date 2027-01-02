import { type Prisma, UserRole } from '@prisma/client';

import type { AuthUser } from '../auth/strategies/jwt.strategy';

// The disputes someone may see: staff all of them, a buyer or vendor those on their own orders
export function disputesOf({ id, role }: Pick<AuthUser, 'id' | 'role'>): Prisma.DisputeWhereInput {
  if (role === UserRole.ADMIN || role === UserRole.FINANCE) return {};
  return { order: ordersOf({ id, role }) };
}

export function ordersOf({ id, role }: Pick<AuthUser, 'id' | 'role'>): Prisma.OrderWhereInput {
  if (role === UserRole.ADMIN || role === UserRole.FINANCE) return {};
  return role === UserRole.VENDOR ? { quote: { vendor: { userId: id } } } : { buyerId: id };
}
