import type { RequestStatus, QuoteStatus } from '@amana/core';

// Buyers can change a request until Amana starts to review it
export function canEditRequest(status: string): boolean {
  return status === 'DRAFT' || status === 'SUBMITTED';
}

// Short references that people can read out or type
export const requestRef = ({ number }: { number: number }) => `RQ-${number}`;
export const orderRef = ({ number }: { number: number }) => `AM-${number}`;

// A draft can be saved before it has a description
export function requestTitle(description: string): string {
  if (!description) return 'Untitled draft';
  if (description.length <= 50) return description;
  const cut = description.slice(0, 50);
  // Ends on a whole word where there is one
  return `${cut.slice(0, cut.lastIndexOf(' ') + 1 || 50).trimEnd()}…`;
}

type BadgeVariant = 'default' | 'success' | 'warning' | 'error' | 'info' | 'muted';

export function requestStatusVariant(status: string): BadgeVariant {
  switch (status) {
    case 'SUBMITTED':
    case 'APPLIED':
    case 'UNDER_REVIEW':
      return 'info';
    case 'SOURCING':
      return 'warning';
    case 'QUOTED':
    case 'APPROVED':
    case 'DELIVERED':
    case 'CLOSED':
    case 'PAID':
    case 'IN_ESCROW':
    case 'SETTLED':
    case 'RESOLVED':
      return 'success';
    case 'FULFILMENT':
    case 'IN_FULFILMENT':
    case 'CONFIRMED':
    case 'SENT':
    case 'IN_TRANSIT':
      return 'info';
    case 'PENDING_PAYMENT':
    case 'PENDING':
    case 'PARTIALLY_PAID':
    case 'PENDING_PICKUP':
    case 'RESCHEDULED':
    case 'UNDER_INVESTIGATION':
      return 'warning';
    case 'DISPUTED':
    case 'OPEN':
    case 'SUSPENDED':
    case 'DEACTIVATED':
    case 'CANCELLED':
    case 'REJECTED':
    case 'FAILED':
      return 'error';
    case 'DRAFT':
    default:
      return 'muted';
  }
}

// IN_FULFILMENT becomes "In fulfilment"
export function readableCode(code: string): string {
  const words = code.replace(/_/g, ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function requestStatusLabel(status: string): string {
  const labels: Record<RequestStatus, string> & Record<string, string | undefined> = {
    DRAFT: 'Draft',
    SUBMITTED: 'Submitted',
    UNDER_REVIEW: 'Under Review',
    SOURCING: 'Sourcing',
    QUOTED: 'Quote Ready',
    APPROVED: 'Approved',
    FULFILMENT: 'In Fulfilment',
    DELIVERED: 'Delivered',
    CLOSED: 'Closed',
    DISPUTED: 'Disputed',
    CANCELLED: 'Cancelled',
  };
  return labels[status] ?? readableCode(status);
}

export function quoteStatusVariant(status: QuoteStatus): BadgeVariant {
  switch (status) {
    case 'SENT':
      return 'info';
    case 'APPROVED':
      return 'success';
    case 'REJECTED':
    case 'CANCELLED':
      return 'error';
    case 'EXPIRED':
      return 'muted';
    default:
      return 'default';
  }
}

export function formatNgn(amount: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatBudget(min?: number | null, max?: number | null): string {
  // The API sends null, not undefined, when the buyer gave no budget
  if (min != null && max != null) return `${formatNgn(min)} - ${formatNgn(max)}`;
  if (min != null) return `≥${formatNgn(min)}`;
  if (max != null) return `≤${formatNgn(max)}`;
  return 'Not specified';
}

// Dates are stored as the first moment of the day in UTC
export function formatDate(date: string | Date): string {
  return new Date(date).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos' });
}

export function formatDateTime(date: string | Date): string {
  return new Date(date).toLocaleString('en-NG', {
    day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Lagos',
  });
}

export function categoryLabel(category: string): string {
  const labels: Record<string, string> = {
    CONSTRUCTION: 'Construction',
    AV_SOUND: 'AV & Sound',
    SOLAR_POWER: 'Solar & Power',
    RETAIL_FITOUT: 'Retail Fit-out',
    FMCG_WHOLESALE: 'FMCG Wholesale',
    SME_EQUIPMENT: 'SME Equipment',
    OTHER: 'Other',
  };
  return labels[category] ?? category;
}

export function urgencyLabel(urgency: string): string {
  const labels: Record<string, string> = {
    FLEXIBLE: 'Flexible timeline',
    SOON: 'Needed soon',
    URGENT: 'Urgent',
  };
  return labels[urgency] ?? urgency;
}

// Valid through the whole of its last day, as the API checks it
export function isQuoteOpen({ status, validUntil }: { status: string; validUntil: string | Date }): boolean {
  return status === 'SENT' && new Date(validUntil).getTime() >= new Date().setUTCHours(0, 0, 0, 0);
}
