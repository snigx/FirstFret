"use client";

import React from "react";
import { ArrowDown, ArrowUp, CheckCircle2 } from "lucide-react";
import type { MatchedTunerReading } from "@/core/dsp";

interface TunerMeterProps {
  reading: MatchedTunerReading | null;
  isListening: boolean;
  inTuneProgressPct: number;
}

export function TunerMeter({
  reading,
  isListening,
  inTuneProgressPct,
}: TunerMeterProps) {
  const clampedCents = reading
    ? Math.max(-50, Math.min(50, reading.cents))
    : 0;
  // Map -50..+50 cents to -55deg..+55deg needle angle
  const angleDeg = (clampedCents / 50) * 55;

  const direction = reading?.guidance.direction;
  const isInTune = direction === "in-tune";
  const roundedCents = reading ? Math.round(reading.cents) : 0;

  return (
    <div className="h-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-5 sm:p-6 flex flex-col items-center justify-between space-y-4">
      {/* Semicircular SVG Needle Gauge */}
      <div className="w-full max-w-[320px]">
        <svg viewBox="0 0 240 135" className="w-full h-auto" aria-hidden="true">
          {/* Outer Scale Arc */}
          <path
            d="M 24 120 A 96 96 0 0 1 216 120"
            fill="none"
            stroke="#334155"
            strokeWidth="10"
            strokeLinecap="round"
          />
          {/* Center Green Zone (-5 to +5 cents) */}
          <path
            d="M 110 24.5 A 96 96 0 0 1 130 24.5"
            fill="none"
            stroke="#10b981"
            strokeWidth="12"
            strokeLinecap="round"
          />
          {/* Tick labels */}
          <text x="20" y="132" fontSize="10" fill="#94a3b8" textAnchor="middle">
            -50
          </text>
          <text x="120" y="14" fontSize="10" fill="#10b981" textAnchor="middle">
            0
          </text>
          <text x="220" y="132" fontSize="10" fill="#94a3b8" textAnchor="middle">
            +50
          </text>

          {/* Animated Needle */}
          <g
            transform={`translate(120, 120) rotate(${reading ? angleDeg : 0})`}
            style={{ transition: "transform 70ms linear" }}
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="-86"
              stroke={
                !reading
                  ? "#475569"
                  : isInTune
                    ? "#10b981"
                    : Math.abs(clampedCents) <= 15
                      ? "#f59e0b"
                      : "#ef4444"
              }
              strokeWidth="4"
              strokeLinecap="round"
            />
            <circle cx="0" cy="0" r="7" fill="#f8fafc" />
          </g>
        </svg>
      </div>

      {/* Primary Note & Frequency Readout */}
      <div className="text-center space-y-1">
        <div
          data-testid="tuner-note"
          className={`text-5xl font-extrabold tracking-tight tabular-nums ${
            !reading
              ? "text-slate-400 dark:text-slate-600"
              : isInTune
                ? "text-emerald-400"
                : "text-slate-900 dark:text-white"
          }`}
        >
          {reading ? reading.targetNote : "--"}
        </div>

        <div className="flex items-center justify-center gap-3 text-sm text-slate-500 dark:text-slate-400 tabular-nums">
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

      {/* Accessible Non-Color Guidance Badge */}
      <div
        data-testid="tuner-guidance"
        className={`w-full min-h-[48px] px-4 py-2.5 rounded-xl border flex items-center justify-center gap-2 text-sm font-semibold ${
          !reading
            ? "border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400"
            : isInTune
              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-400"
              : "border-amber-500/40 bg-amber-500/10 text-amber-400"
        }`}
      >
        {!reading ? (
          <span>
            {isListening
              ? "Pluck an open string clearly..."
              : "Tap Start Microphone or click any string peg"}
          </span>
        ) : isInTune ? (
          <>
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span>{reading.guidance.label}</span>
          </>
        ) : direction === "up" ? (
          <>
            <ArrowUp className="h-5 w-5 shrink-0" />
            <span>{reading.guidance.label}</span>
          </>
        ) : (
          <>
            <ArrowDown className="h-5 w-5 shrink-0" />
            <span>{reading.guidance.label}</span>
          </>
        )}
      </div>

      {/* In-tune 600ms lock bar */}
      <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-surface-800 overflow-hidden">
        <div
          className="h-full bg-emerald-500 transition-all duration-75"
          style={{ width: `${inTuneProgressPct}%` }}
        />
      </div>
    </div>
  );
}
