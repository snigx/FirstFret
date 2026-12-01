import { Chord, Interval, Note } from "tonal";
import { parseChordSymbol } from "@/core/chords/catalog";
import type { FretboardMatrix } from "@/core/scales/fretboard";
import type { InstrumentKey } from "@/core/tunings/presets";

export type JamStyle = "POP" | "BLUES" | "JAZZ" | "ISLAND" | "FOLK";

export interface JamProgressionEntry {
  barNumber: number;
  chord: string;
  beats: number;
}

export interface JamChartBar {
  barNumber: number;
  slots: Array<{
    chord: string;
    beats: number;
    startBeatInBar: number;
  }>;
}

export interface JamBassNote {
  beatInBar: number;
  durationBeats: number;
  midi: number;
  noteName: string;
  frequencyHz: number;
  role: "R" | "3" | "5" | "7" | "approach";
}

export interface JamCompVoicing {
  beatInBar: number;
  durationBeats: number;
  chord: string;
  midiNotes: number[];
  noteNames: string[];
  frequenciesHz: number[];
}

export interface JamTrackPresetSeed {
  id: string;
  title: string;
  style: JamStyle;
  instrument: InstrumentKey;
  bpm: number;
  timeSignature: string;
  progressionJson: JamProgressionEntry[];
  isPublic: boolean;
}

export interface FretboardChordToneOverlay {
  stringNumber: number;
  fret: number;
  label: string;
  color: string;
}

const NOTE_CHROMA_SHARPS = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
];

function midiToFrequencyHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function midiToName(midi: number): string {
  const pc = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  return `${NOTE_CHROMA_SHARPS[pc]}${octave}`;
}

function clampToRange(midi: number, minMidi: number, maxMidi: number): number {
  let m = midi;
  while (m < minMidi) m += 12;
  while (m > maxMidi) m -= 12;
  return m;
}

function parseRootAndChordInfo(symbol: string): {
  root: string;
  rootChroma: number;
  bassRoot: string | null;
  chromas: number[];
  notes: string[];
} {
  const cleaned = symbol.trim();
  const [mainPart, slashPart] = cleaned.split("/");
  const parsed = parseChordSymbol(mainPart);
  const tonalChord = Chord.get(mainPart);
  const root = tonalChord.tonic || parsed.root || "C";
  const rootChroma = Note.chroma(root) ?? 0;

  let notes = tonalChord.notes;
  if (!notes || notes.length === 0) {
    // Fallback to root + quality parsing if tonal did not recognize exact spelling
    const suffix = parsed.quality.toLowerCase();
    const fallbackIntervals = suffix.includes("m7b5")
      ? [0, 3, 6, 10]
      : suffix.includes("dim")
        ? [0, 3, 6]
        : suffix.includes("m7")
          ? [0, 3, 7, 10]
          : suffix.includes("maj7")
            ? [0, 4, 7, 11]
            : suffix.includes("7")
              ? [0, 4, 7, 10]
              : suffix.includes("m")
                ? [0, 3, 7]
                : [0, 4, 7];
    notes = fallbackIntervals.map(
      (semi) => NOTE_CHROMA_SHARPS[(rootChroma + semi) % 12]
    );
  }

  const chromas = notes.map((n) => Note.chroma(n) ?? 0);
  const bassRoot = slashPart?.trim() || null;

  return {
    root,
    rootChroma,
    bassRoot,
    chromas,
    notes,
  };
}

/**
 * Parses an editable bar-separated chord chart string into structured JamProgressionEntry rows.
 * Example: "| C | G | Am | F |" or "| Dm7 G7 | Cmaj7 | % |"
 */
