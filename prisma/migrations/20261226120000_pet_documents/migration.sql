-- AlterTable
ALTER TABLE "StaffUser" ADD COLUMN     "license" TEXT;

-- CreateTable
CREATE TABLE "PetDocument" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "petId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "staffUserId" TEXT,
    "staffName" TEXT NOT NULL,
    "staffLicense" TEXT,
    "ownerName" TEXT,
    "ownerDni" TEXT,
    "weightKg" DOUBLE PRECISION,
    "diagnosis" TEXT,
    "body" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PetDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PetDocumentItem" (
    "id" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "drug" TEXT NOT NULL,
    "quantity" TEXT,
    "directions" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PetDocumentItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PetDocument_clinicId_petId_date_idx" ON "PetDocument"("clinicId", "petId", "date");

-- CreateIndex
CREATE INDEX "PetDocumentItem_documentId_idx" ON "PetDocumentItem"("documentId");

-- AddForeignKey
ALTER TABLE "PetDocument" ADD CONSTRAINT "PetDocument_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PetDocument" ADD CONSTRAINT "PetDocument_petId_fkey" FOREIGN KEY ("petId") REFERENCES "Pet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PetDocument" ADD CONSTRAINT "PetDocument_staffUserId_fkey" FOREIGN KEY ("staffUserId") REFERENCES "StaffUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PetDocumentItem" ADD CONSTRAINT "PetDocumentItem_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "PetDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;

