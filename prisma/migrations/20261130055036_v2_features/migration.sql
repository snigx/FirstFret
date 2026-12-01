-- AlterTable
ALTER TABLE "UserSettings" ADD COLUMN     "week1GuideDismissed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "zenMode" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "JournalEntry" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "instrument" "InstrumentType" NOT NULL,
    "mediaType" TEXT NOT NULL DEFAULT 'AUDIO',
    "storagePath" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "durationSeconds" INTEGER NOT NULL,
    "milestoneTag" TEXT NOT NULL DEFAULT 'CUSTOM',
    "chordOrSongRef" TEXT,
    "bpm" INTEGER,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JournalEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SrsCard" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "cardType" TEXT NOT NULL,
    "itemKey" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "stability" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "difficulty" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "elapsedDays" INTEGER NOT NULL DEFAULT 0,
    "scheduledDays" INTEGER NOT NULL DEFAULT 0,
    "reps" INTEGER NOT NULL DEFAULT 0,
    "lapses" INTEGER NOT NULL DEFAULT 0,
    "state" INTEGER NOT NULL DEFAULT 0,
    "lastReviewAt" TIMESTAMP(3),

    CONSTRAINT "SrsCard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JamTrackPreset" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "title" TEXT NOT NULL,
    "style" TEXT NOT NULL,
    "instrument" "InstrumentType" NOT NULL,
    "bpm" INTEGER NOT NULL,
    "timeSignature" TEXT NOT NULL DEFAULT '4/4',
    "progressionJson" JSONB NOT NULL,
    "isPublic" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JamTrackPreset_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "JournalEntry_userId_instrument_createdAt_idx" ON "JournalEntry"("userId", "instrument", "createdAt");

-- CreateIndex
CREATE INDEX "SrsCard_profileId_dueAt_idx" ON "SrsCard"("profileId", "dueAt");

-- CreateIndex
CREATE UNIQUE INDEX "SrsCard_profileId_cardType_itemKey_key" ON "SrsCard"("profileId", "cardType", "itemKey");

-- CreateIndex
CREATE INDEX "JamTrackPreset_instrument_isPublic_idx" ON "JamTrackPreset"("instrument", "isPublic");

-- AddForeignKey
ALTER TABLE "JournalEntry" ADD CONSTRAINT "JournalEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SrsCard" ADD CONSTRAINT "SrsCard_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "InstrumentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JamTrackPreset" ADD CONSTRAINT "JamTrackPreset_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
