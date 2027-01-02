import { UnauthorizedException } from '@nestjs/common';
import { Prisma, UserRole, VendorStatus } from '@prisma/client';

export const ACCOUNT_ACCESS_SELECT = {
  isActive: true,
  role: true,
  vendorProfile: { select: { status: true } },
} satisfies Prisma.UserSelect;

type AccountAccess = Prisma.UserGetPayload<{ select: typeof ACCOUNT_ACCESS_SELECT }>;

export const BLOCKED_VENDOR_STATUSES: VendorStatus[] = [VendorStatus.SUSPENDED, VendorStatus.DEACTIVATED];

export function assertAccountAccess(user: AccountAccess | null): asserts user is AccountAccess {
  if (!user?.isActive) throw new UnauthorizedException('This account is not active');

  const vendorStatus = user.role === UserRole.VENDOR ? user.vendorProfile?.status : undefined;
  if (vendorStatus && BLOCKED_VENDOR_STATUSES.includes(vendorStatus)) {
    throw new UnauthorizedException(`Your vendor account is ${vendorStatus.toLowerCase()}. Please contact Amana.`);
  }
}
