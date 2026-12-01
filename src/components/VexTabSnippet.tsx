"use client";

import React, { useEffect, useRef, useState } from "react";

interface TabNoteSpec {
  string: number; // 1 = top/thinnest .. lines = bottom/thickest
  fret: number;
}

interface VexTabSnippetProps {
  lines: 4 | 6;
  notes: TabNoteSpec[];
}

export function VexTabSnippet({ lines, notes }: VexTabSnippetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [fallbackActive, setFallbackActive] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const el = containerRef.current;
    if (!el || !Array.isArray(notes) || notes.length === 0) return;

    setFallbackActive(false);

    // Lazy-load VexFlow only on routes/lessons with TAB snippets (PRD 7.3)
    import("vexflow")
      .then((vf) => {
        if (cancelled || !el) return;
        try {
          el.innerHTML = "";

          const width = Math.max(280, notes.length * 64 + 80);
          const height = lines === 4 ? 110 : 135;

          const renderer = new vf.Renderer(el, vf.Renderer.Backends.SVG);
          renderer.resize(width, height);
          const context = renderer.getContext();
          context.setFillStyle("#f8fafc");
          context.setStrokeStyle("#94a3b8");

          const stave = new vf.TabStave(10, 12, width - 20, { numLines: lines });
          stave.addTabGlyph();
          stave.setContext(context).draw();

          const tabNotes = notes.map(
            (n) =>
              new vf.TabNote({
                positions: [
                  { str: Math.min(lines, Math.max(1, n.string)), fret: n.fret },
                ],
                duration: "q",
              })
          );

          const voice = new vf.Voice({
            numBeats: tabNotes.length,
            beatValue: 4,
          });
          voice.setStrict(false);
          voice.addTickables(tabNotes);

          new vf.Formatter().joinVoices([voice]).format([voice], width - 80);
          voice.draw(context, stave);

          // Ensure crisp dark-mode contrast on SVG text/lines
          el.querySelectorAll("text").forEach((t) => {
            t.setAttribute("fill", "#fb923c");
            t.setAttribute("font-weight", "bold");
          });
          el.querySelectorAll("path, line").forEach((p) => {
            if (!p.getAttribute("stroke") || p.getAttribute("stroke") === "black") {
              p.setAttribute("stroke", "#94a3b8");
            }
          });
        } catch {
          if (!cancelled) {
            el.innerHTML = "";
            setFallbackActive(true);
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFallbackActive(true);
        }
      });

    return () => {
      cancelled = true;
      if (el) el.innerHTML = "";
    };
  }, [lines, notes]);

  if (fallbackActive) {
    return (
      <div
        data-testid="vex-tab-snippet"
        className="w-full overflow-x-auto rounded-xl border border-slate-700 bg-surface-950 p-3 font-mono text-xs text-slate-300 space-y-1"
      >
        <div className="text-[11px] uppercase tracking-wider text-slate-400">
          Text TAB Reference
        </div>
        <div className="flex flex-wrap gap-3">
          {notes.map((n, idx) => (
            <span key={idx} className="px-2 py-1 rounded bg-surface-900 border border-slate-800">
              Str {n.string} · Fret <strong className="text-brand-400">{n.fret}</strong>
            </span>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      data-testid="vex-tab-snippet"
      className="w-full overflow-x-auto rounded-xl border border-slate-700 bg-surface-950 p-3 [&_svg]:max-w-full"
    />
  );
}
