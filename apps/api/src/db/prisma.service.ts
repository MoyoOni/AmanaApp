import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

// Queries that include a user or vendor would otherwise return these to the client.
// Code that needs them must opt in with `omit: { passwordHash: false }`.
const clientOptions = {
  omit: {
    user: { passwordHash: true, mfaSecret: true },
    vendor: { bankName: true, bankAccountNo: true, bankAccountName: true },
    // Staff notes, and what a buyer told staff about a quote
    request: { internalNotes: true },
    quote: { adminNotes: true, rejectionReason: true, changeRequest: true },
    // Where a file is stored. People open it through a link that expires.
    attachment: { fileUrl: true },
    vendorDocument: { fileUrl: true },
  },
} satisfies Prisma.PrismaClientOptions;

// Only for payouts, staff and the vendor themselves: buyers must pay through escrow
export const WITH_BANK_DETAILS = {
  bankName: false,
  bankAccountNo: false,
  bankAccountName: false,
} satisfies Prisma.VendorOmit;

// Buyers deal with vendors only through Amana, so they never get contact or registration details
export const BUYER_VENDOR_VIEW = {
  select: { id: true, legalName: true },
} satisfies Prisma.VendorDefaultArgs;

// Makes other work on the same order's money wait until this transaction ends
export const lockOrder = (tx: Pick<Prisma.TransactionClient, '$queryRaw'>, orderId: string) =>
  tx.$queryRaw`SELECT 1 FROM "orders" WHERE "id" = ${orderId} FOR UPDATE`;

export const lockVendor = (tx: Pick<Prisma.TransactionClient, '$queryRaw'>, vendorId: string) =>
  tx.$queryRaw`SELECT 1 FROM "vendors" WHERE "id" = ${vendorId} FOR UPDATE`;

@Injectable()
export class PrismaService extends PrismaClient<typeof clientOptions> implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super(clientOptions);
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
