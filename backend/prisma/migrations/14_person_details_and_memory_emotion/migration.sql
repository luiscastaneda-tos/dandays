-- CreateEnum
CREATE TYPE "person_life_status" AS ENUM ('unknown', 'alive', 'deceased');

-- CreateEnum
CREATE TYPE "memory_emotion" AS ENUM ('happy', 'sad', 'angry', 'nostalgic', 'grateful', 'excited');

-- AlterTable
ALTER TABLE "memories" ADD COLUMN     "emotion" "memory_emotion";

-- AlterTable
ALTER TABLE "persons" ADD COLUMN     "email" VARCHAR(254),
ADD COLUMN     "life_status" "person_life_status" NOT NULL DEFAULT 'unknown',
ADD COLUMN     "phone" VARCHAR(30);
