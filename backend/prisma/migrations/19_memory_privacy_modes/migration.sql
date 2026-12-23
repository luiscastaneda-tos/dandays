-- CreateEnum
CREATE TYPE "memory_view_mode" AS ENUM ('only_me', 'inherit', 'contacts', 'selected');

-- CreateEnum
CREATE TYPE "memory_upload_mode" AS ENUM ('only_me', 'inherit', 'contacts', 'selected');

-- AlterTable
ALTER TABLE "memories" ADD COLUMN "view_mode" "memory_view_mode" NOT NULL DEFAULT 'inherit';
ALTER TABLE "memories" ADD COLUMN "upload_mode" "memory_upload_mode" NOT NULL DEFAULT 'only_me';

-- Backfill upload_mode for memories that already have contribute grants
UPDATE "memories" m
SET "upload_mode" = 'selected'
WHERE EXISTS (
  SELECT 1 FROM "access_grants" g
  WHERE g."memory_id" = m."id" AND g."level" = 'contribute'
);

-- Allow tags to have contribute grants on memories (folders remain comment-only)
ALTER TABLE "access_grants" DROP CONSTRAINT IF EXISTS "access_grants_contribute_check";
ALTER TABLE "access_grants"
  ADD CONSTRAINT "access_grants_contribute_check"
  CHECK ("level" = 'comment' OR "memory_id" IS NOT NULL);
