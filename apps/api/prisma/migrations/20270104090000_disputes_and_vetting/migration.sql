-- CreateEnum
CREATE TYPE "VendorCheckKind" AS ENUM ('CAC_NUMBER', 'TAX_NUMBER', 'CONTACT_PHONED', 'REFERENCES');

-- CreateEnum
CREATE TYPE "DisputeOutcome" AS ENUM ('REPLACED', 'PARTIAL_REFUND', 'FULL_REFUND', 'NO_FAULT');

-- CreateEnum
CREATE TYPE "DisputeSide" AS ENUM ('BUYER', 'VENDOR');

-- AlterTable
ALTER TABLE "disputes" ADD COLUMN     "heldStatus" "OrderStatus",
ADD COLUMN     "outcome" "DisputeOutcome",
ADD COLUMN     "refundAmount" INTEGER,
ADD COLUMN     "refundTotal" INTEGER;

-- AlterTable
ALTER TABLE "quotes" ADD COLUMN     "changeRequest" TEXT;

-- AlterTable
ALTER TABLE "vendor_documents" ADD COLUMN     "fileName" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "sizeBytes" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "vendors" ADD COLUMN     "references" TEXT,
ADD COLUMN     "submittedAt" TIMESTAMP(3),
ADD COLUMN     "vettingNote" TEXT;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "sessionsEndedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "vendor_checks" (
    "vendorId" TEXT NOT NULL,
    "kind" "VendorCheckKind" NOT NULL,
    "checkedById" TEXT NOT NULL,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vendor_checks_pkey" PRIMARY KEY ("vendorId","kind")
);

-- CreateTable
CREATE TABLE "dispute_replies" (
    "id" TEXT NOT NULL,
    "disputeId" TEXT NOT NULL,
    "side" "DisputeSide" NOT NULL,
    "authorId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dispute_replies_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "dispute_replies_disputeId_createdAt_idx" ON "dispute_replies"("disputeId", "createdAt");

-- AddForeignKey
ALTER TABLE "vendor_checks" ADD CONSTRAINT "vendor_checks_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "vendors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vendor_checks" ADD CONSTRAINT "vendor_checks_checkedById_fkey" FOREIGN KEY ("checkedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dispute_replies" ADD CONSTRAINT "dispute_replies_disputeId_fkey" FOREIGN KEY ("disputeId") REFERENCES "disputes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dispute_replies" ADD CONSTRAINT "dispute_replies_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

