import { describe, expect, it } from "vitest";
import {
  parseChordPro,
  transposeChordProDocument,
  transposeChordSymbol,
} from "@/core/chordpro";
import { getChordVoicings, getVoicingSoundSpecs } from "@/core/chords/catalog";

const SAMPLE_SHEET = `{title: Ocean Campfire}
{artist: FirstFret}
{bpm: 96}
{capo: 2}
{tuning: uke-standard}
{section: Verse 1}
[Am]Stars above the [Bb]quiet shore,
[Cadd9]Four chords playing [G/B]evermore.`;

describe("Custom MIT ChordPro Parser & Transposer", () => {
  it("parses directives, sections, inline chords, and bar numbers", () => {
    const doc = parseChordPro(SAMPLE_SHEET);
    expect(doc.title).toBe("Ocean Campfire");
    expect(doc.artist).toBe("FirstFret");
    expect(doc.bpm).toBe(96);
    expect(doc.capo).toBe(2);
    expect(doc.tuning).toBe("uke-standard");
    expect(doc.chords).toEqual(["Am", "Bb", "Cadd9", "G/B"]);
    expect(doc.sections).toHaveLength(1);
    expect(doc.bars).toHaveLength(4);
    expect(doc.bars[1].chord).toBe("Bb");
  });

  it("transposes +2 and -3 semitones with enharmonic and slash chord accuracy", () => {
    expect(transposeChordSymbol("Bb", 2)).toBe("C");
    expect(transposeChordSymbol("C", -3)).toBe("A");
    expect(transposeChordSymbol("Am", 2)).toBe("Bm");
    expect(transposeChordSymbol("Cadd9", 2)).toBe("Dadd9");
    expect(transposeChordSymbol("G/B", 2)).toBe("A/C#");

    const doc = parseChordPro(SAMPLE_SHEET);
    const up2 = transposeChordProDocument(doc, 2);
    expect(up2.chords).toEqual(["Bm", "C", "Dadd9", "A/C#"]);
    expect(up2.bars[0].chord).toBe("Bm");

    const down3 = transposeChordProDocument(doc, -3);
    expect(down3.chords).toEqual(["F#m", "G", "Aadd9", "E/G#"]);
  });

  it("maps chords distinctly between Baritone (DGBE) and Standard GCEA tuning", () => {
    const gceaC = getChordVoicings("C", "UKULELE", "uke-standard")[0];
    const bariC = getChordVoicings("C", "UKULELE", "uke-baritone")[0];
    const gceaNotes = getVoicingSoundSpecs(gceaC).map((s) => s.noteName);
    const bariNotes = getVoicingSoundSpecs(bariC).map((s) => s.noteName);
    expect(gceaNotes).toEqual(["G4", "C4", "E4", "C5"]);
    expect(bariNotes).not.toEqual(gceaNotes);
    expect(bariNotes[0]).toBe("E3");
  });
});
