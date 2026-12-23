-- CreateEnum
CREATE TYPE "person_relation_form" AS ENUM ('f', 'm', 'n');

-- CreateTable
CREATE TABLE "person_relations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "account_id" UUID NOT NULL,
    "person_id" UUID NOT NULL,
    "related_person_id" UUID NOT NULL,
    "kind" VARCHAR(40) NOT NULL,
    "related_form" "person_relation_form" NOT NULL DEFAULT 'n',
    "person_form" "person_relation_form" NOT NULL DEFAULT 'n',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "person_relations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "person_relations_account_id_person_id_idx" ON "person_relations"("account_id", "person_id");

-- CreateIndex
CREATE INDEX "person_relations_account_id_related_person_id_idx" ON "person_relations"("account_id", "related_person_id");

-- AddForeignKey
ALTER TABLE "person_relations" ADD CONSTRAINT "person_relations_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_relations" ADD CONSTRAINT "person_relations_person_id_account_id_fkey" FOREIGN KEY ("person_id", "account_id") REFERENCES "persons"("id", "account_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_relations" ADD CONSTRAINT "person_relations_related_person_id_account_id_fkey" FOREIGN KEY ("related_person_id", "account_id") REFERENCES "persons"("id", "account_id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "person_relations"
  ADD CONSTRAINT "person_relations_not_self" CHECK ("person_id" <> "related_person_id");

CREATE UNIQUE INDEX "person_relations_pair_key"
  ON "person_relations" ("account_id", LEAST("person_id", "related_person_id"), GREATEST("person_id", "related_person_id"));

ALTER TABLE "person_relations" ENABLE ROW LEVEL SECURITY;
