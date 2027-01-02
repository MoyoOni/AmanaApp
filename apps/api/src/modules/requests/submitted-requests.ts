import { Prisma, RequestStatus } from '@prisma/client';

// A draft is private to its buyer, so staff lists, counts and reports leave it out
export const SUBMITTED_REQUESTS = { status: { not: RequestStatus.DRAFT } } satisfies Prisma.RequestWhereInput;
