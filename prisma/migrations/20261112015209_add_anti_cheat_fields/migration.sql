-- AlterTable
ALTER TABLE "Player" ADD COLUMN     "flagged" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "serverAccuracy" DOUBLE PRECISION,
ADD COLUMN     "serverWpm" INTEGER;

-- AlterTable
ALTER TABLE "Score" ADD COLUMN     "flagged" BOOLEAN NOT NULL DEFAULT false;
