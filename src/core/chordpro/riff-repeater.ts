export interface RiffRepeaterConfig {
  startTempoPct: number;     // default 60
  targetTempoPct: number;    // default 100
  stepPct: number;           // default 5
  cleanPassesRequired: number; // default 2
}

export interface RiffRepeaterState {
  enabled: boolean;
  startTempoPct: number;
  targetTempoPct: number;
  stepPct: number;
  cleanPassesRequired: number;
  currentTempoPct: number;
  cleanStreak: number;
  errorStreak: number;
  totalPasses: number;
  speedUps: number;
  lastStepDirection: "up" | "down" | "hold";
  lastFeedback: string;
}

export const DEFAULT_RIFF_REPEATER_CONFIG: RiffRepeaterConfig = {
  startTempoPct: 60,
  targetTempoPct: 100,
  stepPct: 5,
  cleanPassesRequired: 2,
};

export function createRiffRepeaterState(
  config: Partial<RiffRepeaterConfig> = {},
  enabled = true
): RiffRepeaterState {
  const merged = { ...DEFAULT_RIFF_REPEATER_CONFIG, ...config };
  const clampedStart = Math.max(25, Math.min(125, merged.startTempoPct));
  const clampedTarget = Math.max(clampedStart, Math.min(125, merged.targetTempoPct));

  return {
    enabled,
    startTempoPct: clampedStart,
    targetTempoPct: clampedTarget,
    stepPct: Math.max(5, merged.stepPct),
    cleanPassesRequired: Math.max(1, merged.cleanPassesRequired),
    currentTempoPct: clampedStart,
    cleanStreak: 0,
    errorStreak: 0,
    totalPasses: 0,
    speedUps: 0,
    lastStepDirection: "hold",
    lastFeedback: `Started Riff Repeater at ${clampedStart}% (${merged.cleanPassesRequired} clean passes to speed up).`,
  };
}

/**
 * Hysteresis speed-up state machine (PRD 11.2 Feature F15):
 * - Increment +stepPct after 2 consecutive clean loop passes (>= 85% accuracy)
 * - Step down -stepPct ONLY after 2 consecutive error passes (or 1 severe <60% pass)
 *   to avoid tempo ping-ponging.
 */
export function recordRiffLoopPass(
  prev: RiffRepeaterState,
  outcome: { clean?: boolean; accuracyPct?: number }
): RiffRepeaterState {
  const isClean =
    outcome.clean !== undefined
      ? outcome.clean
      : (outcome.accuracyPct ?? 0) >= 85;
  const isSevereError =
    !isClean && outcome.accuracyPct !== undefined && outcome.accuracyPct < 60;

  if (isClean) {
    const nextCleanStreak = prev.cleanStreak + 1;
    if (nextCleanStreak >= prev.cleanPassesRequired) {
      const nextTempo = Math.min(
        prev.targetTempoPct,
        prev.currentTempoPct + prev.stepPct
      );
      const reachedGoal = nextTempo >= prev.targetTempoPct && prev.currentTempoPct < prev.targetTempoPct;
      const steppedUp = nextTempo > prev.currentTempoPct;
      return {
        ...prev,
        currentTempoPct: nextTempo,
        cleanStreak: 0,
        errorStreak: 0,
        totalPasses: prev.totalPasses + 1,
        speedUps: prev.speedUps + (steppedUp ? 1 : 0),
        lastStepDirection: steppedUp ? "up" : "hold",
        lastFeedback: steppedUp
          ? reachedGoal
            ? `Goal reached! Speed up to target ${nextTempo}%.`
            : `2 clean loops! Auto-increased tempo +${prev.stepPct}% → ${nextTempo}%.`
          : `Clean pass at target ${nextTempo}%!`,
      };
    }

    return {
      ...prev,
      cleanStreak: nextCleanStreak,
      errorStreak: 0,
      totalPasses: prev.totalPasses + 1,
      lastStepDirection: "hold",
      lastFeedback: `Clean pass (${nextCleanStreak}/${prev.cleanPassesRequired} toward +${prev.stepPct}%).`,
    };
  }

  // Error pass hysteresis
  const nextErrorStreak = prev.errorStreak + 1;
  if (isSevereError || nextErrorStreak >= 2) {
    const nextTempo = Math.max(25, prev.currentTempoPct - prev.stepPct);
    const steppedDown = nextTempo < prev.currentTempoPct;
    return {
      ...prev,
      currentTempoPct: nextTempo,
      cleanStreak: 0,
      errorStreak: 0,
      totalPasses: prev.totalPasses + 1,
      lastStepDirection: steppedDown ? "down" : "hold",
      lastFeedback: steppedDown
        ? isSevereError
          ? `Severe miss (<60%) — slowed -${prev.stepPct}% → ${nextTempo}% to lock accuracy.`
          : `2 missed passes — slowed -${prev.stepPct}% → ${nextTempo}%.`
        : `Missed pass at minimum ${nextTempo}% tempo.`,
    };
  }

  return {
    ...prev,
    cleanStreak: 0,
    errorStreak: nextErrorStreak,
    totalPasses: prev.totalPasses + 1,
    lastStepDirection: "hold",
    lastFeedback: `Missed pass (1/2 tolerance) — holding at ${prev.currentTempoPct}% before stepping down.`,
  };
}

export function computeRiffRepeaterMasteryRatio(state: RiffRepeaterState): number {
  return Math.max(
    0,
    Math.min(100, Math.round((state.currentTempoPct / Math.max(1, state.targetTempoPct)) * 100))
  );
}
