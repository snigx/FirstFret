"use client";

import React, { useState } from "react";
import { CheckCircle2, Headphones, Sparkles, X } from "lucide-react";

interface Week1SurvivalCardProps {
  instrument: "GUITAR" | "UKULELE";
}

export function Week1SurvivalCard({ instrument }: Week1SurvivalCardProps) {
  const [dismissed, setDismissed] = useState(false);
  const [dismissing, setDismissing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (dismissed) return null;

  async function handleDismiss() {
    if (dismissing) return;
    setErrorMsg(null);
    setDismissing(true);
    setDismissed(true);
    try {
      const res = await fetch("/api/me/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ week1GuideDismissed: true }),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
    } catch {
      setDismissed(false);
      setErrorMsg("Could not dismiss guide right now. Please try again.");
    } finally {
      setDismissing(false);
    }
  }

  return (
    <section
      data-testid="week1-survival-card"
      className="rounded-2xl border border-emerald-600/30 dark:border-emerald-500/35 bg-gradient-to-br from-emerald-50 via-white to-white dark:from-emerald-500/10 dark:via-surface-900 dark:to-surface-900 p-5 space-y-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-0.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            <Sparkles className="h-3.5 w-3.5" />
            Week-1 Ergonomics &amp; Callus Survival Guide
          </span>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Protect your fingertips &amp; lock in your Day 1–7 habit
          </h2>
        </div>
        <button
          type="button"
          data-testid="dismiss-week1-card-btn"
          aria-label="Dismiss Week-1 Survival Guide"
          disabled={dismissing}
          onClick={() => void handleDismiss()}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-surface-800 text-slate-600 dark:text-slate-300 shrink-0 disabled:opacity-50"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300"
        >
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900/80 p-3 space-y-1">
          <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            Light-Touch Pressure Test
          </div>
          <p className="text-slate-600 dark:text-slate-400">
            Place your finger right behind the metal fret wire and press just hard enough for a clean note—never white-knuckle squeeze.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900/80 p-3 space-y-1">
          <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            Short Fretting Nails
          </div>
          <p className="text-slate-600 dark:text-slate-400">
            Keep fretting-hand fingernails trimmed short so your fingertips stand upright and don&apos;t mute neighboring {instrument === "GUITAR" ? "guitar" : "ukulele"} strings.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900/80 p-3 space-y-1">
          <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            Days 1–3: 10-Min Cap
          </div>
          <p className="text-slate-600 dark:text-slate-400">
            Stop at 10 minutes on Days 1–3 before fingertips turn tender; 5–7 short sessions beat one marathon hour.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900/80 p-3 space-y-1">
          <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
            <Headphones className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
            Use Wired Headphones
          </div>
          <p className="text-slate-600 dark:text-slate-400">
            Bluetooth adds 80–200 ms lag on clicks and tuning cues. Plug in wired headphones or play acoustic aloud for tightest timing.
          </p>
        </div>
      </div>
    </section>
  );
}
