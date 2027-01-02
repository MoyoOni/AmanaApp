-- CreateEnum
CREATE TYPE "BundleAddOn" AS ENUM ('INSTALLATION', 'TRAINING', 'MAINTENANCE');

-- AlterTable
ALTER TABLE "bundles" ADD COLUMN     "addOns" "BundleAddOn"[],
ADD COLUMN     "capacity" TEXT,
ADD COLUMN     "deliveryTime" TEXT,
ADD COLUMN     "notIncluded" TEXT;
