import { Test } from '@nestjs/testing';
import { Prisma, UserRole } from '@prisma/client';

import { PrismaService } from '../../db/prisma.service';
import { StorageService } from '../files/storage.service';
import { NotificationsService } from '../notifications/notifications.service';

import { ApplicationService } from './application.service';
import { VettingService } from './vetting.service';

describe('vendor applications', () => {
  const prisma = {
    $transaction: jest.fn(),
    vendor: { count: jest.fn(), create: jest.fn(), findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
    vendorCheck: { count: jest.fn(), createMany: jest.fn(), deleteMany: jest.fn() },
    vendorDocument: { create: jest.fn(), delete: jest.fn(), findFirst: jest.fn(), findMany: jest.fn() },
  };
  const storage = { save: jest.fn(), remove: jest.fn(), createLink: jest.fn() };
  const notifications = { tellVendor: jest.fn(), tellStaffAboutVendor: jest.fn() };
  const details = {
    legalName: 'Eko Power Ltd', cacNumber: 'RC123456', tin: '12345678', contactName: 'Ada', contactEmail: 'ada@eko.test', phone: '+2348021111111',
    categories: ['SOLAR_POWER' as const], regions: ['Lagos'], references: 'Mr Bello 0803, Mrs Obi 0805',
  };
  const required = [{ label: 'CAC_CERTIFICATE' }, { label: 'CONTACT_ID' }];
  const pdf = { originalname: 'cac.pdf', buffer: Buffer.from('%PDF-1.7'), size: 8 };
  let applications: ApplicationService;
  let vetting: VettingService;

  beforeEach(async () => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation((work: (tx: typeof prisma) => unknown) => work(prisma));
    prisma.vendor.updateMany.mockResolvedValue({ count: 1 });
    const moduleRef = await Test.createTestingModule({
      providers: [
        ApplicationService,
        VettingService,
        { provide: PrismaService, useValue: prisma },
        { provide: StorageService, useValue: storage },
        { provide: NotificationsService, useValue: notifications },
      ],
    }).compile();
    applications = moduleRef.get(ApplicationService);
    vetting = moduleRef.get(VettingService);
  });

  describe('the applicant', () => {
    it('should save a first application as their own', async () => {
      prisma.vendor.findUnique.mockResolvedValue(null);
      await applications.save('user-1', details);
      const { phone, ...rest } = details;
      expect(prisma.vendor.create).toHaveBeenCalledWith({ data: { ...rest, contactPhone: phone, userId: 'user-1' } });
    });

    it('should have staff check again after a change', async () => {
      prisma.vendor.findUnique.mockResolvedValue({ id: 'ven-1', status: 'UNDER_REVIEW' });
      await applications.save('user-1', details);
      expect(prisma.vendorCheck.deleteMany).toHaveBeenCalledWith({ where: { vendorId: 'ven-1' } });
    });

    it('should not change details after the decision, even one made at the same moment', async () => {
      prisma.vendor.findUnique.mockResolvedValue({ id: 'ven-1', status: 'APPROVED', documents: required });
      await expect(applications.save('user-1', details)).rejects.toThrow('already decided');
      await expect(applications.submit('user-1')).rejects.toThrow('already decided');
      prisma.vendor.findUnique.mockResolvedValue({ id: 'ven-1', status: 'APPLIED' });
      prisma.vendor.updateMany.mockResolvedValue({ count: 0 });
      await expect(applications.save('user-1', details)).rejects.toThrow('already decided');
      expect(prisma.vendorCheck.deleteMany).not.toHaveBeenCalled();
    });

    it('should explain a CAC number that is already used', async () => {
      prisma.vendor.findUnique.mockResolvedValue(null);
      prisma.vendor.create.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('Unique', { code: 'P2002', clientVersion: '6' }));
      await expect(applications.save('user-1', details)).rejects.toThrow('CAC number has already applied');
    });

    it('should send it to staff only with the required documents', async () => {
      const vendor = { id: 'ven-1', legalName: 'Eko Power Ltd', status: 'APPLIED' };
      prisma.vendor.findUnique.mockResolvedValue({ ...vendor, documents: [{ label: 'CAC_CERTIFICATE' }] });
      await expect(applications.submit('user-1')).rejects.toThrow('ID of the contact person');
      expect(notifications.tellStaffAboutVendor).not.toHaveBeenCalled();

      prisma.vendor.findUnique.mockResolvedValue({ ...vendor, documents: required });
      await applications.submit('user-1');
      expect(prisma.vendor.update).toHaveBeenCalledWith({ where: { id: 'ven-1' }, data: { submittedAt: expect.any(Date), vettingNote: null } });
      expect(notifications.tellStaffAboutVendor).toHaveBeenCalledWith(prisma, 'ven-1', 'Eko Power Ltd');
    });

    it('should keep a document in private storage', async () => {
      prisma.vendor.findUnique.mockResolvedValue({ id: 'ven-1', status: 'APPLIED', documents: [] });
      await applications.addDocument('user-1', 'CAC_CERTIFICATE', pdf);
      expect(storage.save).toHaveBeenCalledWith(expect.stringMatching(/^vendors\/ven-1\/[\w-]{36}\.pdf$/), pdf.buffer, 'application/pdf');
      expect(prisma.vendorDocument.create.mock.calls[0][0].data).toMatchObject({ vendorId: 'ven-1', label: 'CAC_CERTIFICATE', fileName: 'cac.pdf' });
    });

    it.each([
      ['no file', undefined, 'choose a file'],
      ['a text file', { ...pdf, originalname: 'cac.txt', buffer: Buffer.from('hello') }, 'PDF, JPG or PNG'],
      ['a page named as a PDF', { ...pdf, buffer: Buffer.from('<html>') }, 'PDF, JPG or PNG'],
    ])('should refuse %s', async (_case, file, message) => {
      prisma.vendor.findUnique.mockResolvedValue({ id: 'ven-1', status: 'APPLIED', documents: [] });
      await expect(applications.addDocument('user-1', 'CAC_CERTIFICATE', file)).rejects.toThrow(message);
      expect(storage.save).not.toHaveBeenCalled();
    });

    it('should remove a document only before the decision, and open only their own', async () => {
      prisma.vendorDocument.findFirst.mockResolvedValueOnce({ fileUrl: 'key', vendor: { status: 'APPROVED' } });
      await expect(applications.removeDocument('user-1', 'doc-1')).rejects.toThrow('already decided');
      expect(storage.remove).not.toHaveBeenCalled();
      prisma.vendorDocument.findFirst.mockResolvedValueOnce({ fileUrl: 'key', vendorId: 'ven-1', vendor: { status: 'APPLIED' } });
      await applications.removeDocument('user-1', 'doc-1');
      expect(storage.remove).toHaveBeenCalledWith('key');
      expect(prisma.vendorCheck.deleteMany).toHaveBeenCalledWith({ where: { vendorId: 'ven-1' } });

      prisma.vendorDocument.findFirst.mockResolvedValue(null);
      await expect(applications.createLink('doc-1', { id: 'user-2', email: '', role: UserRole.BUYER })).rejects.toThrow('not found');
      expect(prisma.vendorDocument.findFirst.mock.calls[2][0].where).toEqual({ id: 'doc-1', vendor: { userId: 'user-2' } });
      await expect(applications.createLink('doc-1', { id: 'admin-1', email: '', role: UserRole.ADMIN })).rejects.toThrow('not found');
      expect(prisma.vendorDocument.findFirst.mock.calls[3][0].where).toEqual({ id: 'doc-1' });
    });
  });

  describe('staff', () => {
    it.each([
      ['a document is missing', [{ label: 'CONTACT_ID' }], 4, 'Missing: CAC certificate'],
      ['a check is not done', required, 3, 'Finish the checks'],
    ])('should not be ready for approval when %s', async (_case, documents, checks, message) => {
      prisma.vendorDocument.findMany.mockResolvedValue(documents);
      prisma.vendorCheck.count.mockResolvedValue(checks);
      await expect(vetting.assertReadyForApproval(prisma as unknown as Prisma.TransactionClient, 'ven-1')).rejects.toThrow(message);
    });

    it('should be ready with both documents and all four checks', async () => {
      prisma.vendorDocument.findMany.mockResolvedValue(required);
      prisma.vendorCheck.count.mockResolvedValue(4);
      await expect(vetting.assertReadyForApproval(prisma as unknown as Prisma.TransactionClient, 'ven-1')).resolves.toBeUndefined();
    });

    it('should save who confirmed each check, and keep earlier ones', async () => {
      prisma.vendor.count.mockResolvedValue(1);
      prisma.vendor.findUnique.mockResolvedValue({ id: 'ven-1' });
      await vetting.saveChecks('ven-1', ['CAC_NUMBER'], 'admin-1');
      expect(prisma.vendorCheck.deleteMany).toHaveBeenCalledWith({ where: { vendorId: 'ven-1', kind: { notIn: ['CAC_NUMBER'] } } });
      expect(prisma.vendorCheck.createMany).toHaveBeenCalledWith({
        data: [{ vendorId: 'ven-1', kind: 'CAC_NUMBER', checkedById: 'admin-1' }], skipDuplicates: true,
      });
      prisma.vendor.count.mockResolvedValue(0);
      await expect(vetting.saveChecks('nope', [], 'admin-1')).rejects.toThrow('Vendor not found');
    });

    it('should ask the applicant for more, but not after the decision', async () => {
      prisma.vendor.findUnique.mockResolvedValue({ id: 'ven-1' });
      await vetting.requestInfo('ven-1', 'The certificate is not readable');
      expect(prisma.vendor.updateMany.mock.calls[0][0].data).toEqual({ vettingNote: 'The certificate is not readable', status: 'UNDER_REVIEW' });
      expect(notifications.tellVendor).toHaveBeenCalledWith(prisma, 'ven-1', 'VENDOR_INFO_NEEDED', '/apply');
      prisma.vendor.updateMany.mockResolvedValue({ count: 0 });
      await expect(vetting.requestInfo('ven-1', 'The certificate is not readable')).rejects.toThrow('without a decision');
    });
  });
});
