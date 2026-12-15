-- CreateEnum
CREATE TYPE "link_request_status" AS ENUM ('pending', 'accepted', 'declined', 'canceled');

-- DropForeignKey
ALTER TABLE "invitations" DROP CONSTRAINT "invitations_from_user_id_fkey";

-- DropForeignKey
ALTER TABLE "invitations" DROP CONSTRAINT "invitations_from_account_id_fkey";

-- DropForeignKey
ALTER TABLE "invitations" DROP CONSTRAINT "invitations_to_user_id_fkey";

-- DropForeignKey
ALTER TABLE "invitations" DROP CONSTRAINT "invitations_person_id_fkey";

-- DropForeignKey
ALTER TABLE "invitations" DROP CONSTRAINT "invitations_memory_id_fkey";

-- DropIndex
DROP INDEX "notifications_user_id_created_at_idx";

-- AlterTable
ALTER TABLE "users" ADD COLUMN "email_hash" TEXT;

-- DropTable
DROP TABLE "invitations";

-- DropEnum
DROP TYPE "invitation_type";

-- DropEnum
DROP TYPE "invitation_status";

-- CreateTable
CREATE TABLE "person_link_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "from_user_id" UUID NOT NULL,
    "from_account_id" UUID NOT NULL,
    "person_id" UUID NOT NULL,
    "to_user_id" UUID NOT NULL,
    "status" "link_request_status" NOT NULL DEFAULT 'pending',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "person_link_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_invitations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "from_user_id" UUID NOT NULL,
    "from_account_id" UUID NOT NULL,
    "to_email_hash" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_invitations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "person_link_requests_from_account_id_to_user_id_created_at_idx" ON "person_link_requests"("from_account_id", "to_user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "email_invitations_from_account_id_created_at_idx" ON "email_invitations"("from_account_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "email_invitations_from_account_id_to_email_hash_created_at_idx" ON "email_invitations"("from_account_id", "to_email_hash", "created_at" DESC);

-- CreateIndex
CREATE INDEX "email_invitations_to_email_hash_created_at_idx" ON "email_invitations"("to_email_hash", "created_at" DESC);

-- CreateIndex
CREATE INDEX "users_email_hash_idx" ON "users"("email_hash");

-- CreateIndex
CREATE INDEX "notifications_user_id_created_at_id_idx" ON "notifications"("user_id", "created_at" DESC, "id" DESC);

-- AddForeignKey
ALTER TABLE "person_link_requests" ADD CONSTRAINT "person_link_requests_from_user_id_fkey" FOREIGN KEY ("from_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_link_requests" ADD CONSTRAINT "person_link_requests_from_account_id_fkey" FOREIGN KEY ("from_account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_link_requests" ADD CONSTRAINT "person_link_requests_person_id_from_account_id_fkey" FOREIGN KEY ("person_id", "from_account_id") REFERENCES "persons"("id", "account_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_link_requests" ADD CONSTRAINT "person_link_requests_to_user_id_fkey" FOREIGN KEY ("to_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_invitations" ADD CONSTRAINT "email_invitations_from_user_id_fkey" FOREIGN KEY ("from_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_invitations" ADD CONSTRAINT "email_invitations_from_account_id_fkey" FOREIGN KEY ("from_account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "person_link_requests"
  ADD CONSTRAINT "person_link_requests_not_self_check" CHECK ("from_user_id" <> "to_user_id");

CREATE UNIQUE INDEX "person_link_requests_pending_person_key"
  ON "person_link_requests"("person_id")
  WHERE "status" = 'pending';

CREATE UNIQUE INDEX "person_link_requests_pending_account_to_user_key"
  ON "person_link_requests"("from_account_id", "to_user_id")
  WHERE "status" = 'pending';

CREATE UNIQUE INDEX "person_link_requests_pending_pair_key"
  ON "person_link_requests"(LEAST("from_user_id", "to_user_id"), GREATEST("from_user_id", "to_user_id"))
  WHERE "status" = 'pending';

CREATE INDEX "person_link_requests_pending_to_user_from_user_idx"
  ON "person_link_requests"("to_user_id", "from_user_id")
  WHERE "status" = 'pending';

CREATE INDEX "notifications_user_unread_idx"
  ON "notifications"("user_id")
  WHERE "read_at" IS NULL;

ALTER TABLE "person_link_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "email_invitations" ENABLE ROW LEVEL SECURITY;
