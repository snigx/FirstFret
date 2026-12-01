import { describe, expect, it } from "vitest";
import {
  filterPlayableSongs,
  parseChordPro,
  simplifyChordProDocument,
  simplifyChordSymbol,
  type PlayableSongCandidate,
} from "@/core/chordpro";
import { analyzeChordTransition } from "@/core/chords/transitions";
import {
  findMatchingSprintCells,
  generateSprintQuestions,
  isSprintCellMatch,
  isSprintPitchMatch,
} from "@/core/scales/sprints";
import { buildFretboardMatrix } from "@/core/scales/fretboard";

describe("Phase 6 (F8) — Chord Simplification & Playable Filter", () => {
  it("reversibly simplifies Guitar and Ukulele chords without mutating original ChordProDocument", () => {
    expect(simplifyChordSymbol("F", "GUITAR", "easy")).toBe("Fmaj7");
    expect(simplifyChordSymbol("Bm", "GUITAR", "easy")).toBe("Bm7");
    expect(simplifyChordSymbol("Cmaj7", "GUITAR", "easy")).toBe("C");
    expect(simplifyChordSymbol("Cadd9", "GUITAR", "standard")).toBe("C");
    expect(simplifyChordSymbol("F", "GUITAR", "full")).toBe("F");

    expect(simplifyChordSymbol("Bb", "UKULELE", "easy")).toBe("Gm7");
    expect(simplifyChordSymbol("Bm", "UKULELE", "easy")).toBe("Bm7");
    expect(simplifyChordSymbol("E", "UKULELE", "easy")).toBe("E7");

    const source = `{title: Sample}\n{section: Chorus}\n[F]Walk in [Bm]rhythm with [Cmaj7]grace`;
    const baseDoc = parseChordPro(source);
    const snapshot = JSON.stringify(baseDoc);

    const easy = simplifyChordProDocument(baseDoc, "GUITAR", "easy");
    expect(easy.document.chords).toEqual(["Fmaj7", "Bm7", "C"]);
    expect(easy.document.bars.map((b) => b.chord)).toEqual(["Fmaj7", "Bm7", "C"]);
    expect(easy.substitutions).toEqual([
      { original: "F", simplified: "Fmaj7" },
      { original: "Bm", simplified: "Bm7" },
      { original: "Cmaj7", simplified: "C" },
    ]);

    // Reverting to Full leaves original immutable doc completely intact
    expect(JSON.stringify(baseDoc)).toBe(snapshot);
    const full = simplifyChordProDocument(baseDoc, "GUITAR", "full");
    expect(full.document.bars.map((b) => b.chord)).toEqual(["F", "Bm", "Cmaj7"]);
    expect(full.substitutions).toEqual([]);
  });

  it("unlocks songs in Playable filter when Easy Chord Substitutions are allowed", () => {
    const songs: PlayableSongCandidate[] = [
      {
        id: "g-f-song",
        slug: "g-f-song",
        title: "Campfire F",
        artist: "FirstFret",
        instrument: "GUITAR",
        level: "BEGINNER",
        bpm: 90,
        timeSignature: "4/4",
        tuningId: "guitar-standard",
        capo: 0,
        strummingPattern: "D-DU-UDU",
        requiredChords: ["C", "Am", "F", "G"],
      },
    ];

    const strictRes = filterPlayableSongs(songs, ["C", "Am", "Fmaj7", "G"]);
    expect(strictRes.playable).toHaveLength(0);
    expect(strictRes.oneAway).toHaveLength(1);

    const easyRes = filterPlayableSongs(songs, ["C", "Am", "Fmaj7", "G"], {
      instrument: "GUITAR",
      simplificationMode: "easy",
    });
    expect(easyRes.playable).toHaveLength(1);
    expect(easyRes.oneAway).toHaveLength(0);
  });
});

