"use client";

import React from "react";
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
import { AppShell } from "@/components/AppShell";
import { Week1SurvivalCard } from "@/components/Week1SurvivalCard";
import { useAppStore, type InstrumentType } from "@/store/useAppStore";

export interface DashboardInstrumentView {
  instrument: InstrumentType;
  levelLabel: string;
  tuningShortName: string;
  dailyRoutine: {
    totalMinutes: number;
    focusSummary: string;
    blocks: Array<{
      id: string;
      durationSeconds: number;
      title: string;
    }>;
  };
  knownChordCount: number;
  completedLessonsCount: number;
  earAccuracy: number | null;
  playableSongsCount: number;
  topMasteries: Array<{
    id: string;
    displayName: string;
    bestMetric: number | null;
    masteryScore: number;
    formattedMetric: string;
  }>;
  recentDrills: Array<{
    id: string;
    label: string;
    formattedTarget: string;
    formattedScore: string;
  }>;
  recommendedLessons: Array<{
    id: string;
    moduleNumber: number;
    estimatedMinutes: number;
    title: string;
    teachesChords: string[];
  }>;
}

interface DashboardClientProps {
  userName?: string | null;
  userEmail?: string | null;
  initialSettings: {
    activeInstrument: InstrumentType;
    handedness: "RIGHT" | "LEFT";
    theme: "dark" | "light";
    noMicMode: boolean;
    audioLatencyOffsetMs: number;
    zenMode: boolean;
  };
  currentStreakDays: number;
  dailyGoalMinutes: number;
  streakFreezeAvailable: number;
  withinWeek1: boolean;
  week1GuideDismissed: boolean;
  viewsByInstrument: Record<InstrumentType, DashboardInstrumentView>;
}

