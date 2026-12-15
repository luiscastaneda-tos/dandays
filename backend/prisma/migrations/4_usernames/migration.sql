DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM users) THEN
    RAISE EXCEPTION 'users has rows: backfill username and display_name before applying this migration';
  END IF;
END $$;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "username" TEXT NOT NULL,
ALTER COLUMN "display_name" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

ALTER TABLE users
  ADD CONSTRAINT users_username_format_check CHECK (
    username ~ '^[a-z0-9._]{3,30}$'
    AND left(username, 1) <> '.'
    AND right(username, 1) <> '.'
    AND position('..' in username) = 0
  );
