// User roles — matches RBAC in PRD §3.1
export enum UserRole {
  BUYER = 'BUYER',
  VENDOR = 'VENDOR',
  AGENT = 'AGENT',
  ADMIN = 'ADMIN',
  FINANCE = 'FINANCE',
}

// Request lifecycle — matches PRD §3.2
export enum RequestStatus {
  DRAFT = 'DRAFT',
  SUBMITTED = 'SUBMITTED',
  UNDER_REVIEW = 'UNDER_REVIEW',
  SOURCING = 'SOURCING',
  QUOTED = 'QUOTED',
  APPROVED = 'APPROVED',
  FULFILMENT = 'FULFILMENT',
  DELIVERED = 'DELIVERED',
  CLOSED = 'CLOSED',
  DISPUTED = 'DISPUTED',
  CANCELLED = 'CANCELLED',
}

// Quote lifecycle
export enum QuoteStatus {
  DRAFT = 'DRAFT',
  SENT = 'SENT',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  EXPIRED = 'EXPIRED',
  CANCELLED = 'CANCELLED',
}

// Order lifecycle
export enum OrderStatus {
  CONFIRMED = 'CONFIRMED',
  PENDING_PAYMENT = 'PENDING_PAYMENT',
  PAID = 'PAID',
  IN_FULFILMENT = 'IN_FULFILMENT',
  DELIVERED = 'DELIVERED',
  CLOSED = 'CLOSED',
  DISPUTED = 'DISPUTED',
  CANCELLED = 'CANCELLED',
  REFUNDED = 'REFUNDED',
}

// A quote in any other status is final and can no longer change
export const OPEN_QUOTE_STATUSES = [QuoteStatus.DRAFT, QuoteStatus.SENT] as const;

// A buyer approves one quote per request, so a request that is already decided takes no more approvals
export const QUOTE_APPROVAL_REQUEST_STATUSES = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'SOURCING',
  'QUOTED',
] as const satisfies readonly (keyof typeof RequestStatus)[];

// The steps staff can pick by hand. Sourcing and Quoted follow from the review, the invitations and the shared quotes,
// and from Approved on the request follows its order.
export const REQUEST_STAFF_STEPS = {
  DRAFT: [],
  SUBMITTED: ['UNDER_REVIEW', 'CANCELLED'],
  UNDER_REVIEW: ['CANCELLED'],
  SOURCING: ['CANCELLED'],
  QUOTED: ['CANCELLED'],
  APPROVED: [],
  FULFILMENT: [],
  DELIVERED: [],
  CLOSED: [],
  DISPUTED: [],
  CANCELLED: [],
} as const satisfies Record<keyof typeof RequestStatus, readonly (keyof typeof RequestStatus)[]>;

// Only the vendor sends a quote, only the buyer approves one, and quotes expire by themselves.
// Back to draft returns a quote to the vendor for changes.
export const QUOTE_STAFF_STEPS = {
  DRAFT: ['CANCELLED'],
  SENT: ['DRAFT', 'REJECTED', 'CANCELLED'],
  APPROVED: [],
  REJECTED: [],
  EXPIRED: [],
  CANCELLED: [],
} as const satisfies Record<keyof typeof QuoteStatus, readonly (keyof typeof QuoteStatus)[]>;

// The only steps an order can take. Delivery allows a payout, so steps must not be skipped.
export const ORDER_STATUS_TRANSITIONS = {
  CONFIRMED: ['PENDING_PAYMENT', 'CANCELLED'],
  PENDING_PAYMENT: ['PAID', 'CANCELLED'],
  PAID: ['IN_FULFILMENT', 'DISPUTED', 'CANCELLED'],
  IN_FULFILMENT: ['DELIVERED', 'DISPUTED', 'CANCELLED'],
  DELIVERED: ['CLOSED', 'DISPUTED', 'REFUNDED'],
  DISPUTED: ['PAID', 'IN_FULFILMENT', 'DELIVERED'],
  CLOSED: ['REFUNDED'],
  CANCELLED: [],
  REFUNDED: [],
} as const satisfies Record<keyof typeof OrderStatus, readonly (keyof typeof OrderStatus)[]>;

