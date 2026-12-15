-- AlterEnum
ALTER TYPE "notification_type" ADD VALUE 'folder_shared';
ALTER TYPE "notification_type" ADD VALUE 'memory_shared';
ALTER TYPE "notification_type" ADD VALUE 'memory_collaboration_invited';

-- AlterTable
ALTER TABLE "memories" ADD COLUMN "place" VARCHAR(200);

-- CreateIndex
CREATE INDEX "folders_account_id_parent_id_idx" ON "folders"("account_id", "parent_id");

-- CreateIndex
CREATE INDEX "memories_account_id_created_at_id_idx" ON "memories"("account_id", "created_at" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "memories_folder_id_created_at_id_idx" ON "memories"("folder_id", "created_at" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "memories_account_id_happened_at_idx" ON "memories"("account_id", "happened_at" DESC);

CREATE INDEX "media_memory_ready_order_idx"
  ON "media"("memory_id", "created_at" ASC, "id" ASC)
  WHERE "status" = 'ready';

ALTER TABLE "folders"
  ADD CONSTRAINT "folders_name_length_check"
  CHECK (char_length(btrim("name")) BETWEEN 1 AND 80);

ALTER TABLE "memories"
  ADD CONSTRAINT "memories_title_length_check"
  CHECK (char_length(btrim("title")) BETWEEN 1 AND 120);

ALTER TABLE "memories"
  ADD CONSTRAINT "memories_place_length_check"
  CHECK ("place" IS NULL OR char_length(btrim("place")) BETWEEN 1 AND 200);
