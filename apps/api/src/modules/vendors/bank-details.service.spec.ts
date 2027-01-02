import * as bcrypt from 'bcrypt';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import type { PrismaService } from '../../db/prisma.service';

import { BankDetailsService } from './bank-details.service';
import { BankDetailsDto } from './dto/bank-details.dto';

describe('BankDetailsService', () => {
  const prisma = {
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
    user: { findUniqueOrThrow: jest.fn() },
    vendor: { findUnique: jest.fn(), findUniqueOrThrow: jest.fn(), update: jest.fn() },
    vendorBankChange: { create: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), findFirstOrThrow: jest.fn(), update: jest.fn() },
  };
  const service = new BankDetailsService(prisma as unknown as PrismaService);
  const passwordHash = bcrypt.hashSync('right', 1);
  const details = { bankName: 'GTBank', bankAccountNo: '0123456789', bankAccountName: 'Test Vendor Ltd' };

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation((work: (tx: typeof prisma) => unknown) => work(prisma));
    prisma.user.findUniqueOrThrow.mockResolvedValue({ passwordHash, vendorProfile: { id: 'ven-1' } });
    prisma.vendor.findUniqueOrThrow.mockResolvedValue({ bankName: 'Old Bank', bankAccountNo: '1111111111', bankAccountName: 'Test Vendor Ltd' });
    prisma.vendor.findUnique.mockResolvedValue({ ...details, bankChanges: [{ confirmedAt: null, createdAt: new Date() }] });
  });

  describe('saving', () => {
    it("should save the vendor's own details and record the change", async () => {
      await expect(service.save('user-1', { ...details, password: 'right' })).resolves.toMatchObject({ ...details, isConfirmed: false });
      expect(prisma.vendor.update).toHaveBeenCalledWith({ where: { id: 'ven-1' }, data: details });
      expect(prisma.vendorBankChange.create).toHaveBeenCalledWith({
        data: { ...details, vendorId: 'ven-1', previousBankName: 'Old Bank', previousBankAccountNo: '1111111111', changedById: 'user-1' },
      });
    });

    it('should refuse a wrong password', async () => {
      await expect(service.save('user-1', { ...details, password: 'wrong' })).rejects.toThrow('password is not correct');
      expect(prisma.vendor.update).not.toHaveBeenCalled();
    });

    it('should refuse someone without a vendor profile', async () => {
      prisma.user.findUniqueOrThrow.mockResolvedValue({ passwordHash, vendorProfile: null });
      await expect(service.save('user-1', { ...details, password: 'right' })).rejects.toThrow('vendor profile');
    });

    it('should not ask Finance again when nothing changed', async () => {
      prisma.vendor.findUniqueOrThrow.mockResolvedValue(details);
      await expect(service.save('user-1', { ...details, password: 'right' })).rejects.toThrow('already your bank details');
      expect(prisma.vendorBankChange.create).not.toHaveBeenCalled();
    });

    it.each([
      ['0123456789', true],
      ['012 345 6789', true],
      ['012345678', false],
      ['01234567890', false],
      ['01234x6789', false],
    ])('should check account number %s', (bankAccountNo, isValid) => {
      const dto = plainToInstance(BankDetailsDto, { ...details, bankAccountNo, password: 'right' });
      expect(validateSync(dto)).toHaveLength(isValid ? 0 : 1);
    });
  });

  describe('confirming', () => {
    beforeEach(() => prisma.vendorBankChange.findUnique.mockResolvedValue({ vendorId: 'ven-1' }));

    it('should record who confirmed the latest change', async () => {
      prisma.vendorBankChange.findFirstOrThrow.mockResolvedValue({ id: 'chg-1', confirmedAt: null });
      await service.confirm('chg-1', 'finance-1');
      expect(prisma.vendorBankChange.update).toHaveBeenCalledWith({
        where: { id: 'chg-1' },
        data: { confirmedById: 'finance-1', confirmedAt: expect.any(Date) },
      });
    });

    it.each([
      ['was changed again', { id: 'chg-2', confirmedAt: null }, 'changed these details again'],
      ['is already confirmed', { id: 'chg-1', confirmedAt: new Date() }, 'already confirmed'],
    ])('should refuse a change that %s', async (_name, latest, reason) => {
      prisma.vendorBankChange.findFirstOrThrow.mockResolvedValue(latest);
      await expect(service.confirm('chg-1', 'finance-1')).rejects.toThrow(reason);
      expect(prisma.vendorBankChange.update).not.toHaveBeenCalled();
    });

    it('should list only the unconfirmed ones, with the phone number from sign-up', async () => {
      const vendor = { legalName: 'Test Vendor Ltd', user: { name: 'Ada', phone: '+2348031234567' } };
      prisma.vendorBankChange.findMany.mockResolvedValue([
        { id: 'chg-1', ...details, confirmedAt: null, createdAt: new Date(), vendor },
        { id: 'chg-2', ...details, confirmedAt: new Date(), createdAt: new Date(), vendor },
      ]);
      const list = await service.getUnconfirmed();
      expect(list).toEqual([expect.objectContaining({ id: 'chg-1', callName: 'Ada', callPhone: '+2348031234567' })]);
    });
  });
});
