import {
  getStepSounds,
  getSubdivisionsPerBeat,
  getTimeSignatureSpec,
  type GrooveId,
  type GrooveSound,
  type Subdivision,
  type TimeSignature,
} from "./grooves";

export const METRONOME_WORKER_INTERVAL_MS = 25;
export const METRONOME_LOOKAHEAD_SEC = 0.1;
export const METRONOME_MIN_BPM = 40;
export const METRONOME_MAX_BPM = 220;

export interface ScheduledStep {
  stepIndex: number;
  beatIndex: number;
  subIndex: number;
  barIndex: number;
  timeSec: number;
  sounds: GrooveSound[];
}

export function clampBpm(bpm: number): number {
  if (!Number.isFinite(bpm)) return 100;
  return Math.min(METRONOME_MAX_BPM, Math.max(METRONOME_MIN_BPM, Math.round(bpm)));
}

export function computeTapTempoBpm(timestampsMs: number[]): number | null {
  if (timestampsMs.length < 2) return null;
  const recent = timestampsMs.slice(-4);
  const intervals: number[] = [];
  for (let i = 1; i < recent.length; i++) {
    const diff = recent[i] - recent[i - 1];
    if (diff > 150 && diff <= 2000) {
      intervals.push(diff);
    }
  }
  if (intervals.length === 0) return null;
  const avgMs = intervals.reduce((acc, v) => acc + v, 0) / intervals.length;
  return clampBpm(60000 / avgMs);
}

/**
 * Pure deterministic beat grid generator.
 * Exact interval math shared between live Web Worker scheduler and OfflineAudioContext tests.
 */
export function computeBeatTimesSec(params: {
  bpm: number;
  count: number;
  startTimeSec?: number;
}): number[] {
  const { bpm, count, startTimeSec = 0 } = params;
  const secondsPerBeat = 60 / clampBpm(bpm);
  const times: number[] = [];
  for (let i = 0; i < count; i++) {
    times.push(startTimeSec + i * secondsPerBeat);
  }
  return times;
}

export function computeStepSchedule(params: {
  bpm: number;
  timeSignature: TimeSignature;
  subdivision: Subdivision;
  groove: GrooveId;
  bars: number;
  startTimeSec?: number;
}): ScheduledStep[] {
  const {
    bpm,
    timeSignature,
    subdivision,
    groove,
    bars,
    startTimeSec = 0,
  } = params;
  const { beatsPerBar } = getTimeSignatureSpec(timeSignature);
  const subPerBeat = getSubdivisionsPerBeat(subdivision);
  const secondsPerBeat = 60 / clampBpm(bpm);
  const secondsPerStep = secondsPerBeat / subPerBeat;

  const steps: ScheduledStep[] = [];
  const totalBeats = bars * beatsPerBar;
  let stepIndex = 0;

  for (let b = 0; b < totalBeats; b++) {
    const beatInBar = b % beatsPerBar;
    const barIndex = Math.floor(b / beatsPerBar);
    for (let s = 0; s < subPerBeat; s++) {
      steps.push({
        stepIndex,
        beatIndex: beatInBar,
        subIndex: s,
        barIndex,
        timeSec: startTimeSec + stepIndex * secondsPerStep,
        sounds: getStepSounds({
          groove,
          beatIndex: beatInBar,
          subIndex: s,
          subdivisionsPerBeat: subPerBeat,
          beatsPerBar,
        }),
      });
      stepIndex++;
    }
  }

  return steps;
}

/**
 * Synthesizes and schedules one metronome click or drum hit cleanly on either
 * live AudioContext or OfflineAudioContext (including web-audio-engine in Node tests).
 */
export function scheduleGrooveSound(
  ctx: BaseAudioContext,
  destination: AudioNode,
  timeSec: number,
  sound: GrooveSound
): void {
  if (sound === "accent" || sound === "click" || sound === "sub") {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    const freq = sound === "accent" ? 1100 : sound === "click" ? 800 : 560;
    const peak = sound === "accent" ? 0.65 : sound === "click" ? 0.42 : 0.22;
    const dur = sound === "accent" ? 0.045 : 0.035;

    osc.frequency.setValueAtTime(freq, timeSec);
    gain.gain.setValueAtTime(peak, timeSec);
    gain.gain.exponentialRampToValueAtTime(0.0001, timeSec + dur);

    osc.connect(gain);
    gain.connect(destination);
    osc.start(timeSec);
    osc.stop(timeSec + dur + 0.005);
    return;
  }

  if (sound === "kick") {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(140, timeSec);
    osc.frequency.exponentialRampToValueAtTime(48, timeSec + 0.09);

    gain.gain.setValueAtTime(0.75, timeSec);
    gain.gain.exponentialRampToValueAtTime(0.0001, timeSec + 0.14);

    osc.connect(gain);
    gain.connect(destination);
    osc.start(timeSec);
    osc.stop(timeSec + 0.15);
    return;
  }

  // Snare or hi-hat via deterministic short noise burst
  const length = Math.max(1, Math.floor(ctx.sampleRate * (sound === "snare" ? 0.09 : 0.035)));
  const noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const channel = noiseBuffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    channel[i] = (Math.sin(i * 12.9898) * 43758.5453) % 1;
  }

  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = sound === "snare" ? "bandpass" : "highpass";
  filter.frequency.setValueAtTime(sound === "snare" ? 1800 : 6500, timeSec);

  const gain = ctx.createGain();
  const peak = sound === "snare" ? 0.45 : 0.22;
  const dur = sound === "snare" ? 0.085 : 0.032;
  gain.gain.setValueAtTime(peak, timeSec);
  gain.gain.exponentialRampToValueAtTime(0.0001, timeSec + dur);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(destination);
  src.start(timeSec);
  src.stop(timeSec + dur + 0.005);
}
