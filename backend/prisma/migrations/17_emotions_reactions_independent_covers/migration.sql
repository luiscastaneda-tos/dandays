-- AlterTable: memories.emotions (50-emotion catalog as text[])
ALTER TABLE "memories" ADD COLUMN "emotions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

UPDATE "memories"
SET "emotions" = CASE "emotion"
  WHEN 'happy' THEN ARRAY['alegria']::TEXT[]
  WHEN 'sad' THEN ARRAY['tristeza']::TEXT[]
  WHEN 'angry' THEN ARRAY['enojo']::TEXT[]
  WHEN 'nostalgic' THEN ARRAY['nostalgia']::TEXT[]
  WHEN 'grateful' THEN ARRAY['gratitud']::TEXT[]
  WHEN 'excited' THEN ARRAY['entusiasmo']::TEXT[]
  ELSE ARRAY[]::TEXT[]
END
WHERE "emotion" IS NOT NULL;

ALTER TABLE "memories" DROP COLUMN "emotion";

DROP TYPE "memory_emotion";

-- AlterEnum: reaction_kind
ALTER TYPE "reaction_kind" ADD VALUE 'love';
ALTER TYPE "reaction_kind" ADD VALUE 'haha';
ALTER TYPE "reaction_kind" ADD VALUE 'sad';
ALTER TYPE "reaction_kind" ADD VALUE 'wow';

-- Enforce one reaction per user per memory or media
DROP INDEX IF EXISTS "reactions_memory_user_kind_key";
DROP INDEX IF EXISTS "reactions_media_user_kind_key";

CREATE UNIQUE INDEX "reactions_memory_user_key"
  ON "reactions" ("memory_id", "user_id") WHERE "media_id" IS NULL;

CREATE UNIQUE INDEX "reactions_media_user_key"
  ON "reactions" ("media_id", "user_id") WHERE "media_id" IS NOT NULL;

-- AlterTable: independent cover storage keys on folders and memories
ALTER TABLE "folders" ADD COLUMN "cover_storage_key" TEXT;

ALTER TABLE "folders"
  ADD CONSTRAINT "folders_cover_exclusive"
  CHECK (NOT ("cover_media_id" IS NOT NULL AND "cover_storage_key" IS NOT NULL));

ALTER TABLE "memories" ADD COLUMN "cover_storage_key" TEXT;

ALTER TABLE "memories"
  ADD CONSTRAINT "memories_cover_exclusive"
  CHECK (NOT ("cover_media_id" IS NOT NULL AND "cover_storage_key" IS NOT NULL));
