-- AlterTable: email_invitations for Sent tab in Notifications
ALTER TABLE "email_invitations" ADD COLUMN "person_id" UUID;
ALTER TABLE "email_invitations" ADD COLUMN "to_email_hint" VARCHAR(80);
ALTER TABLE "email_invitations" ADD COLUMN "dismissed_at" TIMESTAMPTZ(6);

-- CreateIndex
CREATE INDEX "email_invitations_from_account_id_dismissed_at_created_at_idx"
  ON "email_invitations" ("from_account_id", "dismissed_at", "created_at" DESC);

-- Composite FK with partial ON DELETE SET NULL on person_id only (PostgreSQL 15+)
ALTER TABLE "email_invitations"
  ADD CONSTRAINT "email_invitations_person_id_from_account_id_fkey"
  FOREIGN KEY ("person_id", "from_account_id")
  REFERENCES "persons"("id", "account_id")
  ON DELETE SET NULL ("person_id")
  ON UPDATE CASCADE;
