"use client";

import React, { useState } from "react";
import { Check, Volume2, X } from "lucide-react";
import type { StringSpec, TuningPreset } from "@/core/tunings/presets";

interface HeadstockSvgProps {
  preset: TuningPreset;
  activeStringNumber: number | null;
  lockedStringNumber: number | null;
  tunedStrings: number[];
  onPegClick: (spec: StringSpec) => void;
  onUnlockString?: () => void;
}

export function HeadstockSvg({
  preset,
  activeStringNumber,
  lockedStringNumber,
  tunedStrings,
  onPegClick,
  onUnlockString,
}: HeadstockSvgProps) {
  const isGuitar = preset.instrument === "GUITAR";
  const [guitarLayout, setGuitarLayout] = useState<"3x3" | "6-in-line">("3x3");

  const lockedSpec =
    lockedStringNumber !== null
      ? preset.strings.find((s) => s.stringNumber === lockedStringNumber)
      : null;

  // Order strings for symmetric 3x3 or 2x2 headstock sides vs 6-in-line column
  const leftStrings = isGuitar
    ? guitarLayout === "6-in-line"
      ? [...preset.strings].reverse() // Top-to-bottom 1(E4)..6(E2) along left column
      : [preset.strings[2], preset.strings[1], preset.strings[0]] // 4(D3), 5(A2), 6(E2)
    : [preset.strings[1], preset.strings[0]]; // 3(C4), 4(G4/G3/D3)
  const rightStrings = isGuitar
    ? guitarLayout === "6-in-line"
      ? []
      : [preset.strings[3], preset.strings[4], preset.strings[5]] // 3(G3), 2(B3), 1(E4)
    : [preset.strings[2], preset.strings[3]]; // 2(E4), 1(A4)

  const renderPegButton = (spec: StringSpec, side: "left" | "right") => {
    const isActive = activeStringNumber === spec.stringNumber;
    const isLocked = lockedStringNumber === spec.stringNumber;
    const isTuned = tunedStrings.includes(spec.stringNumber);

    return (
      <button
        key={spec.stringNumber}
        type="button"
        data-testid={`peg-string-${spec.stringNumber}`}
        onClick={() => onPegClick(spec)}
        className={`relative min-h-[46px] min-w-[74px] sm:min-w-[92px] px-2 sm:px-2.5 py-1.5 rounded-xl border text-left transition-all flex items-center justify-between gap-1.5 ${
          isTuned
            ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
            : isActive || isLocked
              ? "border-brand-500 bg-brand-500/20 text-brand-800 dark:text-white shadow-[0_0_12px_rgba(249,115,22,0.28)]"
              : "border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 hover:border-brand-400"
        } ${side === "right" ? "flex-row-reverse text-right" : ""}`}
      >
        <div className="flex flex-col">
          <span className="text-sm font-bold leading-tight">{spec.note} </span>
          <span className="text-[10px] text-slate-600 dark:text-slate-400">
            Str {spec.stringNumber} · {spec.frequencyHz.toFixed(0)}Hz
          </span>
          <span className="sr-only"> — play reference tone</span>
        </div>
        {isTuned ? (
          <Check className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
        ) : (
          <Volume2 className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
        )}
      </button>
    );
  };

  return (
    <div
      data-testid={isGuitar ? "headstock-guitar" : "headstock-ukulele"}
      className="h-full flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-4 sm:p-5 space-y-3"
    >
      {/* Card Header with Optional Locked Chip + Guitar 3x3 / 6-in-Line Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 min-h-[44px]">
        <div className="space-y-0.5">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
            {isGuitar ? "6-String Guitar Headstock" : "4-String Ukulele Headstock"}
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
            Tap any peg to hear reference tone
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {lockedSpec && onUnlockString && (
            <button
              type="button"
              data-testid="locked-string-chip"
              onClick={onUnlockString}
              className="min-h-[44px] px-3 rounded-xl border border-brand-500/40 bg-brand-500/15 text-brand-800 dark:text-brand-300 text-xs font-semibold flex items-center gap-1.5"
            >
              <span>Locked: {lockedSpec.note}</span>
              <X className="h-3.5 w-3.5" />
            </button>
          )}

          {isGuitar && (
            <div
              role="group"
              aria-label="Headstock Layout"
              className="flex rounded-xl bg-slate-100 dark:bg-surface-800 p-0.5"
            >
              {(["3x3", "6-in-line"] as const).map((layout) => (
                <button
                  key={layout}
                  type="button"
                  onClick={() => setGuitarLayout(layout)}
                  className={`min-h-[44px] min-w-[44px] px-2.5 rounded-lg text-[11px] font-bold transition-colors ${
                    guitarLayout === layout
                      ? "bg-brand-500 text-white"
                      : "text-slate-700 dark:text-slate-300"
                  }`}
                >
                  {layout}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Symmetric Pegs & SVG Headstock Body */}
      <div className="flex-1 flex items-center justify-center gap-1.5 sm:gap-3 py-1">
        {/* Left tuning pegs */}
        <div
          className={`flex flex-col ${
            isGuitar && guitarLayout === "6-in-line" ? "gap-1.5" : "gap-3"
          }`}
        >
          {leftStrings.map((s) => renderPegButton(s, "left"))}
        </div>

        {/* Central SVG Headstock Body */}
        <svg
          viewBox={isGuitar ? "0 0 110 220" : "0 0 100 170"}
          className={
            isGuitar
              ? "w-20 sm:w-28 h-56 sm:h-60 shrink-0"
              : "w-20 sm:w-24 h-44 shrink-0"
          }
          aria-hidden="true"
        >
          {isGuitar ? (
            guitarLayout === "6-in-line" ? (
              <>
                <path
                  d="M22 10 Q42 0 72 16 L80 175 L78 220 L30 220 L26 175 Z"
                  fill="#1e2433"
                  stroke="#334155"
                  strokeWidth="2"
                />
                <rect x="28" y="182" width="50" height="7" rx="2" fill="#e2e8f0" />
                {[34, 42, 50, 58, 66, 74].map((x, idx) => {
                  const stringNum = 6 - idx;
                  const vibrating =
                    activeStringNumber === stringNum ||
                    lockedStringNumber === stringNum;
                  const tuned = tunedStrings.includes(stringNum);
                  return (
                    <line
                      key={x}
                      x1={x}
                      y1={220}
                      x2={22}
                      y2={155 - idx * 27}
                      stroke={
                        tuned
                          ? "#10b981"
                          : vibrating
                            ? "#f97316"
                            : "#94a3b8"
                      }
                      strokeWidth={(vibrating ? 2.6 : 1.7) - idx * 0.12}
                      opacity={vibrating || tuned ? 1 : 0.72}
                    />
                  );
                })}
              </>
            ) : (
              <>
                <path
                  d="M18 10 Q55 0 92 10 L84 175 L80 220 L30 220 L26 175 Z"
                  fill="#1e2433"
                  stroke="#334155"
                  strokeWidth="2"
                />
                <rect x="28" y="182" width="54" height="7" rx="2" fill="#e2e8f0" />
                {[34, 42, 50, 60, 68, 76].map((x, idx) => {
                  const stringNum = 6 - idx;
                  const vibrating =
                    activeStringNumber === stringNum ||
                    lockedStringNumber === stringNum;
                  const tuned = tunedStrings.includes(stringNum);
                  return (
                    <line
                      key={x}
                      x1={x}
                      y1={220}
                      x2={idx < 3 ? 22 : 88}
                      y2={idx < 3 ? 135 - idx * 45 : 45 + (idx - 3) * 45}
                      stroke={
                        tuned
                          ? "#10b981"
                          : vibrating
                            ? "#f97316"
                            : "#94a3b8"
                      }
                      strokeWidth={(vibrating ? 2.6 : 1.7) - idx * 0.12}
                      opacity={vibrating || tuned ? 1 : 0.72}
                    />
                  );
                })}
              </>
            )
          ) : (
            <>
              <path
                d="M16 12 Q50 4 84 12 L76 130 L74 170 L26 170 L24 130 Z"
                fill="#1e2433"
                stroke="#334155"
                strokeWidth="2"
              />
              <rect x="25" y="136" width="50" height="6" rx="2" fill="#e2e8f0" />
              {[34, 44, 56, 66].map((x, idx) => {
                const stringNum = 4 - idx;
                const vibrating =
                  activeStringNumber === stringNum ||
                  lockedStringNumber === stringNum;
                const tuned = tunedStrings.includes(stringNum);
                return (
                  <line
                    key={x}
                    x1={x}
                    y1={170}
                    x2={idx < 2 ? 20 : 80}
                    y2={idx < 2 ? 95 - idx * 48 : 47 + (idx - 2) * 48}
                    stroke={
                      tuned
                        ? "#10b981"
                        : vibrating
                          ? "#f97316"
                          : "#94a3b8"
                    }
                    strokeWidth={vibrating ? 2.4 : 1.5}
                    opacity={vibrating || tuned ? 1 : 0.75}
                  />
                );
              })}
            </>
          )}
        </svg>

        {/* Right tuning pegs (hidden in 6-in-line guitar mode) */}
        {rightStrings.length > 0 && (
          <div className="flex flex-col gap-3">
            {rightStrings.map((s) => renderPegButton(s, "right"))}
          </div>
        )}
      </div>
    </div>
  );
}
