-- AlterTable
ALTER TABLE "Owner" ADD COLUMN "locality" TEXT;

-- CreateIndex
CREATE INDEX "Owner_clinicId_locality_idx" ON "Owner"("clinicId", "locality");
