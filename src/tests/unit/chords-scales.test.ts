import { describe, expect, it } from "vitest";
import {
  getAllChordsForFilter,
  getChordVoicings,
  getVoicingSoundSpecs,
  toSvguitarChordData,
} from "@/core/chords/catalog";
import { buildFretboardMatrix } from "@/core/scales/fretboard";

describe("Chord Catalog & Multi-Tuning Sounding Pitches", () => {
  it("loads Guitar and Ukulele chords including Power Chords and Baritone Ukulele voicings", () => {
    const e5 = getChordVoicings("E5", "GUITAR", "guitar-standard");
    expect(e5.length).toBeGreaterThan(0);
    expect(e5[0].frets).toEqual([0, 2, 2, -1, -1, -1]);

    const baritoneC = getChordVoicings("C", "UKULELE", "uke-baritone");
    expect(baritoneC.length).toBeGreaterThan(0);
    expect(baritoneC[0].frets).toHaveLength(4);

    const filtered = getAllChordsForFilter({
      instrument: "UKULELE",
      tuningId: "uke-standard",
      root: "C",
      quality: "major",
    });
    expect(filtered.length).toBe(1);
    expect(filtered[0].symbol).toBe("C");
  });

  it("distinguishes High-G (G4=392Hz) vs Low-G (G3=196Hz) vs Baritone (D3=146.83Hz) octaves", () => {
    const highGC = getChordVoicings("C", "UKULELE", "uke-standard")[0];
    const lowGC = getChordVoicings("C", "UKULELE", "uke-low-g")[0];
    const baritoneG = getChordVoicings("G", "UKULELE", "uke-baritone")[0];

    const highGSpecs = getVoicingSoundSpecs(highGC);
    const lowGSpecs = getVoicingSoundSpecs(lowGC);
    const baritoneSpecs = getVoicingSoundSpecs(baritoneG);

    expect(highGSpecs[0].frequencyHz).toBeCloseTo(392.0, 1);
    expect(highGSpecs[0].noteName).toBe("G4");

    expect(lowGSpecs[0].frequencyHz).toBeCloseTo(196.0, 1);
    expect(lowGSpecs[0].noteName).toBe("G3");

    expect(baritoneSpecs[0].frequencyHz).toBeCloseTo(146.83, 1);
    expect(baritoneSpecs[0].noteName).toBe("D3");
  });

  it("sorts default Guitar and Ukulele chord lists by practical usage (Beginner Essentials first)", () => {
    const guitarChords = getAllChordsForFilter({
      instrument: "GUITAR",
      tuningId: "guitar-standard",
    });
    expect(guitarChords.slice(0, 8).map((c) => c.symbol)).toEqual([
      "G",
      "C",
      "D",
      "E",
      "A",
      "Em",
      "Am",
      "Dm",
    ]);

    const ukeChords = getAllChordsForFilter({
      instrument: "UKULELE",
      tuningId: "uke-standard",
    });
    expect(ukeChords.slice(0, 9).map((c) => c.symbol)).toEqual([
      "C",
      "F",
      "G",
      "A",
      "D",
      "Am",
      "Em",
      "Dm",
      "G7",
    ]);
  });

  it("maps chords to svguitar data with mute (x), open (0), and barre positions", () => {
    const guitarD = getChordVoicings("D", "GUITAR", "guitar-standard")[0];
    const svgD = toSvguitarChordData(guitarD);
    expect(svgD.fingers).toContainEqual([6, "x"]);
    expect(svgD.fingers).toContainEqual([4, 0]);

    const guitarF = getChordVoicings("F", "GUITAR", "guitar-standard")[0];
    const svgF = toSvguitarChordData(guitarF);
    expect(svgF.barres.length).toBeGreaterThan(0);
    expect(svgF.barres[0].fromString).toBe(6);
    expect(svgF.barres[0].toString).toBe(1);
  });
});

describe("Full-Neck Scale & Capo Matrix", () => {
  it("computes 15-fret scales and shifts sounding root with Virtual Capo", () => {
    const matrix = buildFretboardMatrix({
      instrument: "GUITAR",
      tuningId: "guitar-standard",
      root: "C",
      scaleId: "minor pentatonic",
      capo: 0,
    });
    expect(matrix.strings).toHaveLength(6);
    expect(matrix.strings[0].cells).toHaveLength(16); // frets 0..15
    expect(matrix.scaleNotes).toEqual(["C", "Eb", "F", "G", "Bb"]);

    const capoMatrix = buildFretboardMatrix({
      instrument: "UKULELE",
      tuningId: "uke-standard",
      root: "C",
      scaleId: "major",
      capo: 2,
    });
    expect(capoMatrix.strings).toHaveLength(4);
    expect(capoMatrix.soundingRoot).toBe("D");
    expect(capoMatrix.strings[0].cells[0].isCapoBlocked).toBe(true);
    expect(capoMatrix.strings[0].cells[2].isCapoBlocked).toBe(false);
  });
});
