export type SongPlaybackPhase = "count-in" | "playing";

export interface SongPlaybackState {
  phase: SongPlaybackPhase;
  /** 0 before first count-in click; 1..beatsPerBar during count-in */
  countInBeat: number;
  barNumber: number;
  /** -1 before first beat click when resuming directly into playing; 0..beatsPerBar-1 during bar */
  beatIndex: number;
  waitingForBarAdvance: boolean;
  loopIterations: number;
}

export interface SongPlaybackConfig {
  beatsPerBar: number;
  totalBars: number;
  loopEnabled: boolean;
  loopStartBar: number;
  loopEndBar: number;
  practiceMode: boolean;
}

export function getNextBarNumber(
  currentBar: number,
  totalBars: number,
  loopEnabled: boolean,
  loopStartBar: number,
  clampedLoopEnd: number
): { nextBar: number; wrappedLoop: boolean } {
  const safeTotal = Math.max(1, totalBars);
  const safeStart = Math.max(1, Math.min(safeTotal, loopStartBar));
  const safeEnd = Math.max(safeStart, Math.min(safeTotal, clampedLoopEnd));

  if (loopEnabled && currentBar >= safeEnd) {
    return { nextBar: safeStart, wrappedLoop: true };
  }
  if (currentBar >= safeTotal) {
    return { nextBar: 1, wrappedLoop: false };
  }
  return { nextBar: currentBar + 1, wrappedLoop: false };
}

export function createSongPlaybackState(params: {
  startBar: number;
  withCountIn?: boolean;
}): SongPlaybackState {
  const withCountIn = params.withCountIn ?? true;
  return {
    phase: withCountIn ? "count-in" : "playing",
    countInBeat: 0,
    barNumber: Math.max(1, params.startBar),
    beatIndex: withCountIn ? 0 : -1,
    waitingForBarAdvance: false,
    loopIterations: 0,
  };
}

export function resumeSongPlaybackFromPracticePause(
  state: SongPlaybackState
): SongPlaybackState {
  return {
    ...state,
    phase: "playing",
    countInBeat: 0,
    beatIndex: -1,
    waitingForBarAdvance: false,
  };
}

export function advanceSongPlaybackTick(
  state: SongPlaybackState,
  config: SongPlaybackConfig
): SongPlaybackState {
  if (state.waitingForBarAdvance) {
    return state;
  }

  const beatsPerBar = Math.max(1, config.beatsPerBar);

  if (state.phase === "count-in") {
    const nextCount = state.countInBeat + 1;
    if (nextCount <= beatsPerBar) {
      return {
        ...state,
        countInBeat: nextCount,
      };
    }
    return {
      ...state,
      phase: "playing",
      countInBeat: 0,
      beatIndex: 0,
    };
  }

  const nextBeat = state.beatIndex + 1;
  if (nextBeat < beatsPerBar) {
    return {
      ...state,
      beatIndex: nextBeat,
    };
  }

  const { nextBar, wrappedLoop } = getNextBarNumber(
    state.barNumber,
    config.totalBars,
    config.loopEnabled,
    config.loopStartBar,
    config.loopEndBar
  );

  const nextIterations = wrappedLoop
    ? state.loopIterations + 1
    : state.loopIterations;

  if (config.practiceMode) {
    return {
      phase: "playing",
      countInBeat: 0,
      barNumber: nextBar,
      beatIndex: 0,
      waitingForBarAdvance: true,
      loopIterations: nextIterations,
    };
  }

  if (wrappedLoop) {
    // Current tick is the first click of the 1-bar loop count-in
    return {
      phase: "count-in",
      countInBeat: 1,
      barNumber: nextBar,
      beatIndex: 0,
      waitingForBarAdvance: false,
      loopIterations: nextIterations,
    };
  }

  return {
    ...state,
    phase: "playing",
    countInBeat: 0,
    barNumber: nextBar,
    beatIndex: 0,
    waitingForBarAdvance: false,
    loopIterations: nextIterations,
  };
}
