export interface ChordProToken {
  chord: string | null;
  lyric: string;
}

export interface ChordProLine {
  type: "lyric" | "comment" | "empty";
  section?: string;
  tokens: ChordProToken[];
  rawText: string;
}

export interface ChordProBar {
  barNumber: number; // 1-based bar index for A-B looper
  section: string;
  chord: string;
  lyricPreview: string;
  tokens: ChordProToken[];
}

export interface ChordProDocument {
  title: string;
  artist: string;
  bpm: number;
  capo: number;
  tuning: string;
  timeSignature: string;
  strummingPattern: string;
  chords: string[];
  sections: Array<{ name: string; lines: ChordProLine[] }>;
  bars: ChordProBar[];
}

const DIRECTIVE_RE = /^\{([a-zA-Z_-]+)\s*(?::\s*(.*?))?\}$/;
const CHORD_TOKEN_RE = /\[([^\]]+)\]/g;

export function parseChordPro(content: string): ChordProDocument {
  const lines = content.replace(/\r\n/g, "\n").split("\n");

  let title = "Untitled Song";
  let artist = "Unknown Artist";
  let bpm = 90;
  let capo = 0;
  let tuning = "Standard";
  let timeSignature = "4/4";
  let strummingPattern = "D-DU-UDU";

  const uniqueChords: string[] = [];
  const sections: Array<{ name: string; lines: ChordProLine[] }> = [];
  const bars: ChordProBar[] = [];

  let currentSectionName = "Verse";
  let currentSectionLines: ChordProLine[] = [];

  const flushSection = () => {
    if (currentSectionLines.length > 0) {
      sections.push({ name: currentSectionName, lines: currentSectionLines });
      currentSectionLines = [];
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      if (currentSectionLines.length > 0) {
        currentSectionLines.push({ type: "empty", tokens: [], rawText: "" });
      }
      continue;
    }

    const dirMatch = trimmed.match(DIRECTIVE_RE);
    if (dirMatch) {
      const key = dirMatch[1].toLowerCase();
      const val = (dirMatch[2] ?? "").trim();

      if (key === "title" || key === "t") {
        if (val) title = val;
      } else if (key === "artist" || key === "subtitle" || key === "st") {
        if (val) artist = val;
      } else if (key === "bpm" || key === "tempo") {
        const parsed = parseInt(val, 10);
        if (Number.isFinite(parsed) && parsed >= 30 && parsed <= 240) bpm = parsed;
      } else if (key === "capo") {
        const parsed = parseInt(val, 10);
        if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 12) capo = parsed;
      } else if (key === "tuning") {
        if (val) tuning = val;
      } else if (key === "time") {
        if (val) timeSignature = val;
      } else if (key === "strumming") {
        if (val) strummingPattern = val;
      } else if (key === "section" || key === "c" || key === "comment") {
        flushSection();
        currentSectionName = val || "Section";
      }
      continue;
    }

    // Parse inline [Chord] tokens
    const tokens: ChordProToken[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    CHORD_TOKEN_RE.lastIndex = 0;

    while ((match = CHORD_TOKEN_RE.exec(rawLine)) !== null) {
      if (match.index > lastIndex) {
        const leadingText = rawLine.slice(lastIndex, match.index);
        if (tokens.length > 0) {
          tokens[tokens.length - 1].lyric += leadingText;
        } else if (leadingText.length > 0) {
          tokens.push({ chord: null, lyric: leadingText });
        }
      }
      const chordName = match[1].trim();
      if (chordName && !uniqueChords.includes(chordName)) {
        uniqueChords.push(chordName);
      }
      tokens.push({ chord: chordName, lyric: "" });
      lastIndex = match.index + match[0].length;
    }

    if (lastIndex < rawLine.length) {
      const trailing = rawLine.slice(lastIndex);
      if (tokens.length > 0) {
        tokens[tokens.length - 1].lyric += trailing;
      } else {
        tokens.push({ chord: null, lyric: trailing });
      }
    }

    currentSectionLines.push({
      type: "lyric",
      section: currentSectionName,
      tokens,
      rawText: rawLine,
    });

    // Derive playable bar entries for Song Player & A-B looper
    const chordTokens = tokens.filter((t) => t.chord !== null);
    if (chordTokens.length > 0) {
      for (const ct of chordTokens) {
        bars.push({
          barNumber: bars.length + 1,
          section: currentSectionName,
          chord: ct.chord!,
          lyricPreview: ct.lyric.trim(),
          tokens: [ct],
        });
      }
    } else {
      const prevChord = bars[bars.length - 1]?.chord ?? uniqueChords[0] ?? "C";
      bars.push({
        barNumber: bars.length + 1,
        section: currentSectionName,
        chord: prevChord,
        lyricPreview: trimmed,
        tokens,
      });
    }
  }

  flushSection();

  return {
    title,
    artist,
    bpm,
    capo,
    tuning,
    timeSignature,
    strummingPattern,
    chords: uniqueChords,
    sections,
    bars,
  };
}
