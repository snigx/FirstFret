import { redirect } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  Compass,
  Ear,
  Flame,
  Mic,
  Music,
  Shield,
  Sliders,
} from "lucide-react";
import { getCurrentSessionUser } from "@/lib/auth";
import { getCachedAllLessons, getCachedPublicSongs } from "@/lib/catalog-cache";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/AppShell";
import { Week1SurvivalCard } from "@/components/Week1SurvivalCard";
import { getTuningById } from "@/core/tunings/presets";
import { generateDailyRoutine } from "@/core/practice/routine";
import { filterPlayableSongs } from "@/core/chordpro";

export default async function DashboardPage() {
  const user = await getCurrentSessionUser();
  if (!user) {
    redirect("/login");
  }
  if (!user.settings?.onboardingCompleted) {
    redirect("/onboarding");
  }

  const activeInstrument = user.settings.activeInstrument;
  const activeProfile =
    user.instrumentProfiles.find((p) => p.instrument === activeInstrument) ??
    user.instrumentProfiles[0];

  const tuning = activeProfile
    ? getTuningById(activeProfile.activeTuningId)
    : undefined;

  const targetLevel = activeProfile?.level ?? "BEGINNER";

  const [allLessons, publicSongs, customSongs, recentDrills, completedLessonsCount, earScores] =
    await Promise.all([
      getCachedAllLessons(),
      getCachedPublicSongs(),
      prisma.song.findMany({
        where: {
          instrument: activeInstrument,
          isPublic: false,
          createdByUserId: user.id,
        },
        select: {
          id: true,
          slug: true,
          title: true,
          artist: true,
          instrument: true,
          level: true,
          bpm: true,
          timeSignature: true,
          tuningId: true,
          capo: true,
          strummingPattern: true,
          requiredChords: true,
          isPublic: true,
        },
      }),
      prisma.drillRecord.findMany({
        where: { userId: user.id, instrument: activeInstrument },
        orderBy: { recordedAt: "desc" },
        take: 5,
      }),
      activeProfile
        ? prisma.userLessonProgress.count({
          where: { profileId: activeProfile.id, completed: true },
        })
        : Promise.resolve(0),
      prisma.earTrainingScore.findMany({
        where: { userId: user.id, instrument: activeInstrument },
        orderBy: { recordedAt: "desc" },
        take: 10,
      }),
    ]);

  const recommendedLessons = allLessons
    .filter(
      (l) => l.instrument === activeInstrument && l.level === targetLevel
    )
    .sort((a, b) => a.moduleNumber - b.moduleNumber || a.lessonOrder - b.lessonOrder)
    .slice(0, 3);

  const songs = [
    ...customSongs,
    ...publicSongs.filter((s) => s.instrument === activeInstrument),
  ];
  const knownChordNames = activeProfile?.knownChords.map((c) => c.chordName) ?? [];
  const { playable: playableSongs } = filterPlayableSongs(songs, knownChordNames);
  const earAccuracy =
    earScores.length > 0
      ? Math.round(
        (earScores.reduce((acc, s) => acc + s.correct, 0) /
          Math.max(1, earScores.reduce((acc, s) => acc + s.total, 0))) *
        100
      )
      : null;

  const dailyRoutine = generateDailyRoutine({
    instrument: activeInstrument,
    level: activeProfile?.level ?? "BEGINNER",
    knownChords: activeProfile?.knownChords.map((c) => c.chordName) ?? [],
    skillMasteries: activeProfile?.skillMasteries ?? [],
    songs,
    durationMinutes:
      user.settings.dailyGoalMinutes === 10 ||
        user.settings.dailyGoalMinutes === 20 ||
        user.settings.dailyGoalMinutes === 30
        ? user.settings.dailyGoalMinutes
        : 15,
  });

  const topMasteries = [...(activeProfile?.skillMasteries ?? [])].sort(
    (a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()
  );

  const isZenMode = Boolean(user.settings.zenMode);
  const withinWeek1 =
    Date.now() - user.createdAt.getTime() <= 7 * 86_400_000;
  const showWeek1Card =
    (activeProfile?.level ?? "BEGINNER") === "BEGINNER" &&
    !user.settings.week1GuideDismissed &&
    withinWeek1;

  return (
    <AppShell
      userName={user.name}
      userEmail={user.email}
      initialSettings={{
        activeInstrument: user.settings.activeInstrument,
        handedness: user.settings.handedness,
        theme: user.settings.theme === "light" ? "light" : "dark",
        noMicMode: user.settings.noMicMode,
        audioLatencyOffsetMs: user.settings.audioLatencyOffsetMs,
        zenMode: isZenMode,
      }}
    >
      <div className="space-y-6">
        {/* Welcome & Streak Header */}
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Welcome back{user.name ? `, ${user.name}` : ""}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {activeInstrument === "GUITAR" ? "Guitar" : "Ukulele"} ·{" "}
              <span className="capitalize">
                {(activeProfile?.level ?? "BEGINNER").toLowerCase()}
              </span>{" "}
              {tuning ? `· ${tuning.shortName}` : ""}
            </p>
          </div>
          {!isZenMode ? (
            <div
              data-testid="dashboard-streak-badges"
              className="flex flex-wrap items-center gap-2.5"
            >
              <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900">
                <Flame className="h-5 w-5 text-brand-500" />
                <div>
                  <div className="text-sm font-bold">
                    {user.settings.currentStreakDays} day streak
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Goal: {user.settings.dailyGoalMinutes} min / day
                  </div>
                </div>
              </div>
              <div className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 text-xs font-semibold">
                <Shield className="h-4 w-4 text-sky-400" />
                <span>{user.settings.streakFreezeAvailable} Rest Shield</span>
              </div>
            </div>
          ) : (
            <div
              data-testid="dashboard-zen-badge"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-xs font-semibold text-emerald-300"
            >
              Zen Mode Active · {user.settings.dailyGoalMinutes} min calm focus
            </div>
          )}
        </section>

        {showWeek1Card && <Week1SurvivalCard instrument={activeInstrument} />}

        {/* Today's Guided Practice Card */}
        <section className="rounded-2xl border border-brand-500/30 bg-gradient-to-br from-brand-500/10 to-transparent p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-brand-400">
                Daily Practice Assistant
              </span>
              <h2 className="text-xl font-bold mt-0.5">
                Today&apos;s Practice ({dailyRoutine.totalMinutes} min)
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {dailyRoutine.focusSummary}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/practice"
                className="min-h-[44px] px-5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold flex items-center gap-2"
              >
                <span>Start Routine</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/practice?tab=omc"
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-surface-800 text-sm font-semibold flex items-center"
              >
                Quick OMC
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {dailyRoutine.blocks.map((block, idx) => (
              <div
                key={block.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-surface-900/90 p-3.5 space-y-1"
              >
                <div className="text-xs font-semibold text-brand-400">
                  {idx + 1}. {Math.round(block.durationSeconds / 60)} min
                </div>
                <div className="text-sm font-semibold">{block.title}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Quick Actions Grid */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              href: "/tuner",
              title: "Tune Up",
              subtitle: tuning ? tuning.shortName : "Standard",
              icon: Mic,
            },
            {
              href: "/practice",
              title: "Practice Drills",
              subtitle: "OMC & Chord Perfect",
              icon: Flame,
            },
            {
              href: "/chords",
              title: "Chord Library",
              subtitle: `${knownChordNames.length} known chords`,
              icon: Sliders,
            },
            {
              href: "/fretboard",
              title: "Scale Fretboard",
              subtitle: "15-fret interactive",
              icon: Compass,
            },
            {
              href: "/learn",
              title: "Lessons",
              subtitle: `${completedLessonsCount} completed`,
              icon: BookOpen,
            },
            {
              href: "/ear-training",
              title: "Ear Training",
              subtitle: earAccuracy !== null ? `${earAccuracy}% accuracy` : "Intervals & Chords",
              icon: Ear,
            },
          ].map(({ href, title, subtitle, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-4 flex items-center justify-between hover:border-brand-500/60 transition-colors min-h-[80px]"
            >
              <div className="flex items-center gap-3">
                <span className="h-10 w-10 rounded-xl bg-brand-500/15 text-brand-500 flex items-center justify-center shrink-0">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <div className="font-semibold text-sm">{title}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {subtitle}
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-brand-400 transition-colors" />
            </Link>
          ))}
        </section>

        {/* Skill Mastery & Drill Stats */}
        <section
          data-testid="dashboard-mastery"
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Award className="h-5 w-5 text-amber-400" />
              <span>Skill Mastery &amp; Recent Drills</span>
            </h2>
            <div className="flex items-center gap-3 text-xs">
              <span className="text-slate-400">
                {playableSongs.length} playable songs
              </span>
              <Link
                href="/songs"
                className="min-h-[44px] min-w-[44px] px-2 font-semibold text-brand-400 hover:underline flex items-center justify-center gap-1"
              >
                <Music className="h-3.5 w-3.5" />
                <span>Songs</span>
              </Link>
            </div>
          </div>

          {topMasteries.length === 0 && recentDrills.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Complete your first One-Minute Changes drill to start tracking micro-progress!
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {topMasteries.slice(0, 4).map((skill) => (
                <div
                  key={skill.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-surface-800/60 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between text-sm font-semibold">
                    <span>{skill.displayName}</span>
                    <span className="text-brand-400">
                      {skill.bestMetric ?? 0} / min ({skill.masteryScore}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-surface-700 overflow-hidden">
                    <div
                      className="h-full bg-brand-500"
                      style={{ width: `${skill.masteryScore}%` }}
                    />
                  </div>
                </div>
              ))}

              {recentDrills.length > 0 && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-surface-800/60 p-4 space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Recent Drill Scores
                  </div>
                  <ul className="space-y-1.5 text-sm">
                    {recentDrills.slice(0, 3).map((d) => (
                      <li
                        key={d.id}
                        className="flex items-center justify-between"
                      >
                        <span>
                          {d.drillType} · {d.targetKey.replace("-", " ↔ ")}
                        </span>
                        <span className="font-bold text-emerald-400">
                          {d.score}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Recommended Next Lessons */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Recommended Lessons</h2>
            <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-brand-500/15 text-brand-500 capitalize">
              {(activeProfile?.level ?? "BEGINNER").toLowerCase()} Track
            </span>
          </div>

          {recommendedLessons.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Run <code className="text-brand-400">npm run db:seed</code> to load the 3-tier Guitar &amp; Ukulele curriculum.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {recommendedLessons.map((lesson) => (
                <Link
                  key={lesson.id}
                  href={`/learn/${activeInstrument.toLowerCase()}/${lesson.id}`}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-surface-800/60 hover:border-brand-500/60 p-4 space-y-2 transition-colors"
                >
                  <div className="text-xs font-medium text-brand-500">
                    Module {lesson.moduleNumber} · {lesson.estimatedMinutes} min
                  </div>
                  <h3 className="font-semibold text-sm">{lesson.title}</h3>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {lesson.teachesChords.map((chord) => (
                      <span
                        key={chord}
                        className="px-2 py-0.5 rounded-md bg-slate-200 dark:bg-surface-700 text-xs font-mono"
                      >
                        {chord}
                      </span>
                    ))}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
