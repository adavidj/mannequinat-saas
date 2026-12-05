-- CreateEnum
CREATE TYPE "CastingCategory" AS ENUM (
  'DEFILE',
  'SHOOTING_PHOTO',
  'PUBLICITE',
  'MODE_EDITORIAL',
  'BEAUTE',
  'ECOMMERCE',
  'VIDEO_CLIP',
  'EVENEMENTIEL',
  'AUTRE'
);

-- CreateEnum
CREATE TYPE "CastingRemunerationType" AS ENUM ('REMUNEREE', 'NON_REMUNEREE', 'EN_NATURE');

-- CreateEnum
CREATE TYPE "CastingStatus" AS ENUM ('BROUILLON', 'EN_VERIFICATION', 'PUBLIE', 'CLOS', 'REFUSE');

-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM (
  'ENVOYEE',
  'VUE',
  'PRESELECTIONNEE',
  'RETENUE',
  'DECLINEE',
  'RETIREE'
);

-- AlterEnum
ALTER TYPE "ReportTargetType" ADD VALUE 'CASTING';

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'CASTING_APPROVED';
ALTER TYPE "NotificationType" ADD VALUE 'CASTING_REJECTED';
ALTER TYPE "NotificationType" ADD VALUE 'CASTING_CLOSED';
ALTER TYPE "NotificationType" ADD VALUE 'APPLICATION_RECEIVED';
ALTER TYPE "NotificationType" ADD VALUE 'APPLICATION_STATUS_UPDATED';
ALTER TYPE "NotificationType" ADD VALUE 'APPLICATION_WITHDRAWN';

-- CreateTable
CREATE TABLE "Casting" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "category" "CastingCategory" NOT NULL,
  "city" TEXT NOT NULL,
  "eventDate" TIMESTAMP(3) NOT NULL,
  "applicationDeadline" TIMESTAMP(3) NOT NULL,
  "remunerationType" "CastingRemunerationType" NOT NULL,
  "remunerationDetail" TEXT NOT NULL,
  "openToBeginners" BOOLEAN NOT NULL DEFAULT false,
  "criteria" JSONB,
  "status" "CastingStatus" NOT NULL DEFAULT 'BROUILLON',
  "requiresEnhancedReview" BOOLEAN NOT NULL DEFAULT false,
  "flaggedTerms" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "rejectionReason" TEXT,
  "submittedAt" TIMESTAMP(3),
  "reviewedAt" TIMESTAMP(3),
  "publishedAt" TIMESTAMP(3),
  "closedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "Casting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Application" (
  "id" TEXT NOT NULL,
  "castingId" TEXT NOT NULL,
  "profileId" TEXT NOT NULL,
  "coverMessage" TEXT,
  "status" "ApplicationStatus" NOT NULL DEFAULT 'ENVOYEE',
  "consentGiven" BOOLEAN NOT NULL DEFAULT true,
  "consentText" TEXT NOT NULL,
  "consentAt" TIMESTAMP(3) NOT NULL,
  "viewedAt" TIMESTAMP(3),
  "shortlistedAt" TIMESTAMP(3),
  "selectedAt" TIMESTAMP(3),
  "declinedAt" TIMESTAMP(3),
  "withdrawnAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "Application_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Casting_organizationId_status_idx" ON "Casting"("organizationId", "status");
CREATE INDEX "Casting_status_applicationDeadline_idx" ON "Casting"("status", "applicationDeadline");
CREATE INDEX "Casting_status_city_idx" ON "Casting"("status", "city");
CREATE INDEX "Casting_status_openToBeginners_idx" ON "Casting"("status", "openToBeginners");

-- CreateIndex
CREATE UNIQUE INDEX "Application_castingId_profileId_key" ON "Application"("castingId", "profileId");
CREATE INDEX "Application_castingId_status_idx" ON "Application"("castingId", "status");
CREATE INDEX "Application_profileId_status_idx" ON "Application"("profileId", "status");

-- AddForeignKey
ALTER TABLE "Casting"
ADD CONSTRAINT "Casting_organizationId_fkey"
FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Application"
ADD CONSTRAINT "Application_castingId_fkey"
FOREIGN KEY ("castingId") REFERENCES "Casting"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Application"
ADD CONSTRAINT "Application_profileId_fkey"
FOREIGN KEY ("profileId") REFERENCES "ModelProfile"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
