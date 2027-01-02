import { UserRole } from '@prisma/client';

export interface MessageText {
  title: string;
  body: string;
  // Only payment, dispatch, delivery and disputes (PRD 3.10), because each SMS costs money
  isSms?: boolean;
}

// An SMS holds the title and body. A link, an apostrophe or the naira sign would cut it from 160 characters to 70,
// so these texts use none of them.
export const ORDER_MESSAGES = {
  QUOTE_APPROVED: (ref: string) => ({
    title: `Your quote was approved as order ${ref}`,
    body: 'Please wait until the buyer has paid. We will tell you when you can start.',
  }),
  PAYMENT_RECEIVED: (ref: string) => ({
    title: `We have received your payment for order ${ref}`,
    body: 'We hold the money until our team has checked the delivery.',
    isSms: true,
  }),
  ORDER_PAID: (ref: string) => ({ title: `Order ${ref} has been paid`, body: 'You can start work now.', isSms: true }),
  ORDER_DISPATCHED: (ref: string) => ({
    title: `Order ${ref} is on its way`,
    body: 'Open the order in Amana to follow the delivery.',
    isSms: true,
  }),
  DELIVERY_ATTEMPTED: (ref: string) => ({
    title: `A delivery for order ${ref} did not succeed`,
    body: 'Open the order in Amana to see the delivery or write to us.',
    isSms: true,
  }),
  DELIVERY_COMPLETED: (ref: string) => ({
    title: `Order ${ref} has been delivered`,
    body: 'If anything is missing or wrong, please report it from your order page.',
    isSms: true,
  }),
  DELIVERY_APPROVED: (ref: string) => ({
    title: `We have approved the delivery of order ${ref}`,
    body: 'Our Finance team prepares your payment next.',
    isSms: true,
  }),
  VENDOR_PAID: (ref: string) => ({
    title: `Your payment for order ${ref} has been sent`,
    body: 'It goes to the bank account on your profile.',
    isSms: true,
  }),
  REFUND_SENT: (ref: string) => ({
    title: `A refund for order ${ref} has been sent`,
    body: 'Open the order in Amana to see the amount.',
    isSms: true,
  }),
  ORDER_CANCELLED: (ref: string) => ({ title: `Order ${ref} was cancelled`, body: 'Open the order in Amana to see its details.' }),
  ORDER_STOPPED: (ref: string) => ({ title: `Order ${ref} was cancelled`, body: 'Please do not deliver it.' }),
  DISPUTE_OPENED: (ref: string) => ({
    title: `A problem was reported on order ${ref}`,
    body: 'Amana will review it and contact you.',
    isSms: true,
  }),
  DISPUTE_UPDATED: (ref: string) => ({
    title: `We are looking into the problem on order ${ref}`,
    body: 'We will tell you when there is a decision.',
    isSms: true,
  }),
  DISPUTE_RESOLVED: (ref: string) => ({
    title: `The problem on order ${ref} has been settled`,
    body: 'Open the order in Amana to see its status.',
    isSms: true,
  }),
  DISPUTE_REPLY: (ref: string) => ({ title: `Amana wrote to you about the problem on order ${ref}`, body: 'Open the order to read it and reply.' }),
  ORDER_REPLY: (ref: string) => ({ title: `Amana wrote to you about order ${ref}`, body: 'Open the order to read the message.' }),
} satisfies Record<string, (ref: string) => MessageText>;

export const REQUEST_MESSAGES = {
  QUOTES_READY: (ref: string) => ({
    title: `Quotes for request ${ref} are ready`,
    body: 'Open the request to compare them and choose one.',
  }),
  INVITED_TO_QUOTE: (ref: string) => ({
    title: `You are invited to quote on request ${ref}`,
    body: 'Open Requests to see what is needed and when to reply by.',
  }),
} satisfies Record<string, (ref: string) => MessageText>;

export const VENDOR_MESSAGES = {
  QUOTE_RETURNED: { title: 'Amana sent a quote back to you for changes', body: 'Open the quote to see what to change, then send it again.' },
  VENDOR_APPROVED: { title: 'Your vendor application is approved', body: 'Open your vendor pages and add your bank details, so that we can pay you.' },
  VENDOR_INFO_NEEDED: { title: 'Amana needs something more for your vendor application', body: 'Open your application to see what is missing.' },
} satisfies Record<string, MessageText>;

// Shown in the app only
export const STAFF_MESSAGES = {
  REQUEST_SUBMITTED: { role: UserRole.ADMIN, title: 'New request', body: 'It is ready for review.' },
  QUOTE_RECEIVED: { role: UserRole.ADMIN, title: 'A vendor sent a quote', body: 'Check it before you share it with the buyer.' },
  QUOTE_REJECTED: { role: UserRole.ADMIN, title: 'The buyer rejected a quote', body: 'Their reason is on the request.' },
  QUOTE_CHANGES_ASKED: { role: UserRole.ADMIN, title: 'The buyer asked for changes to a quote', body: 'Read them and send the quote back to the vendor.' },
  REQUEST_CANCELLED: { role: UserRole.ADMIN, title: 'The buyer cancelled their request', body: 'It needs no more work.' },
  BUYER_WROTE: { role: UserRole.ADMIN, title: 'The buyer wrote to us', body: 'Open the conversation to reply.' },
  DISPUTE_OPENED: { role: UserRole.ADMIN, title: 'A dispute was opened', body: 'It needs a first review.' },
  DISPUTE_REPLY: { role: UserRole.ADMIN, title: 'There is a reply on a dispute', body: 'Open the dispute to read it.' },
  REFUND_AGREED: { role: UserRole.FINANCE, title: 'A dispute was settled with a refund', body: 'Make the agreed refund. The vendor is paid only after it.' },
  VENDOR_APPLIED: { role: UserRole.ADMIN, title: 'New vendor application', body: 'It is ready to be checked.' },
  UNEXPECTED_PAYMENT: {
    role: UserRole.FINANCE,
    title: 'A payment arrived for an order that was not waiting for it',
    body: 'The order was paid twice or cancelled first. Check whether to refund it.',
  },
} satisfies Record<string, { role: UserRole; title: string; body: string }>;
