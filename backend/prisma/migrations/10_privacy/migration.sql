CREATE TYPE "user_discoverability" AS ENUM ('name_or_username', 'username_only');

ALTER TABLE "users"
  ADD COLUMN "discoverable_by" "user_discoverability" NOT NULL DEFAULT 'name_or_username',
  ADD COLUMN "accepts_link_requests" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "show_network" BOOLEAN NOT NULL DEFAULT true;
