-- CreateIndex
CREATE INDEX "DrillRecord_userId_instrument_recordedAt_idx" ON "DrillRecord"("userId", "instrument", "recordedAt" DESC);

-- CreateIndex
CREATE INDEX "DrillRecord_userId_instrument_drillType_targetKey_recordedA_idx" ON "DrillRecord"("userId", "instrument", "drillType", "targetKey", "recordedAt" DESC);

-- CreateIndex
CREATE INDEX "EarTrainingScore_userId_instrument_recordedAt_idx" ON "EarTrainingScore"("userId", "instrument", "recordedAt" DESC);

-- CreateIndex
CREATE INDEX "JamTrackPreset_userId_idx" ON "JamTrackPreset"("userId");

-- CreateIndex
CREATE INDEX "JournalEntry_userId_createdAt_idx" ON "JournalEntry"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "PracticeSession_userId_completedAt_idx" ON "PracticeSession"("userId", "completedAt" DESC);

-- CreateIndex
CREATE INDEX "Song_isPublic_instrument_idx" ON "Song"("isPublic", "instrument");

-- CreateIndex
CREATE INDEX "Song_createdByUserId_instrument_idx" ON "Song"("createdByUserId", "instrument");

-- CreateIndex
CREATE INDEX "UserLessonProgress_profileId_completed_idx" ON "UserLessonProgress"("profileId", "completed");

-- CreateIndex
CREATE INDEX "UserLessonProgress_lessonId_idx" ON "UserLessonProgress"("lessonId");

-- CreateIndex
CREATE INDEX "UserSongProgress_songId_idx" ON "UserSongProgress"("songId");

-- Enable Row-Level Security on all public tables so PostgREST (anon/authenticated)
-- cannot read or modify application data directly; Prisma runs server-side via privileged postgres role.
ALTER TABLE "public"."_prisma_migrations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Session" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."UserSettings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."InstrumentProfile" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Lesson" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."UserLessonProgress" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."KnownChord" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."SkillMastery" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."PracticeSession" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."DrillRecord" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Song" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."UserSongProgress" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."EarTrainingScore" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."JournalEntry" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."SrsCard" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."JamTrackPreset" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."_prisma_migrations" FROM anon, authenticated;
REVOKE ALL ON TABLE "public"."User" FROM anon, authenticated;
REVOKE ALL ON TABLE "public"."Session" FROM anon, authenticated;
REVOKE ALL ON TABLE "public"."UserSettings" FROM anon, authenticated;
REVOKE ALL ON TABLE "public"."InstrumentProfile" FROM anon, authenticated;
REVOKE ALL ON TABLE "public"."Lesson" FROM anon, authenticated;
REVOKE ALL ON TABLE "public"."UserLessonProgress" FROM anon, authenticated;
REVOKE ALL ON TABLE "public"."KnownChord" FROM anon, authenticated;
REVOKE ALL ON TABLE "public"."SkillMastery" FROM anon, authenticated;
REVOKE ALL ON TABLE "public"."PracticeSession" FROM anon, authenticated;
REVOKE ALL ON TABLE "public"."DrillRecord" FROM anon, authenticated;
REVOKE ALL ON TABLE "public"."Song" FROM anon, authenticated;
REVOKE ALL ON TABLE "public"."UserSongProgress" FROM anon, authenticated;
REVOKE ALL ON TABLE "public"."EarTrainingScore" FROM anon, authenticated;
REVOKE ALL ON TABLE "public"."JournalEntry" FROM anon, authenticated;
REVOKE ALL ON TABLE "public"."SrsCard" FROM anon, authenticated;
REVOKE ALL ON TABLE "public"."JamTrackPreset" FROM anon, authenticated;
