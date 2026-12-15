DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM access_grants) OR EXISTS (SELECT 1 FROM person_tags) OR EXISTS (SELECT 1 FROM notifications) THEN
    RAISE EXCEPTION 'access_grants, person_tags or notifications has rows: backfill account_id and notification type before applying this migration';
  END IF;
END $$;

ALTER TABLE memories DROP CONSTRAINT IF EXISTS memories_folder_same_account_fkey;
ALTER TABLE folders DROP CONSTRAINT IF EXISTS folders_parent_same_account_fkey;
ALTER TABLE folders DROP CONSTRAINT IF EXISTS folders_id_account_id_key;

-- CreateEnum
CREATE TYPE "notification_type" AS ENUM ('invitation_received', 'invitation_accepted');

-- DropForeignKey
ALTER TABLE "memories" DROP CONSTRAINT "memories_folder_id_fkey";

-- DropForeignKey
ALTER TABLE "person_tags" DROP CONSTRAINT "person_tags_person_id_fkey";

-- DropForeignKey
ALTER TABLE "person_tags" DROP CONSTRAINT "person_tags_tag_id_fkey";

-- AlterTable
ALTER TABLE "person_tags" ADD COLUMN     "account_id" UUID NOT NULL;

-- AlterTable
ALTER TABLE "access_grants" ADD COLUMN     "account_id" UUID NOT NULL;

-- AlterTable
ALTER TABLE "notifications" ADD COLUMN     "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
DROP COLUMN "type",
ADD COLUMN     "type" "notification_type" NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "folders_id_account_id_key" ON "folders"("id", "account_id");

-- CreateIndex
CREATE UNIQUE INDEX "memories_id_account_id_key" ON "memories"("id", "account_id");

-- CreateIndex
CREATE UNIQUE INDEX "persons_id_account_id_key" ON "persons"("id", "account_id");

-- CreateIndex
CREATE UNIQUE INDEX "tags_id_account_id_key" ON "tags"("id", "account_id");

-- CreateIndex
CREATE INDEX "access_grants_account_id_idx" ON "access_grants"("account_id");

-- CreateIndex
CREATE INDEX "access_grants_granted_by_user_id_idx" ON "access_grants"("granted_by_user_id");

-- CreateIndex
CREATE INDEX "invitations_from_user_id_idx" ON "invitations"("from_user_id");

-- AddForeignKey
ALTER TABLE "memories" ADD CONSTRAINT "memories_folder_id_account_id_fkey" FOREIGN KEY ("folder_id", "account_id") REFERENCES "folders"("id", "account_id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_tags" ADD CONSTRAINT "person_tags_person_id_account_id_fkey" FOREIGN KEY ("person_id", "account_id") REFERENCES "persons"("id", "account_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_tags" ADD CONSTRAINT "person_tags_tag_id_account_id_fkey" FOREIGN KEY ("tag_id", "account_id") REFERENCES "tags"("id", "account_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_grants" ADD CONSTRAINT "access_grants_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE folders ADD CONSTRAINT folders_parent_same_account_fkey FOREIGN KEY (parent_id, account_id) REFERENCES folders (id, account_id) ON DELETE NO ACTION;

ALTER TABLE access_grants
  ADD CONSTRAINT access_grants_folder_same_account_fkey FOREIGN KEY (folder_id, account_id) REFERENCES folders (id, account_id) ON DELETE CASCADE,
  ADD CONSTRAINT access_grants_memory_same_account_fkey FOREIGN KEY (memory_id, account_id) REFERENCES memories (id, account_id) ON DELETE CASCADE,
  ADD CONSTRAINT access_grants_person_same_account_fkey FOREIGN KEY (person_id, account_id) REFERENCES persons (id, account_id) ON DELETE CASCADE,
  ADD CONSTRAINT access_grants_tag_same_account_fkey FOREIGN KEY (tag_id, account_id) REFERENCES tags (id, account_id) ON DELETE CASCADE,
  ADD CONSTRAINT access_grants_contribute_check CHECK (level = 'comment' OR (memory_id IS NOT NULL AND person_id IS NOT NULL));
