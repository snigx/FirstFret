"use client";

import React, { useEffect, useRef } from "react";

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

  useEffect(() => {
    let cancelled = false;
    const el = containerRef.current;
    if (!el || notes.length === 0) return;

    // Lazy-load VexFlow only on routes/lessons with TAB snippets (PRD 7.3)
    import("vexflow").then((vf) => {
      if (cancelled || !el) return;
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
            positions: [{ str: Math.min(lines, Math.max(1, n.string)), fret: n.fret }],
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
    });

    return () => {
      cancelled = true;
      if (el) el.innerHTML = "";
    };
  }, [lines, notes]);

  return (
    <div
      ref={containerRef}
      data-testid="vex-tab-snippet"
      className="w-full overflow-x-auto rounded-xl border border-slate-700 bg-surface-950 p-3 [&_svg]:max-w-full"
    />
  );
}