// These steps need more than a new status: proof of delivery, the payment to the vendor, a full refund, and a dispute
// that is opened or settled.
// A closed order's money has already left, so nobody can mark it as refunded by hand either.
const CHECKED_ORDER_STEPS: Partial<Record<keyof typeof OrderStatus, readonly (keyof typeof OrderStatus)[]>> = {
  PAID: ['DISPUTED'],
  IN_FULFILMENT: ['DELIVERED', 'DISPUTED'],
  DELIVERED: ['CLOSED', 'DISPUTED', 'REFUNDED'],
  DISPUTED: ['PAID', 'IN_FULFILMENT', 'DELIVERED'],
  CLOSED: ['REFUNDED'],
};

// The steps staff may choose from a list
export const orderStatusesByHand = (status: keyof typeof OrderStatus): (keyof typeof OrderStatus)[] =>
  ORDER_STATUS_TRANSITIONS[status].filter((next) => !CHECKED_ORDER_STEPS[status]?.includes(next));

// An order exists once the buyer approves a quote, but work on it starts only after payment
export const UNPAID_ORDER_STATUSES = ['CONFIRMED', 'PENDING_PAYMENT'] as const satisfies readonly (keyof typeof OrderStatus)[];

// From payment until the vendor is paid, Amana holds the money and can settle a dispute with it
export const DISPUTABLE_ORDER_STATUSES = ['PAID', 'IN_FULFILMENT', 'DELIVERED'] as const satisfies readonly (keyof typeof OrderStatus)[];

// What the buyer sees on the request once its order moves on. Other order steps leave it as it is.
export const REQUEST_STATUS_FOR_ORDER: Partial<Record<keyof typeof OrderStatus, keyof typeof RequestStatus>> = {
  IN_FULFILMENT: 'FULFILMENT',
  DELIVERED: 'DELIVERED',
  CLOSED: 'CLOSED',
  DISPUTED: 'DISPUTED',
  CANCELLED: 'CANCELLED',
  REFUNDED: 'CLOSED',
};

// Shipment lifecycle
export enum ShipmentStatus {
  PENDING_PICKUP = 'PENDING_PICKUP',
  IN_TRANSIT = 'IN_TRANSIT',
  DELIVERED = 'DELIVERED',
  FAILED = 'FAILED',
  RESCHEDULED = 'RESCHEDULED',
}

// Escrow / payment lifecycle
export enum PaymentStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
  PARTIALLY_PAID = 'PARTIALLY_PAID',
  IN_ESCROW = 'IN_ESCROW',
  SETTLED = 'SETTLED',
  REFUNDED = 'REFUNDED',
  FAILED = 'FAILED',
}

// Refund lifecycle
export enum RefundStatus {
  PENDING = 'PENDING',
  PROCESSED = 'PROCESSED',
  FAILED = 'FAILED',
}

// Vendor vetting lifecycle
export enum VendorStatus {
  APPLIED = 'APPLIED',
  UNDER_REVIEW = 'UNDER_REVIEW',
  APPROVED = 'APPROVED',
  SUSPENDED = 'SUSPENDED',
  DEACTIVATED = 'DEACTIVATED',
}

// A vendor is approved only once all of these are confirmed by staff
export enum VendorCheckKind {
  CAC_NUMBER = 'CAC_NUMBER',
  TAX_NUMBER = 'TAX_NUMBER',
  CONTACT_PHONED = 'CONTACT_PHONED',
  REFERENCES = 'REFERENCES',
}

export const VENDOR_DOCUMENTS = {
  CAC_CERTIFICATE: { name: 'CAC certificate', isRequired: true },
  CONTACT_ID: { name: 'ID of the contact person', isRequired: true },
  LICENCE: { name: 'Licence or certification', isRequired: false },
  INSURANCE: { name: 'Insurance', isRequired: false },
  OTHER: { name: 'Other document', isRequired: false },
} as const;
export type VendorDocumentKind = keyof typeof VENDOR_DOCUMENTS;
export const VENDOR_DOCUMENT_KINDS = ['CAC_CERTIFICATE', 'CONTACT_ID', 'LICENCE', 'INSURANCE', 'OTHER'] as const satisfies readonly VendorDocumentKind[];