export function parseJamChartText(
  chartText: string,
  timeSignature = "4/4"
): JamProgressionEntry[] {
  const [beatsStr] = timeSignature.split("/");
  const beatsPerBar = Math.max(2, Math.min(8, Number.parseInt(beatsStr ?? "4", 10) || 4));

  const rawBars = chartText
    .replace(/\r/g, "")
    .split(/[\|\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (rawBars.length === 0) {
    return [
      { barNumber: 1, chord: "C", beats: beatsPerBar },
      { barNumber: 2, chord: "G", beats: beatsPerBar },
      { barNumber: 3, chord: "Am", beats: beatsPerBar },
      { barNumber: 4, chord: "F", beats: beatsPerBar },
    ];
  }

  const entries: JamProgressionEntry[] = [];
  let prevBarChords: string[] = ["C"];

  rawBars.forEach((rawBar, barIdx) => {
    const barNumber = barIdx + 1;
    const tokens = rawBar
      .split(/[\s,]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    const resolvedTokens =
      tokens.length === 1 && tokens[0] === "%"
        ? prevBarChords
        : tokens.filter((t) => t !== "%");

    const chordsInBar = resolvedTokens.length > 0 ? resolvedTokens : prevBarChords;
    prevBarChords = chordsInBar;

    const perSlotBeats = beatsPerBar / chordsInBar.length;
    for (const chord of chordsInBar) {
      entries.push({
        barNumber,
        chord,
        beats: perSlotBeats,
      });
    }
  });

  return entries;
}

/**
 * Formats progression entries back into editable bar notation.
 */
export function formatProgressionToChartText(
  entries: JamProgressionEntry[]
): string {
  const bars = groupProgressionIntoBars(entries);
  return bars
    .map((bar) => bar.slots.map((slot) => slot.chord).join(" "))
    .join(" | ");
}

export function groupProgressionIntoBars(
  entries: JamProgressionEntry[]
): JamChartBar[] {
  const barMap = new Map<number, Array<{ chord: string; beats: number }>>();
  for (const entry of entries) {
    const list = barMap.get(entry.barNumber) ?? [];
    list.push({ chord: entry.chord, beats: entry.beats });
    barMap.set(entry.barNumber, list);
  }

  return Array.from(barMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([barNumber, slots]) => {
      let beatCursor = 0;
      const mappedSlots = slots.map((slot) => {
        const current = {
          chord: slot.chord,
          beats: slot.beats,
          startBeatInBar: beatCursor,
        };
        beatCursor += slot.beats;
        return current;
      });
      return { barNumber, slots: mappedSlots };
    });
}

/**
 * Generates voice-led shell / rootless comping voicings within C3–G4 (MIDI 48–67).
 */
export function generateCompingVoicing(
  chordSymbol: string,
  prevCenterMidi = 58
): { midiNotes: number[]; noteNames: string[]; frequenciesHz: number[] } {
  const info = parseRootAndChordInfo(chordSymbol);
  const MIN_MIDI = 48; // C3
  const MAX_MIDI = 67; // G4

  // Prefer guide tones (3rd + 7th) plus 5th or 9th/root for shell comping
  const rootMidiBase = clampToRange(48 + info.rootChroma, MIN_MIDI, MAX_MIDI);

  const rawToneChromas =
    info.chromas.length >= 4
      ? [info.chromas[1], info.chromas[3], info.chromas[2] ?? info.chromas[0]] // 3rd, 7th, 5th/root
      : [info.chromas[0], info.chromas[1] ?? info.rootChroma, info.chromas[2] ?? info.rootChroma];

  const uniqueChromas = Array.from(new Set(rawToneChromas));

  const voiced: number[] = [];
  for (const pc of uniqueChromas) {
    // Place closest octave inside C3–G4 minimizing leap from prevCenterMidi
    let bestMidi = clampToRange(48 + pc, MIN_MIDI, MAX_MIDI);
    const altMidi = bestMidi + 12;
    if (
      altMidi <= MAX_MIDI &&
      Math.abs(altMidi - prevCenterMidi) < Math.abs(bestMidi - prevCenterMidi)
    ) {
      bestMidi = altMidi;
    }
    voiced.push(bestMidi);
  }

  // Ensure root or 3-note density if needed
  if (voiced.length < 3 && !voiced.includes(rootMidiBase)) {
    voiced.unshift(rootMidiBase);
  }

  const sortedUnique = Array.from(new Set(voiced))
    .filter((m) => m >= MIN_MIDI && m <= MAX_MIDI)
    .sort((a, b) => a - b);

  return {
    midiNotes: sortedUnique,
    noteNames: sortedUnique.map(midiToName),
    frequenciesHz: sortedUnique.map(midiToFrequencyHz),
  };
}

/**
 * Generates a 2-feel or 4-beat walking bassline (root -> 3rd -> 5th -> chromatic approach)
 * inside acoustic upright/electric bass register (E1=28 / C2=36 .. G3=55).
 */
export function generateWalkingBasslineForChord(params: {
  chordSymbol: string;
  nextChordSymbol?: string;
  beats: number;
  style: JamStyle;
  feel?: "2-feel" | "4-beat";
}): JamBassNote[] {
  const { chordSymbol, nextChordSymbol, beats, style } = params;
  const feel =
    params.feel ??
    (style === "JAZZ" || style === "BLUES" ? "4-beat" : "2-feel");

  const info = parseRootAndChordInfo(chordSymbol);
  const bassChroma = info.bassRoot
    ? (Note.chroma(info.bassRoot) ?? info.rootChroma)
    : info.rootChroma;

  const BASS_MIN = 36; // C2 (within standard upright/electric low bass)
  const BASS_MAX = 55; // G3

  const rootMidi = clampToRange(36 + bassChroma, BASS_MIN, 47);
  const thirdChroma = info.chromas[1] ?? (info.rootChroma + 4) % 12;
  const fifthChroma = info.chromas[2] ?? (info.rootChroma + 7) % 12;
  const seventhChroma = info.chromas[3];

  const thirdMidi = clampToRange(36 + thirdChroma, rootMidi + 2, BASS_MAX);
  const fifthMidi = clampToRange(36 + fifthChroma, rootMidi + 5, BASS_MAX);

  const nextInfo = nextChordSymbol
    ? parseRootAndChordInfo(nextChordSymbol)
    : info;
  const nextRootChroma = nextInfo.bassRoot
    ? (Note.chroma(nextInfo.bassRoot) ?? nextInfo.rootChroma)
    : nextInfo.rootChroma;
  const nextRootMidi = clampToRange(36 + nextRootChroma, BASS_MIN, 47);

  // Chromatic approach to next root (a half step below, or a half step above if too low)
  const approachMidi =
    nextRootMidi - 1 >= BASS_MIN ? nextRootMidi - 1 : nextRootMidi + 1;

  const totalWholeBeats = Math.max(1, Math.round(beats));

  if (totalWholeBeats === 1) {
    return [
      {
        beatInBar: 0,
        durationBeats: 1,
        midi: rootMidi,
        noteName: midiToName(rootMidi),
        frequencyHz: midiToFrequencyHz(rootMidi),
        role: "R",
      },
    ];
  }

  if (totalWholeBeats === 2) {
    const secondMidi = feel === "4-beat" ? approachMidi : fifthMidi;
    const secondRole: JamBassNote["role"] =
      feel === "4-beat" ? "approach" : "5";
    return [
      {
        beatInBar: 0,
        durationBeats: 1,
        midi: rootMidi,
        noteName: midiToName(rootMidi),
        frequencyHz: midiToFrequencyHz(rootMidi),
        role: "R",
      },
      {
        beatInBar: 1,
        durationBeats: 1,
        midi: secondMidi,
        noteName: midiToName(secondMidi),
        frequencyHz: midiToFrequencyHz(secondMidi),
        role: secondRole,
      },
    ];
  }

  if (feel === "2-feel") {
    if (style === "ISLAND") {
      // Dotted quarter + eighth + half style island bass groove
      return [
        {
          beatInBar: 0,
          durationBeats: 1.5,
          midi: rootMidi,
          noteName: midiToName(rootMidi),
          frequencyHz: midiToFrequencyHz(rootMidi),
          role: "R",
        },
        {
          beatInBar: 1.5,
          durationBeats: 1.5,
          midi: fifthMidi,
          noteName: midiToName(fifthMidi),
          frequencyHz: midiToFrequencyHz(fifthMidi),
          role: "5",
        },
        {
          beatInBar: 3,
          durationBeats: Math.max(0.5, beats - 3),
          midi: rootMidi + 12 <= BASS_MAX ? rootMidi + 12 : fifthMidi,
          noteName: midiToName(
            rootMidi + 12 <= BASS_MAX ? rootMidi + 12 : fifthMidi
          ),
          frequencyHz: midiToFrequencyHz(
            rootMidi + 12 <= BASS_MAX ? rootMidi + 12 : fifthMidi
          ),
          role: rootMidi + 12 <= BASS_MAX ? "R" : "5",
        },
      ];
    }

    const halfDur = beats / 2;
    return [
      {
        beatInBar: 0,
        durationBeats: halfDur,
        midi: rootMidi,
        noteName: midiToName(rootMidi),
        frequencyHz: midiToFrequencyHz(rootMidi),
        role: "R",
      },
      {
        beatInBar: halfDur,
        durationBeats: halfDur,
        midi: fifthMidi,
        noteName: midiToName(fifthMidi),
        frequencyHz: midiToFrequencyHz(fifthMidi),
        role: "5",
      },
    ];
  }

  // 4-beat walking bassline: Root -> 3rd -> 5th -> chromatic approach (or 3 notes for 3/4)
  if (totalWholeBeats === 3) {
    return [
      {
        beatInBar: 0,
        durationBeats: 1,
        midi: rootMidi,
        noteName: midiToName(rootMidi),
        frequencyHz: midiToFrequencyHz(rootMidi),
        role: "R",
      },
      {
        beatInBar: 1,
        durationBeats: 1,
        midi: thirdMidi,
        noteName: midiToName(thirdMidi),
        frequencyHz: midiToFrequencyHz(thirdMidi),
        role: "3",
      },
      {
        beatInBar: 2,
        durationBeats: 1,
        midi: approachMidi,
        noteName: midiToName(approachMidi),
        frequencyHz: midiToFrequencyHz(approachMidi),
        role: "approach",
      },
    ];
  }

  const notes: JamBassNote[] = [
    {
      beatInBar: 0,
      durationBeats: 1,
      midi: rootMidi,
      noteName: midiToName(rootMidi),
      frequencyHz: midiToFrequencyHz(rootMidi),
      role: "R",
    },
    {
      beatInBar: 1,
      durationBeats: 1,
      midi: thirdMidi,
      noteName: midiToName(thirdMidi),
      frequencyHz: midiToFrequencyHz(thirdMidi),
      role: "3",
    },
    {
      beatInBar: 2,
      durationBeats: 1,
      midi: fifthMidi,
      noteName: midiToName(fifthMidi),
      frequencyHz: midiToFrequencyHz(fifthMidi),
      role: "5",
    },
    {
      beatInBar: 3,
      durationBeats: Math.max(1, beats - 3),
      midi:
        nextChordSymbol || typeof seventhChroma !== "number"
          ? approachMidi
          : clampToRange(36 + seventhChroma, BASS_MIN, BASS_MAX),
      noteName: midiToName(
        nextChordSymbol || typeof seventhChroma !== "number"
          ? approachMidi
          : clampToRange(36 + seventhChroma, BASS_MIN, BASS_MAX)
      ),
      frequencyHz: midiToFrequencyHz(
        nextChordSymbol || typeof seventhChroma !== "number"
          ? approachMidi
          : clampToRange(36 + seventhChroma, BASS_MIN, BASS_MAX)
      ),
      role: nextChordSymbol || typeof seventhChroma !== "number" ? "approach" : "7",
    },
  ];

  return notes;
}

/**
 * Generates per-chord-tone overlays (Root, 3rd, 5th, 7th) for FullNeckFretboard
 * across Guitar and all Ukulele tunings (High-G, Low-G, Baritone).
 */
export function getFretboardChordToneOverlays(
  chordSymbol: string,
  matrix: FretboardMatrix
): FretboardChordToneOverlay[] {
  const info = parseRootAndChordInfo(chordSymbol);
  const roleByChroma = new Map<
    number,
    { label: string; color: string }
  >();

  for (const noteName of info.notes) {
    const pc = Note.chroma(noteName);
    if (typeof pc !== "number") continue;

    const interval = Interval.distance(info.root, noteName);
    if (interval === "1P" || interval === "8P" || pc === info.rootChroma) {
      roleByChroma.set(pc, { label: "R", color: "#f97316" }); // orange
    } else if (interval === "3m" || interval === "3M") {
      roleByChroma.set(pc, {
        label: interval === "3m" ? "♭3" : "3",
        color: "#10b981", // emerald
      });
    } else if (interval === "5d" || interval === "5P" || interval === "5A") {
      roleByChroma.set(pc, {
        label: interval === "5d" ? "♭5" : interval === "5A" ? "♯5" : "5",
        color: "#3b82f6", // blue
      });
    } else if (interval === "7m" || interval === "7M" || interval === "7d") {
      roleByChroma.set(pc, {
        label: interval === "7m" ? "♭7" : interval === "7M" ? "7" : "𝄫7",
        color: "#a855f7", // purple
      });
    } else {
      roleByChroma.set(pc, {
        label: interval.replace("M", "").replace("P", ""),
        color: "#a855f7",
      });
    }
  }

  const overlays: FretboardChordToneOverlay[] = [];
  for (const stringRow of matrix.strings) {
    for (const cell of stringRow.cells) {
      if (cell.isCapoBlocked) continue;
      const cellChroma = Note.chroma(cell.noteName);
      if (typeof cellChroma !== "number") continue;
      const match = roleByChroma.get(cellChroma);
      if (!match) continue;
      overlays.push({
        stringNumber: cell.stringNumber,
        fret: cell.fret,
        label: match.label,
        color: match.color,
      });
    }
  }

  return overlays;
}

export const DEFAULT_JAM_PRESETS: JamTrackPresetSeed[] = [
  {
    id: "preset-guitar-pop-axis",
    title: "I–V–vi–IV Pop Classic (G Major)",
    style: "POP",
    instrument: "GUITAR",
    bpm: 96,
    timeSignature: "4/4",
    isPublic: true,
    progressionJson: [
      { barNumber: 1, chord: "G", beats: 4 },
      { barNumber: 2, chord: "D", beats: 4 },
      { barNumber: 3, chord: "Em", beats: 4 },
      { barNumber: 4, chord: "C", beats: 4 },
    ],
  },
  {
    id: "preset-guitar-12bar-blues-a",
    title: "12-Bar Blues in A",
    style: "BLUES",
    instrument: "GUITAR",
    bpm: 100,
    timeSignature: "4/4",
    isPublic: true,
    progressionJson: [
      { barNumber: 1, chord: "A7", beats: 4 },
      { barNumber: 2, chord: "D7", beats: 4 },
      { barNumber: 3, chord: "A7", beats: 4 },
      { barNumber: 4, chord: "A7", beats: 4 },
      { barNumber: 5, chord: "D7", beats: 4 },
      { barNumber: 6, chord: "D7", beats: 4 },
      { barNumber: 7, chord: "A7", beats: 4 },
      { barNumber: 8, chord: "A7", beats: 4 },
      { barNumber: 9, chord: "E7", beats: 4 },
      { barNumber: 10, chord: "D7", beats: 4 },
      { barNumber: 11, chord: "A7", beats: 4 },
      { barNumber: 12, chord: "E7", beats: 4 },
    ],
  },
  {
    id: "preset-guitar-jazz-251",
    title: "Jazz II–V–I in C",
    style: "JAZZ",
    instrument: "GUITAR",
    bpm: 118,
    timeSignature: "4/4",
    isPublic: true,
    progressionJson: [
      { barNumber: 1, chord: "Dm7", beats: 4 },
      { barNumber: 2, chord: "G7", beats: 4 },
      { barNumber: 3, chord: "Cmaj7", beats: 4 },
      { barNumber: 4, chord: "A7", beats: 4 },
    ],
  },
  {
    id: "preset-guitar-folk-waltz",
    title: "Acoustic Folk Waltz (3/4)",
    style: "FOLK",
    instrument: "GUITAR",
    bpm: 88,
    timeSignature: "3/4",
    isPublic: true,
    progressionJson: [
      { barNumber: 1, chord: "C", beats: 3 },
      { barNumber: 2, chord: "Am", beats: 3 },
      { barNumber: 3, chord: "F", beats: 3 },
      { barNumber: 4, chord: "G7", beats: 3 },
    ],
  },
  {
    id: "preset-uke-island-pop",
    title: "Island I–V–vi–IV in C",
    style: "ISLAND",
    instrument: "UKULELE",
    bpm: 104,
    timeSignature: "4/4",
    isPublic: true,
    progressionJson: [
      { barNumber: 1, chord: "C", beats: 4 },
      { barNumber: 2, chord: "G", beats: 4 },
      { barNumber: 3, chord: "Am", beats: 4 },
      { barNumber: 4, chord: "F", beats: 4 },
    ],
  },
  {
    id: "preset-uke-12bar-blues-c",
    title: "12-Bar Blues in C (Uke)",
    style: "BLUES",
    instrument: "UKULELE",
    bpm: 96,
    timeSignature: "4/4",
    isPublic: true,
    progressionJson: [
      { barNumber: 1, chord: "C7", beats: 4 },
      { barNumber: 2, chord: "F7", beats: 4 },
      { barNumber: 3, chord: "C7", beats: 4 },
      { barNumber: 4, chord: "C7", beats: 4 },
      { barNumber: 5, chord: "F7", beats: 4 },
      { barNumber: 6, chord: "F7", beats: 4 },
      { barNumber: 7, chord: "C7", beats: 4 },
      { barNumber: 8, chord: "C7", beats: 4 },
      { barNumber: 9, chord: "G7", beats: 4 },
      { barNumber: 10, chord: "F7", beats: 4 },
      { barNumber: 11, chord: "C7", beats: 4 },
      { barNumber: 12, chord: "G7", beats: 4 },
    ],
  },
  {
    id: "preset-uke-jazz-turnaround",
    title: "Honolulu Jazz II–V–I–VI",
    style: "JAZZ",
    instrument: "UKULELE",
    bpm: 114,
    timeSignature: "4/4",
    isPublic: true,
    progressionJson: [
      { barNumber: 1, chord: "Dm7", beats: 4 },
      { barNumber: 2, chord: "G7", beats: 4 },
      { barNumber: 3, chord: "Cmaj7", beats: 4 },
      { barNumber: 4, chord: "A7", beats: 4 },
    ],
  },
];
