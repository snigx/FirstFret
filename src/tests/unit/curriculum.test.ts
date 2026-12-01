import { describe, expect, it } from "vitest";
import { filterPlayableSongs, type PlayableSongCandidate } from "@/core/chordpro";
import { generateDailyRoutine } from "@/core/practice/routine";

const MOCK_SONGS: PlayableSongCandidate[] = [
  {
    id: "s1",
    slug: "four-chord",
    title: "Four Chord Song",
    artist: "FirstFret",
    instrument: "UKULELE",
    ukuleleType: "HIGH_G",
    level: "BEGINNER",
    bpm: 96,
    timeSignature: "4/4",
    tuningId: "uke-standard",
    capo: 0,
    strummingPattern: "D-D-U-U-D-U",
    requiredChords: ["C", "Am", "F", "G7"],
  },
  {
    id: "s2",
    slug: "five-chord",
    title: "Five Chord Song",
    artist: "FirstFret",
    instrument: "UKULELE",
    ukuleleType: "HIGH_G",
    level: "BEGINNER",
    bpm: 92,
    timeSignature: "4/4",
    tuningId: "uke-standard",
    capo: 0,
    strummingPattern: "D-D-U-U-D-U",
    requiredChords: ["C", "Am", "F", "G7", "Em"],
  },
  {
    id: "s3",
    slug: "seven-chord",
    title: "Advanced Jazz",
    artist: "FirstFret",
    instrument: "UKULELE",
    ukuleleType: "HIGH_G",
    level: "ADVANCED",
    bpm: 118,
    timeSignature: "4/4",
    tuningId: "uke-standard",
    capo: 0,
    strummingPattern: "D-Chuck-D-Chuck",
    requiredChords: ["Cmaj7", "A7", "Dm7", "G9"],
  },
];

describe("Playable Song Filter & Daily Routine Prioritization", () => {
  it("returns exact playable matches and flags 5-chord songs as 1 Chord Away", () => {
    const known = ["C", "Am", "F", "G7"];
    const result = filterPlayableSongs(MOCK_SONGS, known);

    expect(result.playable.map((i) => i.song.id)).toEqual(["s1"]);
    expect(result.oneAway.map((i) => i.song.id)).toEqual(["s2"]);
    expect(result.oneAway[0].missingChords).toEqual(["Em"]);
  });

  it("prioritizes lowest-mastery SkillMastery pairs in generateDailyRoutine()", () => {
    const routine = generateDailyRoutine({
      instrument: "UKULELE",
      level: "BEGINNER",
      knownChords: ["C", "Am", "F", "G7"],
      skillMasteries: [
        { skillKey: "omc:C-Am", displayName: "C ↔ Am", masteryScore: 90 },
        { skillKey: "omc:F-G7", displayName: "F ↔ G7", masteryScore: 20 },
      ],
      songs: MOCK_SONGS,
    });

    expect(routine.blocks.find((b) => b.type === "OMC")?.config.chords).toEqual([
      "F",
      "G7",
    ]);
    expect(routine.blocks.find((b) => b.type === "SONG")?.config.songId).toBe(
      "s1"
    );
  });
});
