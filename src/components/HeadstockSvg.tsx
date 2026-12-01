"use client";

import React from "react";
import { Check, Volume2 } from "lucide-react";
import type { StringSpec, TuningPreset } from "@/core/tunings/presets";

interface HeadstockSvgProps {
  preset: TuningPreset;
  activeStringNumber: number | null;
  lockedStringNumber: number | null;
  tunedStrings: number[];
  onPegClick: (spec: StringSpec) => void;
}

export function HeadstockSvg({
  preset,
  activeStringNumber,
  lockedStringNumber,
  tunedStrings,
  onPegClick,
}: HeadstockSvgProps) {
  const isGuitar = preset.instrument === "GUITAR";
  // Order strings for symmetric headstock sides (thickest lower-left -> thinnest upper-right)
  const leftStrings = isGuitar
    ? [preset.strings[2], preset.strings[1], preset.strings[0]] // 4(D3), 5(A2), 6(E2) top->bottom
    : [preset.strings[1], preset.strings[0]]; // 3(C4), 4(G4/G3/D3)
  const rightStrings = isGuitar
    ? [preset.strings[3], preset.strings[4], preset.strings[5]] // 3(G3), 2(B3), 1(E4) top->bottom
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
        aria-label={`String ${spec.stringNumber} ${spec.note} (${spec.frequencyHz} Hz)`}
        onClick={() => onPegClick(spec)}
        className={`relative min-h-[52px] min-w-[78px] sm:min-w-[88px] px-2.5 py-1.5 rounded-xl border text-left transition-all flex items-center justify-between gap-1.5 ${
          isTuned
            ? "border-emerald-500 bg-emerald-500/15 text-emerald-300"
            : isActive || isLocked
              ? "border-brand-500 bg-brand-500/20 text-white shadow-[0_0_12px_rgba(249,115,22,0.25)]"
              : "border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 hover:border-brand-400"
        } ${side === "right" ? "flex-row-reverse text-right" : ""}`}
      >
        <div>
          <div className="text-sm font-bold leading-tight">{spec.note}</div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400">
            Str {spec.stringNumber} · {spec.frequencyHz.toFixed(0)}Hz
          </div>
        </div>
        {isTuned ? (
          <Check className="h-4 w-4 text-emerald-400 shrink-0" />
        ) : (
          <Volume2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
        )}
      </button>
    );
  };

  return (
    <div
      data-testid={isGuitar ? "headstock-guitar" : "headstock-ukulele"}
      className="flex-1 flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-4 sm:p-5"
    >
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {isGuitar ? "6-String Guitar Headstock" : "4-String Ukulele Headstock"}
        </span>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Tap peg to hear tone
        </span>
      </div>

      <div className="flex items-center justify-center gap-2 sm:gap-3">
        {/* Left tuning pegs */}
        <div className="flex flex-col gap-3">
          {leftStrings.map((s) => renderPegButton(s, "left"))}
        </div>

        {/* Central SVG Headstock Body */}
        <svg
          viewBox={isGuitar ? "0 0 110 220" : "0 0 100 170"}
          className={isGuitar ? "w-24 sm:w-28 h-52 shrink-0" : "w-20 sm:w-24 h-40 shrink-0"}
          aria-hidden="true"
        >
          {isGuitar ? (
            <>
              <path
                d="M18 10 Q55 0 92 10 L84 175 L80 220 L30 220 L26 175 Z"
                fill="#1e2433"
                stroke="#334155"
                strokeWidth="2"
              />
              <rect x="28" y="182" width="54" height="7" rx="2" fill="#e2e8f0" />
              {[34, 42, 50, 60, 68, 76].map((x, idx) => (
                <line
                  key={x}
                  x1={x}
                  y1={220}
                  x2={idx < 3 ? 22 : 88}
                  y2={idx < 3 ? 135 - idx * 45 : 45 + (idx - 3) * 45}
                  stroke="#94a3b8"
                  strokeWidth={1.6 - idx * 0.14}
                  opacity="0.7"
                />
              ))}
            </>
          ) : (
            <>
              <path
                d="M16 12 Q50 4 84 12 L76 130 L74 170 L26 170 L24 130 Z"
                fill="#1e2433"
                stroke="#334155"
                strokeWidth="2"
              />
              <rect x="25" y="136" width="50" height="6" rx="2" fill="#e2e8f0" />
              {[34, 44, 56, 66].map((x, idx) => (
                <line
                  key={x}
                  x1={x}
                  y1={170}
                  x2={idx < 2 ? 20 : 80}
                  y2={idx < 2 ? 95 - idx * 48 : 47 + (idx - 2) * 48}
                  stroke="#94a3b8"
                  strokeWidth="1.4"
                  opacity="0.75"
                />
              ))}
            </>
          )}
        </svg>

        {/* Right tuning pegs */}
        <div className="flex flex-col gap-3">
          {rightStrings.map((s) => renderPegButton(s, "right"))}
        </div>
      </div>
    </div>
  );
}
