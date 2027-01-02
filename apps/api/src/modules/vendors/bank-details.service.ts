import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';

import { lockVendor, PrismaService, WITH_BANK_DETAILS } from '../../db/prisma.service';

import type { BankDetailsDto } from './dto/bank-details.dto';

const NO_PROFILE = 'You do not have a vendor profile yet';

@Injectable()
export class BankDetailsService {
  constructor(private readonly prisma: PrismaService) {}

  async getOwn(userId: string) {
    const vendor = await this.prisma.vendor.findUnique({
      where: { userId },
      select: {
        bankName: true,
        bankAccountNo: true,
        bankAccountName: true,
        bankChanges: { select: { confirmedAt: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });
    if (!vendor) throw new NotFoundException(NO_PROFILE);
    const { bankChanges, ...details } = vendor;
    return { ...details, changedAt: bankChanges[0]?.createdAt ?? null, isConfirmed: Boolean(bankChanges[0]?.confirmedAt) };
  }

  async save(userId: string, { password, ...details }: BankDetailsDto) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { passwordHash: true, vendorProfile: { select: { id: true } } },
    });
    if (!user.vendorProfile) throw new NotFoundException(NO_PROFILE);
    if (!(await bcrypt.compare(password, user.passwordHash))) throw new BadRequestException('Your password is not correct');

    const vendorId = user.vendorProfile.id;
    await this.prisma.$transaction(async (tx) => {
      // A payout in progress must finish with the details that Finance saw
      await lockVendor(tx, vendorId);
      const before = await tx.vendor.findUniqueOrThrow({ where: { id: vendorId }, omit: WITH_BANK_DETAILS });
      if (
        before.bankName === details.bankName &&
        before.bankAccountNo === details.bankAccountNo &&
        before.bankAccountName === details.bankAccountName
      ) {
        throw new BadRequestException('These are already your bank details');
      }
      await tx.vendor.update({ where: { id: vendorId }, data: details });
      await tx.vendorBankChange.create({
        data: {
          ...details,
          vendorId,
          previousBankName: before.bankName,
          previousBankAccountNo: before.bankAccountNo,
          changedById: userId,
        },
      });
    });
    return this.getOwn(userId);
  }

  // Only the latest change of each vendor counts
  async getUnconfirmed() {
    const latest = await this.prisma.vendorBankChange.findMany({
      distinct: ['vendorId'],
      orderBy: [{ vendorId: 'asc' }, { createdAt: 'desc' }],
      // The phone from sign-up, which cannot be changed from inside a stolen account
      include: { vendor: { select: { legalName: true, user: { select: { name: true, phone: true } } } } },
    });
    return latest
      .filter(({ confirmedAt }) => !confirmedAt)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map(({ vendor, ...change }) => ({
        id: change.id,
        vendorName: vendor.legalName,
        callName: vendor.user?.name ?? null,
        callPhone: vendor.user?.phone ?? null,
        bankName: change.bankName,
        bankAccountNo: change.bankAccountNo,
        bankAccountName: change.bankAccountName,
        previousBankName: change.previousBankName,
        previousBankAccountNo: change.previousBankAccountNo,
        createdAt: change.createdAt,
      }));
  }

  async confirm(id: string, confirmedById: string) {
    const change = await this.prisma.vendorBankChange.findUnique({ where: { id }, select: { vendorId: true } });
    if (!change) throw new NotFoundException('Bank details not found');

    return this.prisma.$transaction(async (tx) => {
      await lockVendor(tx, change.vendorId);
      const latest = await tx.vendorBankChange.findFirstOrThrow({ where: { vendorId: change.vendorId }, orderBy: { createdAt: 'desc' } });
      if (latest.id !== id) throw new BadRequestException('The vendor has changed these details again. Check the new ones.');
      if (latest.confirmedAt) throw new BadRequestException('These details are already confirmed');
      await tx.vendorBankChange.update({ where: { id }, data: { confirmedById, confirmedAt: new Date() } });
      return { id };
    });
  }
}
