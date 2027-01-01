import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

// Queries that include a user would otherwise return these to the client.
// Code that needs them must opt in with `omit: { passwordHash: false }`.
const clientOptions = {
  omit: { user: { passwordHash: true, mfaSecret: true } },
} satisfies Prisma.PrismaClientOptions;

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
