-- Lot 4 : recherche par tranches, liens et disponibilité, favoris et shortlists.
-- Les valeurs exactes (date de naissance, taille) restent chiffrées ; seules
-- les tranches calculées sont ajoutées en clair pour les filtres.

ALTER TABLE "ModelProfile"
ADD COLUMN "ageBand" TEXT,
ADD COLUMN "heightBand" TEXT,
ADD COLUMN "specialties" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "externalLinks" JSONB,
ADD COLUMN "availability" TEXT;

CREATE INDEX "ModelProfile_ageBand_idx" ON "ModelProfile"("ageBand");
CREATE INDEX "ModelProfile_heightBand_idx" ON "ModelProfile"("heightBand");
CREATE INDEX "ModelProfile_availability_idx" ON "ModelProfile"("availability");

-- CreateTable
CREATE TABLE "ProfileFavorite" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProfileFavorite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Shortlist" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Shortlist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShortlistItem" (
    "id" TEXT NOT NULL,
    "shortlistId" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShortlistItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProfileFavorite_organizationId_profileId_key" ON "ProfileFavorite"("organizationId", "profileId");
CREATE INDEX "ProfileFavorite_organizationId_createdAt_idx" ON "ProfileFavorite"("organizationId", "createdAt");
CREATE INDEX "ProfileFavorite_profileId_idx" ON "ProfileFavorite"("profileId");

-- CreateIndex
CREATE UNIQUE INDEX "Shortlist_organizationId_name_key" ON "Shortlist"("organizationId", "name");
CREATE INDEX "Shortlist_organizationId_updatedAt_idx" ON "Shortlist"("organizationId", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ShortlistItem_shortlistId_profileId_key" ON "ShortlistItem"("shortlistId", "profileId");
CREATE INDEX "ShortlistItem_shortlistId_createdAt_idx" ON "ShortlistItem"("shortlistId", "createdAt");
CREATE INDEX "ShortlistItem_profileId_idx" ON "ShortlistItem"("profileId");

-- AddForeignKey
ALTER TABLE "ProfileFavorite" ADD CONSTRAINT "ProfileFavorite_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProfileFavorite" ADD CONSTRAINT "ProfileFavorite_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "ModelProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Shortlist" ADD CONSTRAINT "Shortlist_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShortlistItem" ADD CONSTRAINT "ShortlistItem_shortlistId_fkey" FOREIGN KEY ("shortlistId") REFERENCES "Shortlist"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShortlistItem" ADD CONSTRAINT "ShortlistItem_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "ModelProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
