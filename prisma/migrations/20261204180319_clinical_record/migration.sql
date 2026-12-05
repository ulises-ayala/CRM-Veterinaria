-- AlterTable
ALTER TABLE "Owner" ADD COLUMN "referredByClinic" TEXT;
ALTER TABLE "Owner" ADD COLUMN "referredByEmail" TEXT;
ALTER TABLE "Owner" ADD COLUMN "referredByName" TEXT;
ALTER TABLE "Owner" ADD COLUMN "referredByPhone" TEXT;

-- CreateTable
CREATE TABLE "EventAttachment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "clinicId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "petId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "storageKey" TEXT NOT NULL,
    "createdById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EventAttachment_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EventAttachment_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EventAttachment_petId_fkey" FOREIGN KEY ("petId") REFERENCES "Pet" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EventAttachment_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "StaffUser" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ClientSegment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "clinicId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#4aa8e8',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClientSegment_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "OwnerSegment" (
    "ownerId" TEXT NOT NULL,
    "segmentId" TEXT NOT NULL,

    PRIMARY KEY ("ownerId", "segmentId"),
    CONSTRAINT "OwnerSegment_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Owner" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "OwnerSegment_segmentId_fkey" FOREIGN KEY ("segmentId") REFERENCES "ClientSegment" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PetTransfer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "clinicId" TEXT NOT NULL,
    "petId" TEXT NOT NULL,
    "fromOwnerId" TEXT,
    "toOwnerId" TEXT NOT NULL,
    "keptPrevious" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT,
    "createdById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PetTransfer_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PetTransfer_petId_fkey" FOREIGN KEY ("petId") REFERENCES "Pet" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PetTransfer_fromOwnerId_fkey" FOREIGN KEY ("fromOwnerId") REFERENCES "Owner" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "PetTransfer_toOwnerId_fkey" FOREIGN KEY ("toOwnerId") REFERENCES "Owner" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PetTransfer_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "StaffUser" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Pet" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "clinicId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "species" TEXT NOT NULL,
    "breed" TEXT,
    "sex" TEXT NOT NULL,
    "birthDate" DATETIME,
    "neutered" BOOLEAN NOT NULL DEFAULT false,
    "color" TEXT,
    "microchip" TEXT,
    "photoUrl" TEXT,
    "deceased" BOOLEAN NOT NULL DEFAULT false,
    "adopted" BOOLEAN NOT NULL DEFAULT false,
    "adoptedAt" DATETIME,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Pet_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Pet" ("birthDate", "breed", "clinicId", "color", "createdAt", "deceased", "id", "microchip", "name", "neutered", "notes", "photoUrl", "sex", "species", "updatedAt") SELECT "birthDate", "breed", "clinicId", "color", "createdAt", "deceased", "id", "microchip", "name", "neutered", "notes", "photoUrl", "sex", "species", "updatedAt" FROM "Pet";
DROP TABLE "Pet";
ALTER TABLE "new_Pet" RENAME TO "Pet";
CREATE INDEX "Pet_clinicId_name_idx" ON "Pet"("clinicId", "name");
CREATE INDEX "Pet_clinicId_species_idx" ON "Pet"("clinicId", "species");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "EventAttachment_eventId_idx" ON "EventAttachment"("eventId");

-- CreateIndex
CREATE INDEX "EventAttachment_clinicId_petId_idx" ON "EventAttachment"("clinicId", "petId");

-- CreateIndex
CREATE UNIQUE INDEX "ClientSegment_clinicId_name_key" ON "ClientSegment"("clinicId", "name");

-- CreateIndex
CREATE INDEX "OwnerSegment_segmentId_idx" ON "OwnerSegment"("segmentId");

-- CreateIndex
CREATE INDEX "PetTransfer_petId_createdAt_idx" ON "PetTransfer"("petId", "createdAt");

-- Tipos de evento de la categoría STUDY para clínicas existentes (idempotente por clínica + nombre).
INSERT INTO "EventType" ("id", "clinicId", "name", "category", "species", "repeatEveryDays", "color", "active", "createdAt", "updatedAt")
SELECT 'c' || lower(hex(randomblob(11))), c."id", s."name", 'STUDY', NULL, NULL, s."color", 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Clinic" c
CROSS JOIN (
  SELECT 'Análisis de sangre' AS "name", '#be123c' AS "color"
  UNION ALL SELECT 'Análisis de orina', '#a16207'
  UNION ALL SELECT 'Ecografía', '#0e7490'
  UNION ALL SELECT 'Radiografía', '#4338ca'
) s
WHERE NOT EXISTS (
  SELECT 1 FROM "EventType" e WHERE e."clinicId" = c."id" AND e."name" = s."name"
);
