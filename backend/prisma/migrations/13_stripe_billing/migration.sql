-- CreateTable
CREATE TABLE "stripe_events" (
    "id" TEXT NOT NULL,
    "processed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stripe_events_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "stripe_events" ENABLE ROW LEVEL SECURITY;
