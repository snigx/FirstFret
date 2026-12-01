import {
  getDefaultTuningId,
  getTuningById,
  type InstrumentKey,
} from "../tunings/presets";
import { getChordVoicings, type ChordVoicing } from "./catalog";

export interface AnchorFinger {
  stringNumber: number; // 1 = thinnest, 6/4 = thickest
  stringName: string;   // e.g., "B" or "E" or "G"
  fret: number;         // Absolute fret >= 1
  finger: number;       // 1=Index, 2=Middle, 3=Ring, 4=Pinky
  fingerLabel: string;
}

export interface GuideFinger {
  stringNumber: number;
  stringName: string;
  fromFret: number;
  toFret: number;
  finger: number;
  fingerLabel: string;
}

export interface PlacementStep {
  order: number;
  action: "keep" | "slide" | "place";
  stringNumber: number;
  stringName: string;
  fret: number;
  finger: number;
  fingerLabel: string;
  description: string;
}

export interface ChordTransitionAnalysis {
  fromChord: string;
  toChord: string;
  instrument: InstrumentKey;
  tuningId: string;
  fromVoicing: ChordVoicing | null;
  toVoicing: ChordVoicing | null;
  anchorFingers: AnchorFinger[];
  guideFingers: GuideFinger[];
  placementOrder: PlacementStep[];
  tip: string;
}

const FINGER_NAMES: Record<number, string> = {
  1: "Index",
  2: "Middle",
  3: "Ring",
  4: "Pinky",
};

/**
 * Beginner transition-optimized voicings: e.g. 4-finger G (Ring fixed on B string fret 3)
 * unlocks anchor-finger pivoting into D, Cadd9, Em7, and Dsus4.
 */
const ANCHOR_OPTIMIZED_GUITAR_G: ChordVoicing = {
  symbol: "G",
  root: "G",
  quality: "major",
  instrument: "GUITAR",
  tuningId: "guitar-standard",
  frets: [3, 2, 0, 0, 3, 3],
  fingers: [2, 1, 0, 0, 3, 4],
  baseFret: 1,
  barres: [],
};

const G_B3_ANCHOR_PARTNERS = new Set(["D", "Dsus4", "Dsus2", "Cadd9", "Em7", "D/F#"]);

function resolveAbsoluteFrets(voicing: ChordVoicing): number[] {
  const offset = Math.max(0, (voicing.baseFret ?? 1) - 1);
  return voicing.frets.map((f) => (f <= 0 ? f : f + offset));
}

function getStringLetter(noteWithOctave: string): string {
  return noteWithOctave.replace(/[0-9]/g, "");
}

function selectTransitionVoicings(
  fromChord: string,
  toChord: string,
  instrument: InstrumentKey,
  tuningId: string
): { fromVoicing: ChordVoicing | null; toVoicing: ChordVoicing | null; customTip?: string } {
  const fromList = getChordVoicings(fromChord, instrument, tuningId);
  const toList = getChordVoicings(toChord, instrument, tuningId);

  let fromVoicing = fromList[0] ?? null;
  let toVoicing = toList[0] ?? null;
  let customTip: string | undefined;

  if (instrument === "GUITAR" && tuningId === "guitar-standard") {
    if (fromChord === "G" && G_B3_ANCHOR_PARTNERS.has(toChord)) {
      fromVoicing = ANCHOR_OPTIMIZED_GUITAR_G;
      customTip = `Use 4-finger G (Ring on B3) so your Ring finger anchors straight into ${toChord}.`;
    } else if (toChord === "G" && G_B3_ANCHOR_PARTNERS.has(fromChord)) {
      toVoicing = ANCHOR_OPTIMIZED_GUITAR_G;
      customTip = `Keep Ring finger planted on B3 to pivot cleanly from ${fromChord} into 4-finger G.`;
    }
  }

  return { fromVoicing, toVoicing, customTip };
}

