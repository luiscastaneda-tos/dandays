-- AlterTable
ALTER TABLE "folders" ADD COLUMN "cover_media_id" UUID;

-- AlterTable
ALTER TABLE "memories" ADD COLUMN "cover_media_id" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "media_id_memory_id_key" ON "media"("id", "memory_id");

-- AddForeignKey
ALTER TABLE "folders" ADD CONSTRAINT "folders_cover_media_id_fkey" FOREIGN KEY ("cover_media_id") REFERENCES "media"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "memories"
  ADD CONSTRAINT "memories_cover_media_fkey"
  FOREIGN KEY ("cover_media_id", "id")
  REFERENCES "media"("id", "memory_id")
  ON DELETE SET NULL ("cover_media_id")
  ON UPDATE NO ACTION;

CREATE INDEX "folders_cover_media_id_idx"
  ON "folders"("cover_media_id")
  WHERE "cover_media_id" IS NOT NULL;

CREATE INDEX "memories_cover_media_id_idx"
  ON "memories"("cover_media_id")
  WHERE "cover_media_id" IS NOT NULL;
