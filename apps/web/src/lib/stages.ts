// The four steps every project goes through, as the buyer sees them
export const STAGES = ['Sent', 'Quoted', 'Paid', 'Delivered'] as const;

export type StageTone = 'needs-you' | 'active' | 'waiting' | 'stopped';

export interface Stage {
  // One word, large enough to read at a glance
  mark: string;
  tone: StageTone;
  // How many of STAGES are finished
  done: number;
}

const REQUEST_STAGES: Record<string, Stage> = {
  DRAFT: { mark: 'Draft', tone: 'waiting', done: 0 },
  SUBMITTED: { mark: 'Sent', tone: 'waiting', done: 1 },
  UNDER_REVIEW: { mark: 'Review', tone: 'waiting', done: 1 },
  SOURCING: { mark: 'Sourcing', tone: 'waiting', done: 1 },
  QUOTED: { mark: 'Quoted', tone: 'active', done: 2 },
  APPROVED: { mark: 'Approved', tone: 'active', done: 2 },
  FULFILMENT: { mark: 'Active', tone: 'active', done: 3 },
  DELIVERED: { mark: 'Delivered', tone: 'active', done: 4 },
  CLOSED: { mark: 'Done', tone: 'active', done: 4 },
  DISPUTED: { mark: 'Dispute', tone: 'needs-you', done: 3 },
  CANCELLED: { mark: 'Cancelled', tone: 'stopped', done: 0 },
};

const ORDER_STAGES: Record<string, Stage> = {
  CONFIRMED: { mark: 'Pay', tone: 'needs-you', done: 2 },
  PENDING_PAYMENT: { mark: 'Pay', tone: 'needs-you', done: 2 },
  PAID: { mark: 'Paid', tone: 'active', done: 3 },
  IN_FULFILMENT: { mark: 'Active', tone: 'active', done: 3 },
  DELIVERED: { mark: 'Delivered', tone: 'active', done: 4 },
  CLOSED: { mark: 'Done', tone: 'active', done: 4 },
  DISPUTED: { mark: 'Dispute', tone: 'needs-you', done: 3 },
  CANCELLED: { mark: 'Cancelled', tone: 'stopped', done: 0 },
  REFUNDED: { mark: 'Refunded', tone: 'stopped', done: 0 },
};

// The same order, from the vendor's side: a paid order is theirs to start
const VENDOR_ORDER_STAGES: Record<string, Stage> = {
  ...ORDER_STAGES,
  CONFIRMED: { mark: 'Unpaid', tone: 'waiting', done: 2 },
  PENDING_PAYMENT: { mark: 'Unpaid', tone: 'waiting', done: 2 },
  PAID: { mark: 'Start', tone: 'needs-you', done: 3 },
};

const unknown = (): Stage => ({ mark: 'Open', tone: 'waiting', done: 1 });

export const requestStage = (status: string): Stage => REQUEST_STAGES[status] ?? unknown();

export const orderStage = (status: string, viewer: 'buyer' | 'vendor' = 'buyer'): Stage =>
  (viewer === 'vendor' ? VENDOR_ORDER_STAGES : ORDER_STAGES)[status] ?? unknown();
