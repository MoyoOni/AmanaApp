import { UserRole } from '@amana/core';

export function roleHome(role: string): string {
  if (role === UserRole.VENDOR) return '/vendor/dashboard';
  if (role === UserRole.ADMIN || role === UserRole.FINANCE) return '/admin/dashboard';
  return '/dashboard';
}
