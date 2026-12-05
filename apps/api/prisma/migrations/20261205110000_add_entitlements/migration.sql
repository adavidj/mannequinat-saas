-- AlterEnum SubscriptionPlan
-- AGENCY_STARTER disparaît du catalogue : les abonnements existants basculent
-- vers l'offre payante la plus proche, AGENCY_PRO.
CREATE TYPE "SubscriptionPlan_new" AS ENUM ('MODEL_PREMIUM', 'AGENCY_PRO', 'AGENCY_BUSINESS');

ALTER TABLE "Subscription"
ALTER COLUMN "plan" TYPE "SubscriptionPlan_new"
USING (
  CASE "plan"::text
    WHEN 'AGENCY_STARTER' THEN 'AGENCY_PRO'
    ELSE "plan"::text
  END
)::"SubscriptionPlan_new";

ALTER TABLE "Payment"
ALTER COLUMN "plan" TYPE "SubscriptionPlan_new"
USING (
  CASE "plan"::text
    WHEN 'AGENCY_STARTER' THEN 'AGENCY_PRO'
    ELSE "plan"::text
  END
)::"SubscriptionPlan_new";

DROP TYPE "SubscriptionPlan";
ALTER TYPE "SubscriptionPlan_new" RENAME TO "SubscriptionPlan";

-- AlterEnum NotificationType
ALTER TYPE "NotificationType" ADD VALUE 'SUBSCRIPTION_PAST_DUE';
ALTER TYPE "NotificationType" ADD VALUE 'SUBSCRIPTION_EXPIRED';

-- AlterTable User
ALTER TABLE "User" ADD COLUMN "pilotBusinessGrantedAt" TIMESTAMP(3);

-- CreateIndex Conversation
CREATE INDEX "Conversation_organizationId_createdAt_idx" ON "Conversation"("organizationId", "createdAt");

-- CreateTable ProfileView
CREATE TABLE "ProfileView" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "viewedOn" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProfileView_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProfileView_profileId_organizationId_viewedOn_key" ON "ProfileView"("profileId", "organizationId", "viewedOn");

-- CreateIndex
CREATE INDEX "ProfileView_profileId_viewedOn_idx" ON "ProfileView"("profileId", "viewedOn");

-- CreateIndex
CREATE INDEX "ProfileView_organizationId_viewedOn_idx" ON "ProfileView"("organizationId", "viewedOn");

-- AddForeignKey
ALTER TABLE "ProfileView" ADD CONSTRAINT "ProfileView_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "ModelProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProfileView" ADD CONSTRAINT "ProfileView_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

