-- CreateEnum
CREATE TYPE "InstrumentType" AS ENUM ('GUITAR', 'UKULELE');

-- CreateEnum
CREATE TYPE "DifficultyLevel" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED');

-- CreateEnum
CREATE TYPE "Handedness" AS ENUM ('RIGHT', 'LEFT');

-- CreateEnum
CREATE TYPE "UkuleleTuningType" AS ENUM ('HIGH_G', 'LOW_G', 'BARITONE');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserSettings" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "activeInstrument" "InstrumentType" NOT NULL DEFAULT 'GUITAR',
    "handedness" "Handedness" NOT NULL DEFAULT 'RIGHT',
    "theme" TEXT NOT NULL DEFAULT 'dark',
    "noMicMode" BOOLEAN NOT NULL DEFAULT false,
    "audioLatencyOffsetMs" INTEGER NOT NULL DEFAULT 0,
    "dailyGoalMinutes" INTEGER NOT NULL DEFAULT 15,
    "onboardingCompleted" BOOLEAN NOT NULL DEFAULT false,
    "currentStreakDays" INTEGER NOT NULL DEFAULT 0,
    "longestStreakDays" INTEGER NOT NULL DEFAULT 0,
    "streakFreezeAvailable" INTEGER NOT NULL DEFAULT 1,
    "lastPracticeDate" TIMESTAMP(3),

    CONSTRAINT "UserSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InstrumentProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "instrument" "InstrumentType" NOT NULL,
    "level" "DifficultyLevel" NOT NULL DEFAULT 'BEGINNER',
    "activeTuningId" TEXT NOT NULL,
    "ukuleleType" "UkuleleTuningType",
    "guitarStyle" TEXT,

    CONSTRAINT "InstrumentProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lesson" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "instrument" "InstrumentType" NOT NULL,
    "level" "DifficultyLevel" NOT NULL,
    "moduleNumber" INTEGER NOT NULL,
    "moduleTitle" TEXT NOT NULL,
    "lessonOrder" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "estimatedMinutes" INTEGER NOT NULL,
    "contentJson" JSONB NOT NULL,
    "teachesChords" TEXT[],
    "skillKey" TEXT NOT NULL,

    CONSTRAINT "Lesson_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserLessonProgress" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "completedAt" TIMESTAMP(3),
    "lastAccessedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserLessonProgress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KnownChord" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "chordName" TEXT NOT NULL,
    "learnedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "KnownChord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SkillMastery" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "skillKey" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "masteryScore" INTEGER NOT NULL DEFAULT 0,
    "bestMetric" DOUBLE PRECISION,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SkillMastery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PracticeSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "instrument" "InstrumentType" NOT NULL,
    "durationSeconds" INTEGER NOT NULL,
    "blocksCompleted" JSONB NOT NULL,
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PracticeSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DrillRecord" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "instrument" "InstrumentType" NOT NULL,
    "drillType" TEXT NOT NULL,
    "targetKey" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "bpm" INTEGER,
    "accuracyPct" DOUBLE PRECISION,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DrillRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Song" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "artist" TEXT NOT NULL,
    "instrument" "InstrumentType" NOT NULL,
    "ukuleleType" "UkuleleTuningType",
    "level" "DifficultyLevel" NOT NULL,
    "bpm" INTEGER NOT NULL,
    "timeSignature" TEXT NOT NULL DEFAULT '4/4',
    "tuningId" TEXT NOT NULL,
    "capo" INTEGER NOT NULL DEFAULT 0,
    "strummingPattern" TEXT NOT NULL,
    "requiredChords" TEXT[],
    "chordProContent" TEXT NOT NULL,
    "isPublic" BOOLEAN NOT NULL DEFAULT true,
    "createdByUserId" TEXT,

    CONSTRAINT "Song_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserSongProgress" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "songId" TEXT NOT NULL,
    "maxCleanTempoPct" INTEGER NOT NULL DEFAULT 50,
    "playCount" INTEGER NOT NULL DEFAULT 0,
    "isFavorite" BOOLEAN NOT NULL DEFAULT false,
    "lastPlayedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserSongProgress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EarTrainingScore" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "instrument" "InstrumentType" NOT NULL,
    "drillType" TEXT NOT NULL,
    "correct" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EarTrainingScore_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "UserSettings_userId_key" ON "UserSettings"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "InstrumentProfile_userId_instrument_key" ON "InstrumentProfile"("userId", "instrument");

-- CreateIndex
CREATE UNIQUE INDEX "Lesson_slug_key" ON "Lesson"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "UserLessonProgress_profileId_lessonId_key" ON "UserLessonProgress"("profileId", "lessonId");

-- CreateIndex
CREATE UNIQUE INDEX "KnownChord_profileId_chordName_key" ON "KnownChord"("profileId", "chordName");

-- CreateIndex
CREATE UNIQUE INDEX "SkillMastery_profileId_skillKey_key" ON "SkillMastery"("profileId", "skillKey");

-- CreateIndex
CREATE UNIQUE INDEX "Song_slug_key" ON "Song"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "UserSongProgress_profileId_songId_key" ON "UserSongProgress"("profileId", "songId");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserSettings" ADD CONSTRAINT "UserSettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InstrumentProfile" ADD CONSTRAINT "InstrumentProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserLessonProgress" ADD CONSTRAINT "UserLessonProgress_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "InstrumentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserLessonProgress" ADD CONSTRAINT "UserLessonProgress_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KnownChord" ADD CONSTRAINT "KnownChord_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "InstrumentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SkillMastery" ADD CONSTRAINT "SkillMastery_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "InstrumentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PracticeSession" ADD CONSTRAINT "PracticeSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrillRecord" ADD CONSTRAINT "DrillRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Song" ADD CONSTRAINT "Song_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserSongProgress" ADD CONSTRAINT "UserSongProgress_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "InstrumentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserSongProgress" ADD CONSTRAINT "UserSongProgress_songId_fkey" FOREIGN KEY ("songId") REFERENCES "Song"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EarTrainingScore" ADD CONSTRAINT "EarTrainingScore_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