// Before the decision the applicant can still change their details
export const OPEN_VENDOR_STATUSES = ['APPLIED', 'UNDER_REVIEW'] as const satisfies readonly (keyof typeof VendorStatus)[];

// Vendor performance tier
export enum VendorTier {
  BRONZE = 'BRONZE',
  SILVER = 'SILVER',
  GOLD = 'GOLD',
}

// Dispute lifecycle
export enum DisputeStatus {
  OPEN = 'OPEN',
  UNDER_INVESTIGATION = 'UNDER_INVESTIGATION',
  RESOLVED = 'RESOLVED',
  CLOSED = 'CLOSED',
}

// While a dispute has one of these, its order and money are held
export const OPEN_DISPUTE_STATUSES = ['OPEN', 'UNDER_INVESTIGATION'] as const satisfies readonly (keyof typeof DisputeStatus)[];

export enum DisputeOutcome {
  REPLACED = 'REPLACED',
  PARTIAL_REFUND = 'PARTIAL_REFUND',
  FULL_REFUND = 'FULL_REFUND',
  NO_FAULT = 'NO_FAULT',
}

export enum DisputeType {
  NON_DELIVERY = 'NON_DELIVERY',
  PARTIAL_DELIVERY = 'PARTIAL_DELIVERY',
  QUALITY_ISSUE = 'QUALITY_ISSUE',
  WRONG_ITEMS = 'WRONG_ITEMS',
  DAMAGED_GOODS = 'DAMAGED_GOODS',
  OTHER = 'OTHER',
}

export enum DisputeSeverity {
  MINOR = 'MINOR',
  MAJOR = 'MAJOR',
  CRITICAL = 'CRITICAL',
}

// Procurement category
export enum ProcurementCategory {
  CONSTRUCTION = 'CONSTRUCTION',
  AV_SOUND = 'AV_SOUND',
  SOLAR_POWER = 'SOLAR_POWER',
  RETAIL_FITOUT = 'RETAIL_FITOUT',
  FMCG_WHOLESALE = 'FMCG_WHOLESALE',
  SME_EQUIPMENT = 'SME_EQUIPMENT',
  OTHER = 'OTHER',
}

// What staff confirm before vendors are asked to quote (Runbook 3.1)
export enum RequestCheck {
  UNITS_AND_QUANTITIES = 'UNITS_AND_QUANTITIES',
  SPECIFICATIONS = 'SPECIFICATIONS',
  NOTHING_MISSING = 'NOTHING_MISSING',
}

// Once quotes are with the buyer, the list they were priced from stays as it is
export const REQUEST_REVIEW_STATUSES = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'SOURCING',
] as const satisfies readonly (keyof typeof RequestStatus)[];

// Optional extras a buyer can ask for with a bundle
export enum BundleAddOn {
  INSTALLATION = 'INSTALLATION',
  TRAINING = 'TRAINING',
  MAINTENANCE = 'MAINTENANCE',
}

// From the smallest to the largest
export const BUNDLE_TIERS = ['Basic', 'Standard', 'Pro'] as const;

// Urgency
export enum RequestUrgency {
  FLEXIBLE = 'FLEXIBLE',
  SOON = 'SOON',
  URGENT = 'URGENT',
}

// Notification channels
export enum NotificationChannel {
  IN_APP = 'IN_APP',
  EMAIL = 'EMAIL',
  SMS = 'SMS',
}

export enum NotificationEvent {
  QUOTE_AVAILABLE = 'QUOTE_AVAILABLE',
  PAYMENT_RECEIVED = 'PAYMENT_RECEIVED',
  ORDER_CONFIRMED = 'ORDER_CONFIRMED',
  ORDER_DISPATCHED = 'ORDER_DISPATCHED',
  ORDER_DELIVERED = 'ORDER_DELIVERED',
  DISPUTE_OPENED = 'DISPUTE_OPENED',
  DISPUTE_UPDATED = 'DISPUTE_UPDATED',
  DISPUTE_RESOLVED = 'DISPUTE_RESOLVED',
  VENDOR_APPROVED = 'VENDOR_APPROVED',
  AGENT_RECEIPT = 'AGENT_RECEIPT',
}
