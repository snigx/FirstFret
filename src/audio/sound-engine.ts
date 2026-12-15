import type { Soundfont } from "smplr";
import { getPublicMediaUrl } from "@/lib/storage";
import { getAudioContext } from "./context";

export type SoundInstrument = "GUITAR" | "UKULELE";

let guitarSampler: Soundfont | null = null;
let ukuleleSampler: Soundfont | null = null;
let guitarReady = false;
let ukuleleReady = false;
let samplerLoadAttempted = false;
let samplerAudioCtx: AudioContext | null = null;

export function getSoundfontUrls(): { guitar: string; ukulele: string } {
  return {
    guitar: getPublicMediaUrl("audio-samples", "acoustic_guitar_steel-mp3.js"),
    ukulele: getPublicMediaUrl("audio-samples", "acoustic_guitar_nylon-mp3.js"),
  };
}

export function shouldLoadRemoteSoundfonts(
  flag: string | undefined = process.env.NEXT_PUBLIC_AUDIO_SAMPLES_ENABLED
): boolean {
  return flag === "true";
}

/**
 * Instant zero-network Karplus-Strong plucked string synthesizer (~50 lines).
 * Used as immediate fallback when offline or while Soundfont samples load.
 */
export function playKarplusStrongNote(
  ctx: AudioContext,
  frequencyHz: number,
  durationSec = 1.6,
  volume = 0.45,
  startTime?: number
): void {
  const sampleRate = ctx.sampleRate;
  const totalSamples = Math.max(1, Math.floor(sampleRate * durationSec));
  const period = Math.max(2, Math.round(sampleRate / frequencyHz));
  const buffer = ctx.createBuffer(1, totalSamples, sampleRate);
  const data = buffer.getChannelData(0);

  // Initial noise pluck burst inside delay line
  const delayLine = new Float32Array(period);
  for (let i = 0; i < period; i++) {
    delayLine[i] = Math.random() * 2 - 1;
  }

  // Low-pass averaging feedback loop (classic Karplus-Strong damping)
  const decay = frequencyHz < 150 ? 0.996 : 0.993;
  let ptr = 0;
  for (let i = 0; i < totalSamples; i++) {
    const curr = delayLine[ptr];
    const next = delayLine[(ptr + 1) % period];
    const filtered = decay * 0.5 * (curr + next);
    delayLine[ptr] = filtered;
    data[i] = curr * volume;
    ptr = (ptr + 1) % period;
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const gain = ctx.createGain();
  const t0 = startTime ?? ctx.currentTime;
  gain.gain.setValueAtTime(1, t0);
  gain.gain.exponentialRampToValueAtTime(0.01, t0 + durationSec);

  src.connect(gain);
  gain.connect(ctx.destination);
  src.start(t0);
}

function frequencyToMidi(frequencyHz: number): number {
  return Math.round(69 + 12 * Math.log2(frequencyHz / 440));
}

function ensureSamplers(ctx: AudioContext): void {
  if (ctx.state === "closed") return;

  if (samplerAudioCtx !== ctx) {
    guitarSampler = null;
    ukuleleSampler = null;
    guitarReady = false;
    ukuleleReady = false;
    samplerLoadAttempted = false;
    samplerAudioCtx = ctx;
  }

  if (samplerLoadAttempted) return;
  samplerLoadAttempted = true;

  if (!shouldLoadRemoteSoundfonts()) {
    return;
  }

  void import("smplr")
    .then(({ CacheStorage, Soundfont }) => {
      if (ctx.state === "closed" || samplerAudioCtx !== ctx) return;
      try {
        const urls = getSoundfontUrls();
        const storage = CacheStorage("firstfret-samples");
        const g = Soundfont(ctx, {
          instrumentUrl: urls.guitar,
          storage,
          volume: 100,
        });
        guitarSampler = g;
        g.load
          .then(() => {
            if (samplerAudioCtx === ctx) {
              guitarReady = true;
            }
          })
          .catch(() => {
            guitarReady = false;
          });

        const u = Soundfont(ctx, {
          instrumentUrl: urls.ukulele,
          storage,
          volume: 100,
        });
        ukuleleSampler = u;
        u.load
          .then(() => {
            if (samplerAudioCtx === ctx) {
              ukuleleReady = true;
            }
          })
          .catch(() => {
            ukuleleReady = false;
          });
      } catch {
        guitarReady = false;
        ukuleleReady = false;
      }
    })
    .catch(() => {
      guitarReady = false;
      ukuleleReady = false;
    });
}

export async function playPluckedFrequency(
  frequencyHz: number,
  options?: {
    instrument?: SoundInstrument;
    durationSec?: number;
    delaySec?: number;
  }
): Promise<void> {
  const ctx = await getAudioContext();
  ensureSamplers(ctx);

  const instrument = options?.instrument ?? "GUITAR";
  const durationSec = options?.durationSec ?? 1.6;
  const delaySec = options?.delaySec ?? 0;
  const startTime = ctx.currentTime + delaySec;

  const midi = frequencyToMidi(frequencyHz);
  const exactMidiFreq = 440 * Math.pow(2, (midi - 69) / 12);
  const isExactSemitone = Math.abs(frequencyHz - exactMidiFreq) < 0.8;

  const sampler = instrument === "UKULELE" ? ukuleleSampler : guitarSampler;
  const isReady = instrument === "UKULELE" ? ukuleleReady : guitarReady;

  if (sampler && isReady && isExactSemitone) {
    try {
      sampler.start({
        note: midi,
        time: startTime,
        duration: durationSec,
        velocity: 95,
      });
      return;
    } catch {
      // Fall through to Karplus-Strong
    }
  }

  playKarplusStrongNote(ctx, frequencyHz, durationSec, 0.45, startTime);
}

export async function playChordFrequencies(
  frequenciesHz: Array<number | null>,
  options?: {
    instrument?: SoundInstrument;
    mode?: "strum" | "arpeggiate";
  }
): Promise<void> {
  const mode = options?.mode ?? "strum";
  const stepSec = mode === "strum" ? 0.035 : 0.35;
  const playable = frequenciesHz.filter((f): f is number => f !== null && f > 0);
  await Promise.all(
    playable.map((freq, idx) =>
      playPluckedFrequency(freq, {
        instrument: options?.instrument ?? "GUITAR",
        durationSec: mode === "strum" ? 1.8 : 1.3,
        delaySec: idx * stepSec,
      })
    )
  );
}

export async function playTuningLockChime(): Promise<void> {
  const ctx = await getAudioContext();
  const t = ctx.currentTime;
  [880, 1318.5].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, t + idx * 0.08);
    gain.gain.setValueAtTime(0.08, t + idx * 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + idx * 0.08 + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t + idx * 0.08);
    osc.stop(t + idx * 0.08 + 0.26);
  });
}
