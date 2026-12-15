DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM tags WHERE name <> lower(btrim(name)) OR btrim(name) = '') THEN
    RAISE EXCEPTION 'tags has rows with uppercase or untrimmed names: normalize tags.name before applying this migration';
  END IF;
END $$;

-- AlterTable
ALTER TABLE "persons" ADD COLUMN     "birthday" DATE;

ALTER TABLE tags
  ADD CONSTRAINT tags_name_lowercase_check CHECK (name = lower(btrim(name)) AND btrim(name) <> '');
