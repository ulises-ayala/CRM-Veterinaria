-- CreateTable
CREATE TABLE "Kennel" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "clinicId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "area" TEXT NOT NULL DEFAULT 'HOSPITAL',
    "size" TEXT NOT NULL DEFAULT 'M',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Kennel_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Stay" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "clinicId" TEXT NOT NULL,
    "petId" TEXT NOT NULL,
    "ownerId" TEXT,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "kennelId" TEXT,
    "admittedAt" DATETIME NOT NULL,
    "expectedDischargeAt" DATETIME,
    "dischargedAt" DATETIME,
    "reason" TEXT,
    "diagnosis" TEXT,
    "responsibleId" TEXT,
    "createdById" TEXT,
    "dailyRateProductId" TEXT,
    "saleId" TEXT,
    "foodPlan" TEXT,
    "belongings" TEXT,
    "emergencyContact" TEXT,
    "notes" TEXT,
    "dischargeDiagnosis" TEXT,
    "dischargeTreatment" TEXT,
    "dischargeEvolution" TEXT,
    "homeInstructions" TEXT,
    "followUpDate" DATETIME,
    "dischargedById" TEXT,
    "dischargeEventId" TEXT,
    "chargedNights" INTEGER,
    "cancelReason" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Stay_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Stay_petId_fkey" FOREIGN KEY ("petId") REFERENCES "Pet" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Stay_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Owner" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Stay_kennelId_fkey" FOREIGN KEY ("kennelId") REFERENCES "Kennel" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Stay_responsibleId_fkey" FOREIGN KEY ("responsibleId") REFERENCES "StaffUser" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Stay_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "StaffUser" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Stay_dischargedById_fkey" FOREIGN KEY ("dischargedById") REFERENCES "StaffUser" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Stay_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "StayEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "stayId" TEXT NOT NULL,
    "at" DATETIME NOT NULL,
    "authorId" TEXT,
    "kind" TEXT NOT NULL DEFAULT 'NOTE',
    "text" TEXT,
    "temperatureC" REAL,
    "heartRate" INTEGER,
    "respRate" INTEGER,
    "weightKg" REAL,
    "painScore" INTEGER,
    "mucous" TEXT,
    "hydration" TEXT,
    "appetite" TEXT,
    "visibleToOwner" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StayEntry_stayId_fkey" FOREIGN KEY ("stayId") REFERENCES "Stay" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "StayEntry_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "StaffUser" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "StayOrder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "stayId" TEXT NOT NULL,
    "productId" TEXT,
    "drug" TEXT NOT NULL,
    "dose" TEXT NOT NULL,
    "route" TEXT NOT NULL DEFAULT 'ORAL',
    "everyHours" INTEGER NOT NULL,
    "startsAt" DATETIME NOT NULL,
    "endsAt" DATETIME,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "createdById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "StayOrder_stayId_fkey" FOREIGN KEY ("stayId") REFERENCES "Stay" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "StayOrder_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "StaffUser" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "StayAdministration" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderId" TEXT NOT NULL,
    "stayId" TEXT NOT NULL,
    "scheduledFor" DATETIME NOT NULL,
    "givenAt" DATETIME,
    "givenById" TEXT,
    "skippedReason" TEXT,
    "charged" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StayAdministration_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "StayOrder" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "StayAdministration_stayId_fkey" FOREIGN KEY ("stayId") REFERENCES "Stay" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "StayAdministration_givenById_fkey" FOREIGN KEY ("givenById") REFERENCES "StaffUser" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Notification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "clinicId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "reminderId" TEXT,
    "appointmentId" TEXT,
    "stayId" TEXT,
    "channel" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SENT',
    "body" TEXT NOT NULL,
    "sentAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Notification_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Notification_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Owner" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Notification_reminderId_fkey" FOREIGN KEY ("reminderId") REFERENCES "Reminder" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Notification_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Notification_stayId_fkey" FOREIGN KEY ("stayId") REFERENCES "Stay" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Notification" ("appointmentId", "body", "channel", "clinicId", "createdAt", "id", "ownerId", "reminderId", "sentAt", "status", "updatedAt") SELECT "appointmentId", "body", "channel", "clinicId", "createdAt", "id", "ownerId", "reminderId", "sentAt", "status", "updatedAt" FROM "Notification";
DROP TABLE "Notification";
ALTER TABLE "new_Notification" RENAME TO "Notification";
CREATE INDEX "Notification_clinicId_sentAt_idx" ON "Notification"("clinicId", "sentAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Kennel_clinicId_sortOrder_idx" ON "Kennel"("clinicId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "Kennel_clinicId_name_key" ON "Kennel"("clinicId", "name");

-- CreateIndex
CREATE INDEX "Stay_clinicId_status_idx" ON "Stay"("clinicId", "status");

-- CreateIndex
CREATE INDEX "Stay_petId_status_idx" ON "Stay"("petId", "status");

-- CreateIndex
CREATE INDEX "Stay_kennelId_status_idx" ON "Stay"("kennelId", "status");

-- CreateIndex
CREATE INDEX "StayEntry_stayId_at_idx" ON "StayEntry"("stayId", "at");

-- CreateIndex
CREATE INDEX "StayOrder_stayId_active_idx" ON "StayOrder"("stayId", "active");

-- CreateIndex
CREATE INDEX "StayAdministration_stayId_scheduledFor_idx" ON "StayAdministration"("stayId", "scheduledFor");

-- CreateIndex
CREATE UNIQUE INDEX "StayAdministration_orderId_scheduledFor_key" ON "StayAdministration"("orderId", "scheduledFor");
