import {
  METRONOME_LOOKAHEAD_SEC,
  clampBpm,
  getStepSounds,
  getSubdivisionsPerBeat,
  getTimeSignatureSpec,
  scheduleGrooveSound,
  type GrooveId,
  type Subdivision,
  type TimeSignature,
} from "@/core/metronome";
import { getAudioContext } from "./context";

export interface VisualBeatEvent {
  beatIndex: number;
  subIndex: number;
  barIndex: number;
  beatsPerBar: number;
  timeSec: number;
}

export interface MetronomeConfig {
  bpm: number;
  timeSignature: TimeSignature;
  subdivision: Subdivision;
  groove: GrooveId;
  /** Positive delays visual trigger to match Bluetooth / output latency */
  visualOffsetMs?: number;
  /** Mutes audio clicks/grooves while keeping sample-accurate Beat timestamps running */
  muted?: boolean;
}

export function clampVisualOffsetMs(offsetMs: number | undefined): number {
  if (typeof offsetMs !== "number" || !Number.isFinite(offsetMs)) return 0;
  return Math.max(-250, Math.min(250, Math.round(offsetMs)));
}

export function shouldFireVisualBeat(
  eventTimeSec: number,
  currentTimeSec: number,
  visualOffsetMs: number,
  leadSec = 0.015
): boolean {
  const offsetSec = clampVisualOffsetMs(visualOffsetMs) / 1000;
  return eventTimeSec + offsetSec <= currentTimeSec + leadSec;
}

export class MetronomeEngine {
  private worker: Worker | null = null;
  private ctx: AudioContext | null = null;
  private running = false;
  private nextNoteTimeSec = 0;
  private currentBeat = 0;
  private currentSub = 0;
  private currentBar = 0;
  private rafId: number | null = null;
  private visualQueue: VisualBeatEvent[] = [];
  private config: Required<MetronomeConfig> = {
    bpm: 90,
    timeSignature: "4/4",
    subdivision: "quarter",
    groove: "click",
    visualOffsetMs: 0,
    muted: false,
  };
  private onVisualBeat: ((event: VisualBeatEvent) => void) | null = null;
  private onAudioScheduled: ((event: VisualBeatEvent) => void) | null = null;
  private barConfigResolver:
    | ((barIndex: number) => { muted?: boolean; subdivision?: Subdivision })
    | null = null;

  setConfig(next: Partial<MetronomeConfig>): void {
    this.config = {
      ...this.config,
      ...next,
      bpm: clampBpm(next.bpm ?? this.config.bpm),
      visualOffsetMs: clampVisualOffsetMs(
        next.visualOffsetMs ?? this.config.visualOffsetMs
      ),
      muted: next.muted ?? this.config.muted,
    };
  }

  setVisualCallback(cb: ((event: VisualBeatEvent) => void) | null): void {
    this.onVisualBeat = cb;
  }

  setAudioScheduledCallback(
    cb: ((event: VisualBeatEvent) => void) | null
  ): void {
    this.onAudioScheduled = cb;
  }

  setBarConfigResolver(
    resolver:
      | ((barIndex: number) => { muted?: boolean; subdivision?: Subdivision })
      | null
  ): void {
    this.barConfigResolver = resolver;
  }

  getContextCurrentTimeSec(): number | null {
    return this.ctx ? this.ctx.currentTime : null;
  }

  private startSeq = 0;

  async start(initialConfig?: Partial<MetronomeConfig>): Promise<void> {
    if (initialConfig) this.setConfig(initialConfig);
    if (this.running) return;

    const seq = ++this.startSeq;
    const ctx = await getAudioContext();
    if (seq !== this.startSeq) return;

    this.ctx = ctx;
    this.running = true;
    this.currentBeat = 0;
    this.currentSub = 0;
    this.currentBar = 0;
    this.visualQueue = [];
    this.nextNoteTimeSec = this.ctx.currentTime + 0.04;

    if (!this.worker && typeof Worker !== "undefined") {
      this.worker = new Worker("/workers/metronome-worker.js");
      this.worker.onmessage = (event) => {
        if (event.data === "tick") {
          this.schedulerTick();
        }
      };
    }

    this.schedulerTick();
    this.worker?.postMessage("start");
    this.startVisualLoop();
  }

  stop(): void {
    this.startSeq += 1;
    this.running = false;
    this.worker?.postMessage("stop");
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.visualQueue = [];
  }

  destroy(): void {
    this.stop();
    this.worker?.terminate();
    this.worker = null;
  }

  private schedulerTick(): void {
    if (!this.running || !this.ctx) return;

    const { beatsPerBar } = getTimeSignatureSpec(this.config.timeSignature);
    const secondsPerBeat = 60 / this.config.bpm;

    while (this.nextNoteTimeSec < this.ctx.currentTime + METRONOME_LOOKAHEAD_SEC) {
      const barOverrides = this.barConfigResolver?.(this.currentBar);
      const effectiveSub = barOverrides?.subdivision ?? this.config.subdivision;
      const effectiveMuted = barOverrides?.muted ?? this.config.muted;
      const subPerBeat = getSubdivisionsPerBeat(effectiveSub);
      const secondsPerSub = secondsPerBeat / subPerBeat;

      if (!effectiveMuted) {
        const sounds = getStepSounds({
          groove: this.config.groove,
          beatIndex: this.currentBeat,
          subIndex: this.currentSub,
          subdivisionsPerBeat: subPerBeat,
          beatsPerBar,
        });

        for (const sound of sounds) {
          scheduleGrooveSound(
            this.ctx,
            this.ctx.destination,
            this.nextNoteTimeSec,
            sound
          );
        }
      }

      const ev: VisualBeatEvent = {
        beatIndex: this.currentBeat,
        subIndex: this.currentSub,
        barIndex: this.currentBar,
        beatsPerBar,
        timeSec: this.nextNoteTimeSec,
      };
      this.visualQueue.push(ev);
      this.onAudioScheduled?.(ev);

      this.nextNoteTimeSec += secondsPerSub;
      this.currentSub++;
      if (this.currentSub >= subPerBeat) {
        this.currentSub = 0;
        this.currentBeat++;
        if (this.currentBeat >= beatsPerBar) {
          this.currentBeat = 0;
          this.currentBar++;
        }
      }
    }
  }

  private startVisualLoop(): void {
    const loop = () => {
      if (!this.running || !this.ctx) return;
      const now = this.ctx.currentTime;
      while (
        this.visualQueue.length > 0 &&
        shouldFireVisualBeat(
          this.visualQueue[0].timeSec,
          now,
          this.config.visualOffsetMs
        )
      ) {
        const ev = this.visualQueue.shift()!;
        this.onVisualBeat?.(ev);
      }
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }
}

let sharedMetronomeEngine: MetronomeEngine | null = null;

export function getMetronomeEngine(): MetronomeEngine {
  if (!sharedMetronomeEngine) {
    sharedMetronomeEngine = new MetronomeEngine();
  }
  return sharedMetronomeEngine;
}
