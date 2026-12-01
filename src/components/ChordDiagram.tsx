"use client";

import React, { useEffect, useRef, useState } from "react";
import { FretLabelPosition, SVGuitarChord } from "svguitar";
import {
  toSvguitarChordData,
  type ChordVoicing,
} from "@/core/chords/catalog";
import { getTuningById } from "@/core/tunings/presets";
import { useAppStore } from "@/store/useAppStore";

interface ChordDiagramProps {
  voicing: ChordVoicing;
  leftHanded?: boolean;
  showTitle?: boolean;
  className?: string;
}

export function ChordDiagram({
  voicing,
  leftHanded,
  showTitle = false,
  className = "",
}: ChordDiagramProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const storeHandedness = useAppStore((s) => s.handedness);
  const storeTheme = useAppStore((s) => s.theme);
  const [renderFailed, setRenderFailed] = useState(false);

  const isLeftHanded =
    leftHanded !== undefined ? leftHanded : storeHandedness === "LEFT";
  const isDark = storeTheme !== "light";

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !voicing || !Array.isArray(voicing.frets) || voicing.frets.length === 0) {
      setRenderFailed(true);
      return;
    }

    setRenderFailed(false);
    el.innerHTML = "";

    try {
      const data = toSvguitarChordData(voicing);
      const preset = getTuningById(voicing.tuningId);
      const tuningLabels = preset
        ? preset.strings.map((s) => s.note.replace(/[0-9]/g, ""))
        : undefined;

      const chart = new SVGuitarChord(el);
      chart
        .configure({
          strings: voicing.frets.length,
          frets: 4,
          position: data.position,
          leftHanded: isLeftHanded,
          tuning: tuningLabels,
          tuningsFontSize: 22,
          color: isDark ? "#cbd5e1" : "#1e293b",
          backgroundColor: "transparent",
          fingerColor: "#f97316",
          fingerTextColor: "#ffffff",
          fingerTextSize: 22,
          titleColor: isDark ? "#f8fafc" : "#0f172a",
          fretLabelPosition: FretLabelPosition.RIGHT,
          fretLabelFontSize: 28,
          strokeWidth: 2,
          emptyStringIndicatorSize: 0.6,
          fixedDiagramPosition: false,
        })
        .chord({
          fingers: data.fingers,
          barres: data.barres,
          title: showTitle ? data.title : "",
        })
        .draw();
    } catch {
      el.innerHTML = "";
      setRenderFailed(true);
    }

    return () => {
      el.innerHTML = "";
    };
  }, [voicing, isLeftHanded, isDark, showTitle]);

  const fretsLabel = Array.isArray(voicing?.frets)
    ? voicing.frets.map((f) => (f < 0 ? "X" : String(f))).join(" ")
    : "";

  if (renderFailed) {
    return (
      <div
        data-testid={`chord-diagram-${voicing?.symbol ?? "unknown"}`}
        data-strings={String(voicing?.frets?.length ?? 0)}
        data-left-handed={isLeftHanded ? "true" : "false"}
        className={`w-full max-w-[190px] mx-auto rounded-xl border border-slate-700 bg-surface-950/70 p-4 text-center space-y-1 ${className}`}
      >
        <div className="text-lg font-bold text-brand-400">
          {voicing?.symbol ?? "Chord"}
        </div>
        <div className="text-xs font-mono text-slate-300">{fretsLabel}</div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      data-testid={`chord-diagram-${voicing.symbol}`}
      data-strings={String(voicing.frets.length)}
      data-left-handed={isLeftHanded ? "true" : "false"}
      className={`w-full max-w-[190px] mx-auto [&_svg]:w-full [&_svg]:h-auto ${className}`}
    />
  );
}
