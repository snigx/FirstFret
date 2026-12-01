export type TimeSignature = "4/4" | "3/4" | "6/8" | "2/4";
export type Subdivision = "quarter" | "eighth" | "triplet" | "sixteenth";
export type GrooveId = "click" | "rock" | "folk" | "blues" | "island";
export type GrooveSound = "accent" | "click" | "sub" | "kick" | "snare" | "hihat";

export interface TimeSignatureSpec {
  beatsPerBar: number;
  beatUnit: number;
}

export const GROOVE_LABELS: Record<GrooveId, string> = {
  click: "Click Only",
  rock: "Basic Rock",
  folk: "Acoustic Folk",
  blues: "Blues Shuffle",
  island: "Island / Ukulele Groove",
};

export function getTimeSignatureSpec(sig: TimeSignature): TimeSignatureSpec {
  switch (sig) {
    case "3/4":
      return { beatsPerBar: 3, beatUnit: 4 };
    case "6/8":
      return { beatsPerBar: 6, beatUnit: 8 };
    case "2/4":
      return { beatsPerBar: 2, beatUnit: 4 };
    case "4/4":
    default:
      return { beatsPerBar: 4, beatUnit: 4 };
  }
}

export function getSubdivisionsPerBeat(sub: Subdivision): number {
  switch (sub) {
    case "eighth":
      return 2;
    case "triplet":
      return 3;
    case "sixteenth":
      return 4;
    case "quarter":
    default:
      return 1;
  }
}

export function getStepSounds(params: {
  groove: GrooveId;
  beatIndex: number;
  subIndex: number;
  subdivisionsPerBeat: number;
  beatsPerBar: number;
}): GrooveSound[] {
  const { groove, beatIndex, subIndex, subdivisionsPerBeat, beatsPerBar } = params;
  const isBeatDown = subIndex === 0;
  const barBeat = beatIndex % beatsPerBar;

  if (groove === "click") {
    if (isBeatDown) {
      return [barBeat === 0 ? "accent" : "click"];
    }
    return ["sub"];
  }

  if (groove === "rock") {
    const sounds: GrooveSound[] = [];
    if (isBeatDown) {
      if (barBeat === 0 || (beatsPerBar >= 4 && barBeat === 2)) {
        sounds.push("kick");
      } else {
        sounds.push("snare");
      }
      sounds.push("hihat");
    } else if (subdivisionsPerBeat === 2 || subIndex === 2) {
      sounds.push("hihat");
    }
    return sounds;
  }

  if (groove === "folk") {
    const sounds: GrooveSound[] = [];
    if (isBeatDown) {
      if (barBeat === 0 || (beatsPerBar >= 4 && barBeat === 2)) {
        sounds.push("kick");
      } else {
        sounds.push("hihat");
        sounds.push("snare");
      }
    } else if (subIndex === Math.floor(subdivisionsPerBeat / 2)) {
      sounds.push("hihat");
    }
    return sounds;
  }

  if (groove === "blues") {
    const sounds: GrooveSound[] = [];
    if (isBeatDown) {
      if (barBeat === 0 || (beatsPerBar >= 4 && barBeat === 2)) {
        sounds.push("kick");
      } else {
        sounds.push("snare");
      }
      sounds.push("hihat");
    } else if (subdivisionsPerBeat === 3 && subIndex === 2) {
      // Shuffle swing "and-a" on 3rd triplet subdivision
      sounds.push("hihat");
    } else if (subdivisionsPerBeat !== 3 && subIndex === subdivisionsPerBeat - 1) {
      sounds.push("hihat");
    }
    return sounds;
  }

  // Island / Ukulele Groove (D - D U - U D U feel)
  const sounds: GrooveSound[] = [];
  if (isBeatDown) {
    if (barBeat === 0) {
      sounds.push("kick");
      sounds.push("accent");
    } else if (barBeat === 1 || (beatsPerBar >= 4 && barBeat === 3)) {
      sounds.push("snare");
    } else {
      sounds.push("hihat");
    }
  } else if (
    (barBeat === 1 || barBeat === 2 || barBeat === 3) &&
    subIndex === Math.floor(subdivisionsPerBeat / 2)
  ) {
    sounds.push("hihat");
  }
  return sounds;
}
