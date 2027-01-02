-- AlterTable
ALTER TABLE "requests" ADD COLUMN     "bundleId" TEXT;

-- AddForeignKey
ALTER TABLE "requests" ADD CONSTRAINT "requests_bundleId_fkey" FOREIGN KEY ("bundleId") REFERENCES "bundles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
