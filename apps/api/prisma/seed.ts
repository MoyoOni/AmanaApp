import { PrismaClient, UserRole, VendorStatus, VendorTier, ProcurementCategory } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.warn('Seeding development data...');

  const password = await bcrypt.hash('devpass123', 10);

  const users = await Promise.all([
    prisma.user.upsert({
      where: { email: 'admin@amana.ng' },
      update: {},
      create: { email: 'admin@amana.ng', phone: '+2348000000001', name: 'Amana Admin', passwordHash: password, role: UserRole.ADMIN, mfaEnabled: false },
    }),
    prisma.user.upsert({
      where: { email: 'finance@amana.ng' },
      update: {},
      create: { email: 'finance@amana.ng', phone: '+2348000000002', name: 'Finance User', passwordHash: password, role: UserRole.FINANCE, mfaEnabled: false },
    }),
    prisma.user.upsert({
      where: { email: 'buyer@test.ng' },
      update: {},
      create: { email: 'buyer@test.ng', phone: '+2348000000003', name: 'Test Buyer', passwordHash: password, role: UserRole.BUYER },
    }),
    prisma.user.upsert({
      where: { email: 'agent@test.ng' },
      update: {},
      create: { email: 'agent@test.ng', phone: '+2348000000004', name: 'Test Agent', passwordHash: password, role: UserRole.AGENT },
    }),
    prisma.user.upsert({
      where: { email: 'vendor@test.ng' },
      update: {},
      create: { email: 'vendor@test.ng', phone: '+2348000000005', name: 'Test Vendor', passwordHash: password, role: UserRole.VENDOR },
    }),
  ]);

  const vendorUser = await prisma.user.findUniqueOrThrow({ where: { email: 'vendor@test.ng' } });

  await prisma.vendor.upsert({
    where: { cacNumber: 'RC123456' },
    update: { userId: vendorUser.id },
    create: {
      userId: vendorUser.id,
      legalName: 'BuildRight Nigeria Ltd',
      cacNumber: 'RC123456',
      contactName: 'Chukwu Emeka',
      contactEmail: 'emeka@buildright.ng',
      contactPhone: '+2348100000001',
      categories: [ProcurementCategory.CONSTRUCTION],
      regions: ['Lagos', 'Abuja'],
      status: VendorStatus.APPROVED,
      tier: VendorTier.GOLD,
      onTimeRate: 0.97,
      defectRate: 0.01,
      disputeRate: 0.01,
      totalOrders: 45,
    },
  });

  console.warn(`Seeded ${users.length} users + 1 vendor.`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
