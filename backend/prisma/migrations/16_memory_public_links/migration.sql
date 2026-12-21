-- CreateEnum
CREATE TYPE "memory_public_link_access_mode" AS ENUM ('view_only', 'contribute');

-- CreateTable
CREATE TABLE "memory_public_links" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "memory_id" UUID NOT NULL,
    "token" VARCHAR(32) NOT NULL,
    "access_mode" "memory_public_link_access_mode" NOT NULL DEFAULT 'view_only',
    "revoked_at" TIMESTAMPTZ(6),
    "created_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "memory_public_links_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "memory_public_links_token_key" ON "memory_public_links"("token");

-- CreateIndex
CREATE INDEX "memory_public_links_memory_id_idx" ON "memory_public_links"("memory_id");

-- AddForeignKey
ALTER TABLE "memory_public_links" ADD CONSTRAINT "memory_public_links_memory_id_fkey" FOREIGN KEY ("memory_id") REFERENCES "memories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "memory_public_links" ADD CONSTRAINT "memory_public_links_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "memory_public_links_one_active_per_memory"
  ON "memory_public_links" ("memory_id") WHERE "revoked_at" IS NULL;

ALTER TABLE "memory_public_links" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "memory_public_links"
  ADD CONSTRAINT "memory_public_links_token_format" CHECK ("token" ~ '^[A-Za-z0-9_-]{22}$');