export function analyzeChordTransition(
  fromChord: string,
  toChord: string,
  instrument: InstrumentKey,
  tuningId?: string
): ChordTransitionAnalysis {
  const resolvedTuningId = tuningId ?? getDefaultTuningId(instrument);
  const preset = getTuningById(resolvedTuningId) ?? getTuningById(getDefaultTuningId(instrument))!;

  const { fromVoicing, toVoicing, customTip } = selectTransitionVoicings(
    fromChord,
    toChord,
    instrument,
    preset.id
  );

  if (!fromVoicing || !toVoicing) {
    return {
      fromChord,
      toChord,
      instrument,
      tuningId: preset.id,
      fromVoicing,
      toVoicing,
      anchorFingers: [],
      guideFingers: [],
      placementOrder: [],
      tip: `Switch between ${fromChord} and ${toChord} smoothly one finger at a time.`,
    };
  }

  const fromAbs = resolveAbsoluteFrets(fromVoicing);
  const toAbs = resolveAbsoluteFrets(toVoicing);
  const anchorFingers: AnchorFinger[] = [];
  const guideFingers: GuideFinger[] = [];
  const anchoredIndices = new Set<number>();
  const guidedIndices = new Set<number>();

  preset.strings.forEach((spec, idx) => {
    const f1 = fromAbs[idx] ?? -1;
    const f2 = toAbs[idx] ?? -1;
    const fin1 = fromVoicing.fingers[idx] ?? 0;
    const fin2 = toVoicing.fingers[idx] ?? 0;

    if (f1 > 0 && f2 > 0 && fin1 > 0 && fin1 === fin2) {
      const stringName = getStringLetter(spec.note);
      const fingerLabel = FINGER_NAMES[fin1] ?? `Finger ${fin1}`;
      if (f1 === f2) {
        anchoredIndices.add(idx);
        anchorFingers.push({
          stringNumber: spec.stringNumber,
          stringName,
          fret: f1,
          finger: fin1,
          fingerLabel,
        });
      } else {
        guidedIndices.add(idx);
        guideFingers.push({
          stringNumber: spec.stringNumber,
          stringName,
          fromFret: f1,
          toFret: f2,
          finger: fin1,
          fingerLabel,
        });
      }
    }
  });

  const placementOrder: PlacementStep[] = [];
  let order = 1;

  for (const anchor of anchorFingers) {
    placementOrder.push({
      order: order++,
      action: "keep",
      stringNumber: anchor.stringNumber,
      stringName: anchor.stringName,
      fret: anchor.fret,
      finger: anchor.finger,
      fingerLabel: anchor.fingerLabel,
      description: `Keep ${anchor.fingerLabel} (${anchor.finger}) planted on ${anchor.stringName} string fret ${anchor.fret}`,
    });
  }

  for (const guide of guideFingers) {
    placementOrder.push({
      order: order++,
      action: "slide",
      stringNumber: guide.stringNumber,
      stringName: guide.stringName,
      fret: guide.toFret,
      finger: guide.finger,
      fingerLabel: guide.fingerLabel,
      description: `Slide ${guide.fingerLabel} (${guide.finger}) on ${guide.stringName} string from fret ${guide.fromFret} → ${guide.toFret}`,
    });
  }

  // Remaining target fingers ordered thickest -> thinnest (bass note first)
  preset.strings.forEach((spec, idx) => {
    if (anchoredIndices.has(idx) || guidedIndices.has(idx)) return;
    const fret = toAbs[idx] ?? -1;
    const finger = toVoicing.fingers[idx] ?? 0;
    if (fret <= 0 || finger <= 0) return;
    const stringName = getStringLetter(spec.note);
    const fingerLabel = FINGER_NAMES[finger] ?? `Finger ${finger}`;
    placementOrder.push({
      order: order++,
      action: "place",
      stringNumber: spec.stringNumber,
      stringName,
      fret,
      finger,
      fingerLabel,
      description: `Place ${fingerLabel} (${finger}) on ${stringName} string fret ${fret}`,
    });
  });

  const tip =
    customTip ??
    (anchorFingers.length > 0
      ? `Anchor ${anchorFingers
          .map((a) => `${a.fingerLabel} (${a.stringName}${a.fret})`)
          .join(", ")} — never lift it when moving to ${toChord}!`
      : guideFingers.length > 0
        ? `Keep light pressure and slide ${guideFingers
            .map((g) => `${g.fingerLabel} on ${g.stringName}`)
            .join(", ")} along the string into ${toChord}.`
        : `Aim your lowest bass finger into ${toChord} first, then drop remaining fingers together as one shape.`);

  return {
    fromChord,
    toChord,
    instrument,
    tuningId: preset.id,
    fromVoicing,
    toVoicing,
    anchorFingers,
    guideFingers,
    placementOrder,
    tip,
  };
}
