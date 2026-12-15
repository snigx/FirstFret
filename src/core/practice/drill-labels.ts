/**
 * Shared human-readable formatting helpers for drill target keys and skill mastery labels.
 */

export function formatSprintTarget(targetKey: string): string {
  return targetKey
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatDrillDisplayName(drillType: string, targetKey: string): string {
  switch (drillType) {
    case "OMC":
      return `One-Minute Changes (${targetKey.replace("-", " ↔ ")})`;
    case "CHORD_PERFECT":
      return `Chord Perfect (${targetKey})`;
    case "SCALE_RUNNER":
      return `Scale Runner (${targetKey})`;
    case "FRETBOARD_SPRINT":
      return `Fretboard Sprint (${formatSprintTarget(targetKey)})`;
    case "RHYTHM_LOCK":
    case "SILENT_BARS":
    case "RHYTHM_PYRAMID":
      return `Rhythm (${targetKey})`;
    case "CHORD_CHROMAGRAM":
      return `Open-Chord Recognition (${targetKey})`;
    default:
      return `Perfect Fast Changes (${targetKey.replace("-", " ↔ ")})`;
  }
}

export function formatMasteryDisplayName(skillKey: string, fallbackDisplayName: string): string {
  if (!skillKey.startsWith("fretboard_sprint:")) {
    return fallbackDisplayName;
  }
  return `Fretboard Sprint (${formatSprintTarget(skillKey.slice("fretboard_sprint:".length))})`;
}
