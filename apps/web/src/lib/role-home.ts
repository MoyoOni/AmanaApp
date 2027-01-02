import { UserRole } from '@amana/core';

export function roleHome(role: string): string {
  if (role === UserRole.VENDOR) return '/vendor/dashboard';
  if (role === UserRole.ADMIN || role === UserRole.FINANCE) return '/admin/dashboard';
  return '/dashboard';
}

// The page to open after sign-in. A link can carry any address, so only pages inside Amana are used.
export function pageAfterLogin(callbackUrl: string | null, role: string): string {
  if (callbackUrl && URL.canParse(callbackUrl, window.location.origin)) {
    const url = new URL(callbackUrl, window.location.origin);
    if (url.origin === window.location.origin) return url.pathname + url.search;
  }
  return roleHome(role);
}