export function DashboardClient({
  userName,
  userEmail,
  initialSettings,
  currentStreakDays,
  dailyGoalMinutes,
  streakFreezeAvailable,
  withinWeek1,
  week1GuideDismissed,
  viewsByInstrument,
}: DashboardClientProps) {
  const storeHydrated = useAppStore((s) => s.hydrated);
  const storeInstrument = useAppStore((s) => s.activeInstrument);
  const storeZenMode = useAppStore((s) => s.zenMode);
  const activeInstrument = storeHydrated
    ? storeInstrument
    : initialSettings.activeInstrument;

  const view = viewsByInstrument[activeInstrument] ?? viewsByInstrument.GUITAR;
  const showWeek1Card =
    view.levelLabel === "beginner" && !week1GuideDismissed && withinWeek1;
  const isZenMode = storeHydrated ? storeZenMode : initialSettings.zenMode;

  return (
    <AppShell
      userName={userName}
      userEmail={userEmail}
      initialSettings={initialSettings}
    >
      <div className="space-y-6">
        {/* Welcome & Streak Header */}
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Welcome back{userName ? `, ${userName}` : ""}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              {activeInstrument === "GUITAR" ? "Guitar" : "Ukulele"} ·{" "}
              <span className="capitalize">{view.levelLabel}</span>{" "}
              {view.tuningShortName ? `· ${view.tuningShortName}` : ""}
            </p>
          </div>
          {!isZenMode ? (
            <div
              data-testid="dashboard-streak-badges"
              className="flex flex-wrap items-center gap-2.5"
            >
              <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900">
                <Flame className="h-5 w-5 text-brand-700 dark:text-brand-400" />
                <div>
                  <div className="text-sm font-bold">
                    {currentStreakDays} day streak
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400">
                    Goal: {dailyGoalMinutes} min / day
                  </div>
                </div>
              </div>
              <div className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 text-xs font-semibold">
                <Shield className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                <span>{streakFreezeAvailable} Rest Shield</span>
              </div>
            </div>
          ) : (
            <div
              data-testid="dashboard-zen-badge"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl border border-emerald-600/30 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 text-xs font-semibold text-emerald-800 dark:text-emerald-300"
            >
              Zen Mode Active · {dailyGoalMinutes} min calm focus
            </div>
          )}
        </section>

        {showWeek1Card && <Week1SurvivalCard instrument={activeInstrument} />}

        {/* Today's Guided Practice Card */}
        <section className="rounded-2xl border border-brand-500/30 bg-gradient-to-br from-brand-500/10 to-transparent p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-brand-700 dark:text-brand-400">
                Daily Practice Assistant
              </span>
              <h2 className="text-xl font-bold mt-0.5">
                Today&apos;s Practice ({view.dailyRoutine.totalMinutes} min)
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {view.dailyRoutine.focusSummary}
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
            {view.dailyRoutine.blocks.map((block, idx) => (
              <div
                key={block.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900/90 p-3.5 space-y-1"
              >
                <div className="text-xs font-semibold text-brand-700 dark:text-brand-400">
                  {idx + 1}. {Math.round(block.durationSeconds / 60)} min
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {block.title}
                </div>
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
              subtitle: view.tuningShortName || "Standard",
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
              subtitle: `${view.knownChordCount} known chords`,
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
              subtitle: `${view.completedLessonsCount} completed`,
              icon: BookOpen,
            },
            {
              href: "/ear-training",
              title: "Ear Training",
              subtitle:
                view.earAccuracy !== null
                  ? `${view.earAccuracy}% accuracy`
                  : "Intervals & Chords",
              icon: Ear,
            },
          ].map(({ href, title, subtitle, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-4 flex items-center justify-between hover:border-brand-500/60 transition-colors min-h-[80px]"
            >
              <div className="flex items-center gap-3">
                <span className="h-10 w-10 rounded-xl bg-brand-500/15 text-brand-700 dark:text-brand-400 flex items-center justify-center shrink-0">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <div className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                    {title}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400">
                    {subtitle}
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-500 dark:text-slate-400 group-hover:text-brand-700 dark:group-hover:text-brand-400 transition-colors" />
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
              <Award className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              <span>Skill Mastery &amp; Recent Drills</span>
            </h2>
            <div className="flex items-center gap-3 text-xs">
              <span className="text-slate-600 dark:text-slate-400">
                {view.playableSongsCount} playable songs
              </span>
              <Link
                href="/songs"
                className="min-h-[44px] min-w-[44px] px-2 font-semibold text-brand-700 dark:text-brand-400 hover:underline flex items-center justify-center gap-1"
              >
                <Music className="h-3.5 w-3.5" />
                <span>Songs</span>
              </Link>
            </div>
          </div>

          {view.topMasteries.length === 0 && view.recentDrills.length === 0 ? (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Complete your first One-Minute Changes drill to start tracking micro-progress!
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {view.topMasteries.slice(0, 4).map((skill) => (
                <div
                  key={skill.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-surface-800/60 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between text-sm font-semibold">
                    <span>{skill.displayName}</span>
                    <span className="text-brand-700 dark:text-brand-400">
                      {skill.formattedMetric}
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

              {view.recentDrills.length > 0 && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-surface-800/60 p-4 space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                    Recent Drill Scores
                  </div>
                  <ul className="space-y-1.5 text-sm">
                    {view.recentDrills.slice(0, 3).map((d) => (
                      <li
                        key={d.id}
                        className="flex items-center justify-between gap-2"
                      >
                        <span className="truncate">
                          <span className="font-medium">{d.label}</span> ·{" "}
                          <span className="text-slate-600 dark:text-slate-300">
                            {d.formattedTarget}
                          </span>
                        </span>
                        <span className="font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                          {d.formattedScore}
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
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-brand-500/15 text-brand-700 dark:text-brand-400 capitalize">
              {view.levelLabel} Track
            </span>
          </div>

          {view.recommendedLessons.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-600/25 bg-emerald-50 dark:bg-emerald-500/10 p-4 text-sm text-emerald-900 dark:text-emerald-200">
              <span>
                You&apos;ve completed all recommended lessons for {activeInstrument === "GUITAR" ? "Guitar" : "Ukulele"}! Keep sharpening your songs, ear training, and speed drills.
              </span>
              <Link
                href="/learn"
                className="min-h-[44px] px-4 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold flex items-center"
              >
                Browse Curriculum
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {view.recommendedLessons.map((lesson) => (
                <Link
                  key={lesson.id}
                  href={`/learn/${activeInstrument.toLowerCase()}/${lesson.id}`}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-surface-800/60 hover:border-brand-500/60 p-4 space-y-2 transition-colors"
                >
                  <div className="text-xs font-semibold text-brand-700 dark:text-brand-400">
                    Module {lesson.moduleNumber} · {lesson.estimatedMinutes} min
                  </div>
                  <h3 className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                    {lesson.title}
                  </h3>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {lesson.teachesChords.map((chord) => (
                      <span
                        key={chord}
                        className="px-2 py-0.5 rounded-md bg-slate-200 dark:bg-surface-700 text-slate-800 dark:text-slate-100 text-xs font-mono"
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
