"use client";

import React, { useMemo } from "react";
import type {
  FretCell,
  FretboardDisplayMode,
  FretboardMatrix,
} from "@/core/scales/fretboard";

export interface FretboardOverlayNote {
  stringNumber: number;
  fret: number;
  label?: string;
  color?: string;
}

interface FullNeckFretboardProps {
  matrix: FretboardMatrix;
  displayMode: FretboardDisplayMode;
  leftHanded?: boolean;
  hideLabels?: boolean;
  highlightedCell?: { stringNumber: number; fret: number } | null;
  highlightedChordTones?: FretboardOverlayNote[];
  onFretClick?: (cell: FretCell) => void;
}

const CAGED_COLORS: Record<string, string> = {
  C: "#f97316",
  A: "#3b82f6",
  G: "#10b981",
  E: "#eab308",
  D: "#a855f7",
};

const INLAY_FRETS = new Set([3, 5, 7, 9, 12, 15]);

export const FullNeckFretboard = React.memo(function FullNeckFretboard({
  matrix,
  displayMode,
  leftHanded = false,
  hideLabels = false,
  highlightedCell = null,
  highlightedChordTones,
  onFretClick,
}: FullNeckFretboardProps) {
  // Display strings thinnest at top -> thickest at bottom (standard TAB/neck view)
  const orderedStrings = useMemo(
    () => [...matrix.strings].reverse(),
    [matrix.strings]
  );

  const fretOrder = useMemo(() => {
    const arr = Array.from({ length: matrix.fretCount + 1 }, (_, i) => i);
    return leftHanded ? arr.reverse() : arr;
  }, [matrix.fretCount, leftHanded]);

  const chordToneMap = useMemo(() => {
    if (!highlightedChordTones || highlightedChordTones.length === 0) return null;
    const map = new Map<string, FretboardOverlayNote>();
    for (const item of highlightedChordTones) {
      map.set(`${item.stringNumber}:${item.fret}`, item);
    }
    return map;
  }, [highlightedChordTones]);

  const numStrings = orderedStrings.length;
  const colWidth = 64;
  const leftPad = 12;
  const stickyLabelWidth = 48;
  const rowHeight = 44;
  const topPad = 28;
  const bottomPad = 42;
  const svgWidth = leftPad + (matrix.fretCount + 1) * colWidth + 16;
  const svgHeight = topPad + (numStrings - 1) * rowHeight + bottomPad;

  const fretToX = (colIndex: number) => leftPad + colIndex * colWidth + colWidth / 2;

  return (
    <div
      data-testid="full-neck-fretboard"
      data-left-handed={leftHanded ? "true" : "false"}
      className="w-full overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 py-3 pr-3"
    >
      <div
        className="flex items-start"
        style={{ width: `${stickyLabelWidth + svgWidth}px` }}
      >
        {/* Sticky String Labels Column (stays pinned on Phone/iPad horizontal scroll) */}
        <div
          data-testid="fretboard-sticky-labels"
          className="sticky left-0 z-10 w-12 shrink-0 bg-white dark:bg-surface-900 border-r border-slate-200 dark:border-slate-800 select-none"
          style={{
            height: `${svgHeight}px`,
            paddingTop: `${topPad - rowHeight / 2}px`,
          }}
        >
          {orderedStrings.map((str) => (
            <div
              key={`label-${str.stringNumber}`}
              className="flex items-center justify-center text-xs font-bold text-slate-700 dark:text-slate-200"
              style={{ height: `${rowHeight}px` }}
            >
              {str.openNote}
            </div>
          ))}
        </div>

        <svg
          width={svgWidth}
          height={svgHeight}
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="shrink-0 select-none"
          role={onFretClick ? "group" : "img"}
          aria-label={`15-fret ${matrix.instrument.toLowerCase()} fretboard`}
        >
          {/* Fretboard wood background */}
          <rect
            x={leftPad}
            y={topPad - 16}
            width={(matrix.fretCount + 1) * colWidth}
            height={(numStrings - 1) * rowHeight + 32}
            rx="8"
            fill="#171c26"
            stroke="#334155"
          />

          {/* Fret lines & inlay markers */}
          {fretOrder.map((fretNum, colIdx) => {
            const xCenter = fretToX(colIdx);
            const isNut = fretNum === 0;
            const isCapoLine = matrix.capo > 0 && fretNum === matrix.capo;
            return (
              <g key={`fret-${fretNum}`}>
                <line
                  x1={xCenter + (leftHanded ? -colWidth / 2 : colWidth / 2)}
                  y1={topPad - 16}
                  x2={xCenter + (leftHanded ? -colWidth / 2 : colWidth / 2)}
                  y2={topPad + (numStrings - 1) * rowHeight + 16}
                  stroke={isNut ? "#f8fafc" : isCapoLine ? "#f97316" : "#475569"}
                  strokeWidth={isNut || isCapoLine ? 4 : 1.5}
                />
                {INLAY_FRETS.has(fretNum) && (
                  <circle
                    cx={xCenter}
                    cy={topPad + ((numStrings - 1) * rowHeight) / 2}
                    r={fretNum === 12 ? 6 : 4.5}
                    fill="#334155"
                  />
                )}
                <text
                  x={xCenter}
                  y={svgHeight - 8}
                  textAnchor="middle"
                  fontSize="11"
                  fill={fretNum === matrix.capo && matrix.capo > 0 ? "#fb923c" : "#94a3b8"}
                >
                  {fretNum === 0 ? "Open" : fretNum}
                </text>
              </g>
            );
          })}

          {/* Strings & Interactive Note Dots (>=44x44px hit rects) */}
          {orderedStrings.map((str, rowIdx) => {
            const y = topPad + rowIdx * rowHeight;
            const thickness = 1 + (rowIdx / Math.max(1, numStrings - 1)) * 1.8;
            return (
              <g key={`str-${str.stringNumber}`}>
                <line
                  x1={leftPad}
                  y1={y}
                  x2={svgWidth - 16}
                  y2={y}
                  stroke="#94a3b8"
                  strokeWidth={thickness}
                  opacity={0.75}
                />

                {fretOrder.map((fretNum, colIdx) => {
                  const cell = str.cells[fretNum];
                  const cx = fretToX(colIdx);
                  const isHighlighted =
                    highlightedCell?.stringNumber === cell.stringNumber &&
                    highlightedCell?.fret === cell.fret;
                  const toneOverlay = chordToneMap?.get(
                    `${cell.stringNumber}:${cell.fret}`
                  );

                  let fill = "#334155";
                  let opacity = cell.isCapoBlocked
                    ? 0.2
                    : hideLabels
                      ? 0.72
                      : cell.isInScale
                        ? 1
                        : 0.25;
                  if (isHighlighted) {
                    fill = "#22c55e";
                    opacity = 1;
                  } else if (toneOverlay) {
                    fill = toneOverlay.color ?? "#10b981";
                    opacity = 1;
                  } else if (!hideLabels) {
                    if (cell.isRoot && cell.isInScale) {
                      fill = "#f97316";
                    } else if (displayMode === "caged" && cell.cagedZone) {
                      fill = CAGED_COLORS[cell.cagedZone] ?? "#3b82f6";
                    } else if (cell.isInScale) {
                      fill = "#3b82f6";
                    }
                  }

                  const textValue = hideLabels
                    ? isHighlighted
                      ? cell.noteName
                      : ""
                    : toneOverlay?.label
                      ? toneOverlay.label
                      : displayMode === "degrees" && cell.degreeLabel
                        ? cell.degreeLabel
                        : cell.noteName;

                  return (
                    <g
                      key={`cell-${cell.stringNumber}-${cell.fret}`}
                      data-testid={`fretboard-cell-${cell.stringNumber}-${cell.fret}`}
                      opacity={opacity}
                    >
                      <g
                        role={onFretClick ? "button" : undefined}
                        tabIndex={onFretClick ? 0 : undefined}
                        aria-label={`String ${cell.stringNumber} Fret ${cell.fret}${
                          hideLabels
                            ? ""
                            : ` (${textValue ? `${textValue}, ` : ""}${cell.fullNote})`
                        }`}
                        onClick={() => onFretClick?.(cell)}
                        onKeyDown={(e) => {
                          if (!onFretClick) return;
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onFretClick(cell);
                          }
                        }}
                        className={
                          onFretClick
                            ? "focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500"
                            : undefined
                        }
                        style={{ cursor: onFretClick ? "pointer" : "default" }}
                      >
                        <rect
                          x={cx - colWidth / 2}
                          y={y - rowHeight / 2}
                          width={colWidth}
                          height={rowHeight}
                          fill="transparent"
                        />
                        <circle
                          cx={cx}
                          cy={y}
                          r={
                            isHighlighted || toneOverlay || (!hideLabels && cell.isInScale)
                              ? 14
                              : 11
                          }
                          fill={fill}
                          stroke={
                            isHighlighted || toneOverlay
                              ? "#ffffff"
                              : !hideLabels && cell.isRoot
                                ? "#fed7aa"
                                : "none"
                          }
                          strokeWidth={isHighlighted || toneOverlay ? 2.5 : 1.5}
                        />
                      </g>
                      {textValue && (
                        <text
                          aria-hidden="true"
                          x={cx}
                          y={y + 4}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="bold"
                          fill="#ffffff"
                          style={{ pointerEvents: "none" }}
                        >
                          {textValue}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
});
