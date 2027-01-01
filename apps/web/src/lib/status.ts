import type { RequestStatus, QuoteStatus } from '@amana/core';

type BadgeVariant = 'default' | 'success' | 'warning' | 'error' | 'info' | 'muted';

export function requestStatusVariant(status: string): BadgeVariant {
  switch (status) {
    case 'SUBMITTED':
    case 'UNDER_REVIEW':
      return 'info';
    case 'SOURCING':
      return 'warning';
    case 'QUOTED':
    case 'APPROVED':
    case 'DELIVERED':
    case 'CLOSED':
      return 'success';
    case 'FULFILMENT':
      return 'info';
    case 'DISPUTED':
    case 'CANCELLED':
      return 'error';
    case 'DRAFT':
    default:
      return 'muted';
  }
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
  return labels[status] ?? status;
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
