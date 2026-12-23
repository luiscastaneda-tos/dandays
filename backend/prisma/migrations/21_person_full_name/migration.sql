ALTER TABLE "persons" ADD COLUMN "full_name" VARCHAR(80);

ALTER TABLE "persons" DROP CONSTRAINT "persons_displayable_check";

ALTER TABLE "persons" ADD CONSTRAINT "persons_displayable_check" CHECK (
  "nickname" IS NOT NULL OR "full_name" IS NOT NULL OR "linked_user_id" IS NOT NULL
);

ALTER TABLE "persons" ADD CONSTRAINT "persons_full_name_nonempty_check" CHECK (
  "full_name" IS NULL OR length(btrim("full_name")) > 0
);
