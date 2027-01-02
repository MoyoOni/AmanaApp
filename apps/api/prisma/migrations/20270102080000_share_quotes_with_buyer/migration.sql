-- AlterTable
ALTER TABLE "quotes" ADD COLUMN     "sharedAt" TIMESTAMP(3);

-- Until now every sent quote went straight to the buyer, so buyers keep the ones they can already see
UPDATE "quotes" SET "sharedAt" = "createdAt" WHERE "status" IN ('SENT', 'APPROVED', 'EXPIRED')
  OR ("status" = 'REJECTED' AND "rejectionReason" IS NOT NULL);