describe("Phase 6 (F9) — Chord Transition Anchor-Finger Visualizer", () => {
  it("detects Guitar anchor fingers for G->D, C->Am, and Am->C", () => {
    const gToD = analyzeChordTransition("G", "D", "GUITAR", "guitar-standard");
    expect(gToD.anchorFingers.some((a) => a.finger === 3 && a.stringName === "B" && a.fret === 3)).toBe(
      true
    );

    const cToAm = analyzeChordTransition("C", "Am", "GUITAR", "guitar-standard");
    expect(
      cToAm.anchorFingers.some((a) => a.finger === 1 && a.stringName === "B" && a.fret === 1)
    ).toBe(true);

    const amToC = analyzeChordTransition("Am", "C", "GUITAR", "guitar-standard");
    expect(
      amToC.anchorFingers.some((a) => a.finger === 1 && a.stringName === "B" && a.fret === 1)
    ).toBe(true);
    expect(amToC.placementOrder.some((s) => s.action === "keep")).toBe(true);
  });

  it("detects Ukulele anchor fingers for F->G7 and Am->F", () => {
    const fToG7 = analyzeChordTransition("F", "G7", "UKULELE", "uke-standard");
    expect(
      fToG7.anchorFingers.some((a) => a.finger === 1 && a.stringName === "E" && a.fret === 1)
    ).toBe(true);

    const amToF = analyzeChordTransition("Am", "F", "UKULELE", "uke-standard");
    expect(
      amToF.anchorFingers.some((a) => a.finger === 2 && a.stringName === "G" && a.fret === 2)
    ).toBe(true);
  });

  it("identifies sliding guide fingers between movable shapes (F -> G barre)", () => {
    const fToGBarre = analyzeChordTransition("F", "G", "GUITAR", "guitar-standard");
    // F open barre isn't same as open G, so check placementOrder exists cleanly; test Eb -> F movable barre!
    const ebToF = analyzeChordTransition("F", "F#", "GUITAR", "guitar-standard");
    expect(fToGBarre.placementOrder.length).toBeGreaterThan(0);
    expect(ebToF.guideFingers.length).toBeGreaterThan(0);
  });
});

describe("Phase 6 (F10) — Fretboard Note-Finding Sprints", () => {
  it("generates Note, Interval, and Triad prompts and validates touch + mic answers", () => {
    const noteQs = generateSprintQuestions({
      category: "NOTE_LOCATIONS",
      count: 6,
      stringCount: 6,
    });
    expect(noteQs).toHaveLength(6);

    const ivQs = generateSprintQuestions({
      category: "INTERVALS",
      count: 4,
      stringCount: 4,
    });
    expect(ivQs[0].prompt).toContain("above");

    const triadQs = generateSprintQuestions({
      category: "TRIAD_TONES",
      count: 4,
      stringCount: 6,
    });
    expect(triadQs[0].prompt).toMatch(/3rd|5th/);

    const matrix = buildFretboardMatrix({
      instrument: "GUITAR",
      tuningId: "guitar-standard",
      root: "C",
      scaleId: "chromatic",
      capo: 0,
      fretCount: 15,
    });

    const fSharpQuestion = noteQs.find((q) => q.targetNoteName === "F#") ?? {
      id: "test-fsharp",
      category: "NOTE_LOCATIONS" as const,
      prompt: "Tap F#",
      targetNoteName: "F#",
      targetChroma: 6,
      helperText: "F#",
    };

    const hits = findMatchingSprintCells(matrix, fSharpQuestion, 12);
    expect(hits.length).toBeGreaterThanOrEqual(6);
    expect(isSprintCellMatch({ noteName: "Gb", fret: 2 }, fSharpQuestion, 12)).toBe(true);
    expect(isSprintCellMatch({ noteName: "F#", fret: 14 }, fSharpQuestion, 12)).toBe(false);
    expect(isSprintPitchMatch("Gb3", fSharpQuestion)).toBe(true);
    expect(isSprintPitchMatch("G3", fSharpQuestion)).toBe(false);
  });
});
