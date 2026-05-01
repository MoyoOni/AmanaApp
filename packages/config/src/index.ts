export const APP_NAME = 'Amana';
export const APP_VERSION = '1.0.0';
export const CURRENCY = 'NGN';
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_UPLOAD_SIZE_MB = 10;
export const ALLOWED_FILE_TYPES = ['image/jpeg', 'image/png', 'application/pdf', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];

// SLA targets (business hours)
export const SLA = {
  REQUEST_TO_FIRST_QUOTE_HOURS: 24,
  QUOTE_VALIDITY_DAYS: 7,
  DISPUTE_FIRST_RESPONSE_HOURS: 4,
  DISPUTE_RESOLUTION_DAYS: 14,
} as const;

// Vendor tier thresholds
export const VENDOR_TIERS = {
  GOLD: { minOrders: 20, minOnTimeRate: 0.95, maxDisputeRate: 0.02 },
  SILVER: { minOrders: 10, minOnTimeRate: 0.88, maxDisputeRate: 0.05 },
  BRONZE: { minOrders: 0, minOnTimeRate: 0, maxDisputeRate: 1 },
} as const;

// JWT
export const JWT_ACCESS_TTL = '15m';
export const JWT_REFRESH_TTL = '7d';

// Agent limits
export const AGENT_DAILY_CASH_LIMIT_NGN = 500_000;
