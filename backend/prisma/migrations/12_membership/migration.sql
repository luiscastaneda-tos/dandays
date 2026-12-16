-- CreateEnum
CREATE TYPE "billing_interval" AS ENUM ('month', 'year');

-- CreateEnum
CREATE TYPE "family_invitation_status" AS ENUM ('pending', 'accepted', 'declined', 'canceled');

-- AlterEnum
ALTER TYPE "subscription_status" ADD VALUE 'past_due';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "notification_type" ADD VALUE 'family_invitation_received';
ALTER TYPE "notification_type" ADD VALUE 'family_invitation_accepted';
ALTER TYPE "notification_type" ADD VALUE 'family_member_removed';
ALTER TYPE "notification_type" ADD VALUE 'family_member_left';
ALTER TYPE "notification_type" ADD VALUE 'subscription_payment_failed';

-- AlterTable
ALTER TABLE "subscriptions" ADD COLUMN     "billing_interval" "billing_interval",
ADD COLUMN     "cancel_at_period_end" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "current_period_end" TIMESTAMPTZ(6),
ADD COLUMN     "current_period_start" TIMESTAMPTZ(6),
ADD COLUMN     "stripe_customer_id" TEXT,
ADD COLUMN     "stripe_subscription_id" TEXT;

-- CreateTable
CREATE TABLE "addons" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "limit_key" TEXT NOT NULL,
    "value" BIGINT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "addons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "plan_id" UUID,
    "addon_id" UUID,
    "interval" "billing_interval" NOT NULL,
    "amount_cents" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'mxn',
    "stripe_price_id" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "prices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription_addons" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "subscription_id" UUID NOT NULL,
    "addon_id" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "cancel_at_period_end" BOOLEAN NOT NULL DEFAULT false,
    "stripe_subscription_item_id" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_addons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "family_invitations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "subscription_id" UUID NOT NULL,
    "from_user_id" UUID NOT NULL,
    "to_user_id" UUID NOT NULL,
    "status" "family_invitation_status" NOT NULL DEFAULT 'pending',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "family_invitations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "addons_key_key" ON "addons"("key");

-- CreateIndex
CREATE UNIQUE INDEX "prices_stripe_price_id_key" ON "prices"("stripe_price_id");

-- CreateIndex
CREATE INDEX "prices_plan_id_idx" ON "prices"("plan_id");

-- CreateIndex
CREATE INDEX "prices_addon_id_idx" ON "prices"("addon_id");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_addons_stripe_subscription_item_id_key" ON "subscription_addons"("stripe_subscription_item_id");

-- CreateIndex
CREATE INDEX "subscription_addons_addon_id_idx" ON "subscription_addons"("addon_id");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_addons_subscription_id_addon_id_key" ON "subscription_addons"("subscription_id", "addon_id");

-- CreateIndex
CREATE INDEX "family_invitations_subscription_id_idx" ON "family_invitations"("subscription_id");

-- CreateIndex
CREATE INDEX "family_invitations_from_user_id_idx" ON "family_invitations"("from_user_id");

-- CreateIndex
CREATE INDEX "family_invitations_to_user_id_idx" ON "family_invitations"("to_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "subscriptions_stripe_subscription_id_key" ON "subscriptions"("stripe_subscription_id");

-- CreateIndex
CREATE INDEX "subscriptions_stripe_customer_id_idx" ON "subscriptions"("stripe_customer_id");

-- AddForeignKey
ALTER TABLE "prices" ADD CONSTRAINT "prices_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prices" ADD CONSTRAINT "prices_addon_id_fkey" FOREIGN KEY ("addon_id") REFERENCES "addons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_addons" ADD CONSTRAINT "subscription_addons_subscription_id_fkey" FOREIGN KEY ("subscription_id") REFERENCES "subscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_addons" ADD CONSTRAINT "subscription_addons_addon_id_fkey" FOREIGN KEY ("addon_id") REFERENCES "addons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_invitations" ADD CONSTRAINT "family_invitations_subscription_id_fkey" FOREIGN KEY ("subscription_id") REFERENCES "subscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_invitations" ADD CONSTRAINT "family_invitations_from_user_id_fkey" FOREIGN KEY ("from_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_invitations" ADD CONSTRAINT "family_invitations_to_user_id_fkey" FOREIGN KEY ("to_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- CheckConstraints
ALTER TABLE "addons" ADD CONSTRAINT "addons_value_positive_check" CHECK ("value" > 0);
ALTER TABLE "prices" ADD CONSTRAINT "prices_amount_nonnegative_check" CHECK ("amount_cents" >= 0);
ALTER TABLE "prices" ADD CONSTRAINT "prices_single_target_check" CHECK (("plan_id" IS NULL) <> ("addon_id" IS NULL));
ALTER TABLE "subscription_addons" ADD CONSTRAINT "subscription_addons_quantity_positive_check" CHECK ("quantity" >= 1);
ALTER TABLE "family_invitations" ADD CONSTRAINT "family_invitations_no_self_check" CHECK ("from_user_id" <> "to_user_id");

-- PartialUniqueIndexes
CREATE UNIQUE INDEX "prices_plan_active_key" ON "prices" ("plan_id", "interval", "currency") WHERE "active" AND "plan_id" IS NOT NULL;
CREATE UNIQUE INDEX "prices_addon_active_key" ON "prices" ("addon_id", "interval", "currency") WHERE "active" AND "addon_id" IS NOT NULL;
CREATE UNIQUE INDEX "family_invitations_pending_key" ON "family_invitations" ("subscription_id", "to_user_id") WHERE "status" = 'pending';

-- EnableRowLevelSecurity
ALTER TABLE "addons" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prices" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "subscription_addons" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "family_invitations" ENABLE ROW LEVEL SECURITY;

-- SeedData
INSERT INTO "plan_features" ("plan_id", "feature_key")
SELECT "id", 'storage_addons' FROM "plans" WHERE "key" IN ('personal', 'family')
ON CONFLICT DO NOTHING;

INSERT INTO "addons" ("key", "name", "limit_key", "value", "sort_order") VALUES
  ('storage_20gb', '+20 GB', 'storage_bytes', 21474836480, 1),
  ('storage_50gb', '+50 GB', 'storage_bytes', 53687091200, 2),
  ('storage_100gb', '+100 GB', 'storage_bytes', 107374182400, 3)
ON CONFLICT ("key") DO NOTHING;
