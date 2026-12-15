ALTER TABLE folders DROP CONSTRAINT IF EXISTS folders_parent_same_account_fkey;
ALTER TABLE access_grants DROP CONSTRAINT IF EXISTS access_grants_folder_same_account_fkey;
ALTER TABLE access_grants DROP CONSTRAINT IF EXISTS access_grants_memory_same_account_fkey;
ALTER TABLE access_grants DROP CONSTRAINT IF EXISTS access_grants_person_same_account_fkey;
ALTER TABLE access_grants DROP CONSTRAINT IF EXISTS access_grants_tag_same_account_fkey;

-- DropForeignKey
ALTER TABLE "folders" DROP CONSTRAINT "folders_parent_id_fkey";

-- DropForeignKey
ALTER TABLE "access_grants" DROP CONSTRAINT "access_grants_folder_id_fkey";

-- DropForeignKey
ALTER TABLE "access_grants" DROP CONSTRAINT "access_grants_memory_id_fkey";

-- DropForeignKey
ALTER TABLE "access_grants" DROP CONSTRAINT "access_grants_person_id_fkey";

-- DropForeignKey
ALTER TABLE "access_grants" DROP CONSTRAINT "access_grants_tag_id_fkey";

-- AddForeignKey
ALTER TABLE "folders" ADD CONSTRAINT "folders_parent_id_account_id_fkey" FOREIGN KEY ("parent_id", "account_id") REFERENCES "folders"("id", "account_id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_grants" ADD CONSTRAINT "access_grants_folder_id_account_id_fkey" FOREIGN KEY ("folder_id", "account_id") REFERENCES "folders"("id", "account_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_grants" ADD CONSTRAINT "access_grants_memory_id_account_id_fkey" FOREIGN KEY ("memory_id", "account_id") REFERENCES "memories"("id", "account_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_grants" ADD CONSTRAINT "access_grants_person_id_account_id_fkey" FOREIGN KEY ("person_id", "account_id") REFERENCES "persons"("id", "account_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_grants" ADD CONSTRAINT "access_grants_tag_id_account_id_fkey" FOREIGN KEY ("tag_id", "account_id") REFERENCES "tags"("id", "account_id") ON DELETE CASCADE ON UPDATE CASCADE;
