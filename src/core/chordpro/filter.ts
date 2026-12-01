import type { InstrumentKey } from "../tunings/presets";
import {
  simplifyChordSymbol,
  type ChordSimplificationMode,
} from "./simplify";

export interface PlayableSongCandidate {
  id: string;
  slug: string;
  title: string;
  artist: string;
  instrument: "GUITAR" | "UKULELE";
  ukuleleType?: "HIGH_G" | "LOW_G" | "BARITONE" | null;
  level: "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
  bpm: number;
  timeSignature: string;
  tuningId: string;
  capo: number;
  strummingPattern: string;
  requiredChords: string[];
}

export type SongPlayability = "playable" | "one_away" | "locked";

export interface AnnotatedSong<T extends PlayableSongCandidate = PlayableSongCandidate> {
  song: T;
  playability: SongPlayability;
  missingChords: string[];
}

function normalizeChordKey(chord: string): string {
  return chord.trim().replace("♭", "b").replace("♯", "#");
}

export function filterPlayableSongs<T extends PlayableSongCandidate>(
  songs: T[],
  knownChords: string[],
  options?: {
    instrument?: InstrumentKey;
    simplificationMode?: ChordSimplificationMode;
  }
): {
  playable: Array<AnnotatedSong<T>>;
  oneAway: Array<AnnotatedSong<T>>;
  allAnnotated: Array<AnnotatedSong<T>>;
} {
  const knownSet = new Set(knownChords.map(normalizeChordKey));
  const mode = options?.simplificationMode ?? "full";
  const playable: Array<AnnotatedSong<T>> = [];
  const oneAway: Array<AnnotatedSong<T>> = [];
  const allAnnotated: Array<AnnotatedSong<T>> = [];

  for (const song of songs) {
    const effectiveInst = options?.instrument ?? song.instrument;
    const missingChords = song.requiredChords.filter((c) => {
      const normalized = normalizeChordKey(c);
      if (knownSet.has(normalized)) return false;
      if (mode !== "full") {
        const simplified = normalizeChordKey(
          simplifyChordSymbol(normalized, effectiveInst, mode)
        );
        if (knownSet.has(simplified)) return false;
      }
      return true;
    });

    const playability: SongPlayability =
      missingChords.length === 0
        ? "playable"
        : missingChords.length === 1
          ? "one_away"
          : "locked";

    const item: AnnotatedSong<T> = { song, playability, missingChords };
    allAnnotated.push(item);

    if (playability === "playable") playable.push(item);
    else if (playability === "one_away") oneAway.push(item);
  }

  return { playable, oneAway, allAnnotated };
}
