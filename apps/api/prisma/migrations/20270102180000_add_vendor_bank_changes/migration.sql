-- CreateTable
CREATE TABLE "vendor_bank_changes" (
    "id" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "bankName" TEXT NOT NULL,
    "bankAccountNo" TEXT NOT NULL,
    "bankAccountName" TEXT NOT NULL,
    "previousBankName" TEXT,
    "previousBankAccountNo" TEXT,
    "changedById" TEXT,
    "confirmedById" TEXT,
    "confirmedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vendor_bank_changes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "vendor_bank_changes_vendorId_createdAt_idx" ON "vendor_bank_changes"("vendorId", "createdAt");

-- AddForeignKey
ALTER TABLE "vendor_bank_changes" ADD CONSTRAINT "vendor_bank_changes_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "vendors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vendor_bank_changes" ADD CONSTRAINT "vendor_bank_changes_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vendor_bank_changes" ADD CONSTRAINT "vendor_bank_changes_confirmedById_fkey" FOREIGN KEY ("confirmedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Nobody has confirmed the details that are already saved, so Finance must do it before the next payout
INSERT INTO "vendor_bank_changes" ("id", "vendorId", "bankName", "bankAccountNo", "bankAccountName")
SELECT gen_random_uuid()::text, "id", "bankName", "bankAccountNo", "bankAccountName"
FROM "vendors"
WHERE "bankName" IS NOT NULL AND "bankAccountNo" IS NOT NULL AND "bankAccountName" IS NOT NULL;
