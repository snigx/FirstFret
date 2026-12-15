"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Mic,
  Pause,
} from "lucide-react";
import type { MatchedTunerReading } from "@/core/dsp";
import type { StringSpec } from "@/core/tunings/presets";

interface TunerMeterProps {
  reading: MatchedTunerReading | null;
  isListening: boolean;
  micError?: string | null;
  inTuneProgressPct: number;
  strings: StringSpec[];
  tunedStrings: number[];
  onToggleMic: () => void;
}

export function TunerMeter({
  reading,
  isListening,
  micError,
  inTuneProgressPct,
  strings,
  tunedStrings,
  onToggleMic,
}: TunerMeterProps) {
  const clampedCents = reading
    ? Math.max(-50, Math.min(50, reading.cents))
    : 0;
  // Map -50..+50 cents cleanly onto 6%..94% horizontal track position
  const indicatorLeftPct = 50 + (clampedCents / 50) * 44;

  const direction = reading?.guidance.direction;
  const isInTune = direction === "in-tune";
  const isNear = Boolean(reading) && Math.abs(clampedCents) <= 15 && !isInTune;
  const roundedCents = reading ? Math.round(reading.cents) : 0;
  const allTuned = strings.length > 0 && tunedStrings.length >= strings.length;

  const cardGlowClass = !reading
    ? "border-slate-200 dark:border-slate-800"
    : isInTune
      ? "border-emerald-500/60 shadow-[0_0_28px_rgba(16,185,129,0.22)]"
      : isNear
        ? "border-amber-500/50 shadow-[0_0_22px_rgba(245,158,11,0.16)]"
        : "border-red-500/40 shadow-[0_0_20px_rgba(239,68,68,0.14)]";

  return (
    <div
      className={`h-full rounded-2xl border bg-white dark:bg-surface-900 p-5 sm:p-6 flex flex-col justify-between space-y-5 transition-all ${cardGlowClass}`}
    >
      {/* Top Status Strip + Pause Pill when Active */}
      <div className="flex items-center justify-between gap-2 min-h-[44px]">
        <div className="flex items-center gap-2 text-xs font-semibold">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              isListening
                ? "bg-emerald-400 animate-pulse"
                : "bg-slate-400 dark:bg-slate-600"
            }`}
          />
          <span className="text-slate-500 dark:text-slate-400">
            {isListening ? "Listening Live (Local Browser DSP)" : "Microphone Paused"}
          </span>
        </div>

        {isListening && (
          <button
            type="button"
            data-testid="tuner-mic-toggle"
            onClick={onToggleMic}
            className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-red-400 text-xs font-semibold flex items-center gap-1.5 text-slate-600 dark:text-slate-200"
          >
            <Pause className="h-3.5 w-3.5" />
            <span>Pause Mic</span>
          </button>
        )}
      </div>

      {/* Main Meter Body: Centered Zero-Friction CTA when Paused OR Horizontal Pitch Ribbon */}
      {!isListening ? (
        <div className="flex-1 flex flex-col items-center justify-center py-6 space-y-4 text-center">
          <button
            type="button"
            data-testid="tuner-mic-toggle"
            onClick={onToggleMic}
            className="min-h-[56px] min-w-[220px] px-7 py-4 rounded-2xl bg-brand-500 hover:bg-brand-600 text-white font-bold text-base shadow-[0_0_24px_rgba(194,65,12,0.35)] flex items-center justify-center gap-2.5"
          >
            <Mic className="h-5 w-5" />
            <span>Tap to Start Tuning</span>
          </button>
          {micError ? (
            <p
              role="alert"
              className="text-xs text-red-600 dark:text-red-300 max-w-sm font-medium"
            >
              {micError}
            </p>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs">
              Processed locally in your browser — or tap any peg on the headstock to tune by ear.
            </p>
          )}
        </div>
      ) : (
        <div className="flex-1 flex flex-col justify-center space-y-5">
          {/* Primary Note Readout + Secondary Telemetry */}
          <div className="text-center space-y-1">
            <div
              data-testid="tuner-note"
              className={`text-6xl font-extrabold tracking-tight tabular-nums leading-none ${
                !reading
                  ? "text-slate-400 dark:text-slate-600"
                  : isInTune
                    ? "text-emerald-700 dark:text-emerald-400"
                    : isNear
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-slate-900 dark:text-white"
              }`}
            >
              {reading ? reading.targetNote : "--"}
            </div>
            <div className="flex items-center justify-center gap-3 text-xs sm:text-sm text-slate-500 dark:text-slate-400 tabular-nums pt-1">
              <span data-testid="tuner-freq">
                {reading ? `${reading.frequencyHz.toFixed(2)} Hz` : "0.00 Hz"}
              </span>
              <span>·</span>
              <span data-testid="tuner-cents">
                {reading
                  ? `${roundedCents >= 0 ? `+${roundedCents}` : roundedCents} cents`
                  : "0 cents"}
              </span>
            </div>
          </div>

          {/* Horizontal Sliding Pitch Ribbon (GuitarTuna / Fender Tune Style) */}
          <div className="space-y-1.5">
            <div className="relative h-14 w-full rounded-2xl bg-slate-100 dark:bg-surface-950 border border-slate-200 dark:border-slate-800 overflow-hidden px-3 flex items-center">
              {/* Background zone ticks */}
              <div className="w-full h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 relative">
                {/* Glowing Emerald Center Target Zone (-5..+5 cents) */}
                <div
                  className={`absolute top-1/2 -translate-y-1/2 left-1/2 -translate-x-1/2 w-[10%] h-4 rounded-full transition-colors ${
                    isInTune
                      ? "bg-emerald-400/50 ring-2 ring-emerald-400"
                      : "bg-emerald-500/25 border border-emerald-500/50"
                  }`}
                />
                {/* Center 0 tick line */}
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-0.5 h-8 bg-emerald-400/80" />
              </div>

              {/* Sliding Bubble Needle */}
              <div
                aria-hidden="true"
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 transition-all duration-75"
                style={{ left: `${reading ? indicatorLeftPct : 50}%` }}
              >
                <div
                  className={`h-8 w-8 rounded-full border-2 shadow-lg flex items-center justify-center transition-colors ${
                    !reading
                      ? "bg-slate-600/60 border-slate-400/50 scale-75"
                      : isInTune
                        ? "bg-emerald-500 border-white scale-110 shadow-emerald-500/40"
                        : isNear
                          ? "bg-amber-500 border-amber-100"
                          : "bg-red-500 border-red-100"
                  }`}
                >
                  <div className="h-2.5 w-2.5 rounded-full bg-white" />
                </div>
              </div>
            </div>

            <div className="flex justify-between text-[11px] font-mono text-slate-600 dark:text-slate-400 px-1">
              <span>-50¢ Flat</span>
              <span className="text-emerald-700 dark:text-emerald-400 font-bold">0¢</span>
              <span>+50¢ Sharp</span>
            </div>
          </div>

          {/* Plain-English Action Guidance Pill */}
          <div
            data-testid="tuner-guidance"
            className={`w-full min-h-[48px] px-4 py-2.5 rounded-xl border flex items-center justify-center gap-2 text-sm font-bold ${
              !reading
                ? "border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-medium"
                : isInTune
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                  : isNear
                    ? "border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300"
                    : "border-red-500/40 bg-red-500/15 text-red-700 dark:text-red-300"
            }`}
          >
            {!reading ? (
              <span>Pluck an open string clearly...</span>
            ) : isInTune ? (
              <>
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                <span>IN TUNE ✓</span>
              </>
            ) : direction === "up" ? (
              <>
                <ArrowLeft className="h-4 w-4 shrink-0" />
                <span>Too Low · Tighten Peg</span>
              </>
            ) : (
              <>
                <span>Too High · Loosen Peg</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </>
            )}
          </div>

          {/* In-tune 600ms Lock Progress Bar */}
          <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-surface-800 overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-75"
              style={{ width: `${inTuneProgressPct}%` }}
            />
          </div>
        </div>
      )}

      {/* All-Strings Tuned Progress Strip */}
      <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
        <div
          data-testid="tuner-strings-strip"
          className="grid gap-1.5"
          style={{
            gridTemplateColumns: `repeat(${Math.max(4, strings.length)}, minmax(0, 1fr))`,
          }}
        >
          {strings.map((s) => {
            const tuned = tunedStrings.includes(s.stringNumber);
            const active = reading?.matchedString?.stringNumber === s.stringNumber;
            return (
              <div
                key={s.stringNumber}
                className={`rounded-lg py-1.5 px-1 text-center text-xs font-bold border transition-colors ${
                  tuned
                    ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                    : active
                      ? "border-brand-500 bg-brand-500/15 text-brand-700 dark:text-brand-400"
                      : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400"
                }`}
              >
                <div className="flex items-center justify-center gap-0.5">
                  <span>{s.note}</span>
                  {tuned && <Check className="h-3 w-3 text-emerald-700 dark:text-emerald-400" />}
                </div>
              </div>
            );
          })}
        </div>

        {allTuned && (
          <Link
            href="/practice"
            data-testid="all-strings-tuned-banner"
            className="w-full min-h-[44px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <span>All Strings Tuned! Start Practicing →</span>
          </Link>
        )}
      </div>
    </div>
  );
}
