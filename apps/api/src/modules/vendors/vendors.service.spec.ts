import { Test } from '@nestjs/testing';
import { VendorsService } from './vendors.service';
import { PrismaService, WITH_BANK_DETAILS } from '../../db/prisma.service';
import { Vendor, VendorDocument, ProcurementCategory } from '@prisma/client';

describe('VendorsService', () => {
  let vendorsService: VendorsService;
  let prismaService: PrismaService;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        VendorsService,
        {
          provide: PrismaService,
          useValue: {
            vendor: {
              create: jest.fn(),
              findMany: jest.fn(),
              findUnique: jest.fn(),
              update: jest.fn(),
              findFirst: jest.fn(),
            },
            vendorDocument: {
              create: jest.fn(),
            },
            auditLog: {
              create: jest.fn(),
            },
            quote: {
              findUnique: jest.fn(),
            },
          },
        },
      ],
    }).compile();

    vendorsService = moduleRef.get(VendorsService);
    prismaService = moduleRef.get(PrismaService);
  });

  describe('registerVendor', () => {
    it('should register a new vendor', async () => {
      const vendorData = {
        legalName: 'Test Vendor',
        contactName: 'John Doe',
        contactEmail: 'john@example.com',
        contactPhone: '+1234567890',
        categories: [ProcurementCategory.CONSTRUCTION],
        regions: ['Lagos'],
      };

      const expectedVendor = {
        id: 'vendor-id',
        legalName: 'Test Vendor',
        contactName: 'John Doe',
        contactEmail: 'john@example.com',
        contactPhone: '+1234567890',
        categories: [ProcurementCategory.CONSTRUCTION],
        regions: ['Lagos'],
      };

      jest.spyOn(prismaService.vendor, 'create').mockResolvedValue(expectedVendor as Vendor);

      const result = await vendorsService.registerVendor(vendorData);

      expect(result).toEqual(expectedVendor);
      expect(prismaService.vendor.create).toHaveBeenCalledWith({
        omit: WITH_BANK_DETAILS,
        data: {
          legalName: 'Test Vendor',
          contactName: 'John Doe',
          contactEmail: 'john@example.com',
          contactPhone: '+1234567890',
          categories: [ProcurementCategory.CONSTRUCTION],
          regions: ['Lagos'],
        },
      });
    });
  });

  describe('ownership', () => {
    it('should link a self-registered vendor to the user', async () => {
      jest.spyOn(prismaService.vendor, 'findUnique').mockResolvedValue(null);
      const data = { legalName: 'V', contactName: 'c', contactEmail: 'e', contactPhone: 'p', categories: [], regions: [] };

      await vendorsService.registerVendor(data, 'user-1');

      expect(prismaService.vendor.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ userId: 'user-1' }) }),
      );
    });

    it('should reject a second profile for the same user', async () => {
      jest.spyOn(prismaService.vendor, 'findUnique').mockResolvedValue({ id: 'vendor-id' } as Vendor);
      const data = { legalName: 'V', contactName: 'c', contactEmail: 'e', contactPhone: 'p', categories: [], regions: [] };

      await expect(vendorsService.registerVendor(data, 'user-1')).rejects.toThrow('already have a vendor profile');
      expect(prismaService.vendor.create).not.toHaveBeenCalled();
    });

    it.each([
      ['another user', { userId: 'user-2' }],
      ['nobody', { userId: null }],
      ['a missing vendor', null],
    ])('should deny access when the profile belongs to %s', async (_label, vendor) => {
      jest.spyOn(prismaService.vendor, 'findUnique').mockResolvedValue(vendor as Vendor | null);
      await expect(vendorsService.assertOwnedBy('vendor-id', 'user-1')).rejects.toThrow('your own vendor profile');
    });

    it('should allow the owner', async () => {
      jest.spyOn(prismaService.vendor, 'findUnique').mockResolvedValue({ userId: 'user-1' } as Vendor);
      await expect(vendorsService.assertOwnedBy('vendor-id', 'user-1')).resolves.toBeUndefined();
    });
  });

  describe('submitDocument', () => {
    it('should submit a document for a vendor', async () => {
      const mockVendor = {
        id: 'vendor-id',
        legalName: 'Test Vendor',
      };

      const documentData = {
        documentType: 'CAC Certificate',
        fileUrl: 'https://example.com/doc.pdf',
        fileName: 'cac-certificate.pdf',
      };

      const expectedDocument = {
        id: 'doc-id',
        vendorId: 'vendor-id',
        label: 'CAC Certificate',
        fileUrl: 'https://example.com/doc.pdf',
        fileType: 'pdf',
        uploadedAt: new Date(),
      };

      jest.spyOn(prismaService.vendor, 'findUnique').mockResolvedValue(mockVendor as Vendor);
      jest.spyOn(prismaService.vendorDocument, 'create').mockResolvedValue(expectedDocument as VendorDocument);

      const result = await vendorsService.submitDocument('vendor-id', documentData);

      expect(result).toEqual(expectedDocument);
      expect(prismaService.vendor.findUnique).toHaveBeenCalledWith({
        where: { id: 'vendor-id' },
      });
      expect(prismaService.vendorDocument.create).toHaveBeenCalledWith({
        data: {
          vendorId: 'vendor-id',
          label: 'CAC Certificate',
          fileUrl: 'https://example.com/doc.pdf',
          fileType: 'pdf',
          uploadedAt: expect.any(Date),
        },
      });
    });
  });
});