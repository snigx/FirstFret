import type { SignalsmithStretchNode } from "signalsmith-stretch";
import { getAudioContext } from "./context";

export interface LoadedLocalAudioInfo {
  fileName: string;
  durationSeconds: number;
  sampleRate: number;
  channels: number;
}

/**
 * Client-side pitch-preserving MP3/WAV time-stretcher powered by `signalsmith-stretch`
 * running inside a WASM AudioWorklet. 100% browser-local ($0 upload cost).
 */
export class LocalStretchEngine {
  private ctx: AudioContext | null = null;
  private stretchNode: SignalsmithStretchNode | null = null;
  private gainNode: GainNode | null = null;
  private durationSec = 0;
  private currentRate = 1.0;
  private currentPositionSec = 0;
  private isPlaying = false;
  private loopEnabled = false;
  private loopStartSec = 0;
  private loopEndSec = 0;
  private onPositionChange?: (posSec: number) => void;
  private onPlayStateChange?: (playing: boolean) => void;

  async loadFile(
    file: File | Blob,
    fileName: string,
    onPositionChange?: (posSec: number) => void,
    onPlayStateChange?: (playing: boolean) => void
  ): Promise<LoadedLocalAudioInfo> {
    this.stop();
    this.onPositionChange = onPositionChange;
    this.onPlayStateChange = onPlayStateChange;

    const ctx = await getAudioContext();
    if (this.ctx && this.ctx !== ctx) {
      this.stretchNode?.disconnect();
      this.gainNode?.disconnect();
      this.stretchNode = null;
      this.gainNode = null;
    }
    this.ctx = ctx;

    const arrayBuffer = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));

    if (!this.stretchNode) {
      const SignalsmithStretch = (await import("signalsmith-stretch")).default;
      const outChannels = Math.max(1, Math.min(2, decoded.numberOfChannels));
      this.stretchNode = await SignalsmithStretch(ctx, {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [outChannels],
      });
      this.gainNode = ctx.createGain();
      this.gainNode.gain.value = 0.9;
      this.stretchNode.connect(this.gainNode);
      this.gainNode.connect(ctx.destination);
    } else {
      await this.stretchNode.dropBuffers();
    }

    const channelBuffers: Float32Array[] = [];
    for (let ch = 0; ch < decoded.numberOfChannels; ch++) {
      channelBuffers.push(new Float32Array(decoded.getChannelData(ch)));
    }
    if (channelBuffers.length === 1) {
      channelBuffers.push(new Float32Array(channelBuffers[0]));
    }

    this.durationSec = await this.stretchNode.addBuffers(channelBuffers);
    if (this.durationSec <= 0) {
      this.durationSec = decoded.duration;
    }

    this.currentPositionSec = 0;
    this.loopStartSec = 0;
    this.loopEndSec = this.durationSec;

    await this.stretchNode.setUpdateInterval(0.05, (inputTime) => {
      const clamped = Math.max(0, Math.min(this.durationSec, inputTime));
      this.currentPositionSec = clamped;
      this.onPositionChange?.(clamped);
      if (
        this.isPlaying &&
        !this.loopEnabled &&
        this.durationSec > 0 &&
        clamped >= this.durationSec - 0.05
      ) {
        void this.pause();
      }
    });

    return {
      fileName,
      durationSeconds: this.durationSec,
      sampleRate: decoded.sampleRate,
      channels: decoded.numberOfChannels,
    };
  }

  async play(startPosSec?: number): Promise<void> {
    if (!this.ctx || !this.stretchNode || this.durationSec <= 0) return;
    if (this.ctx.state === "suspended") {
      await this.ctx.resume();
    }
    const pos =
      typeof startPosSec === "number"
        ? Math.max(0, Math.min(this.durationSec, startPosSec))
        : this.currentPositionSec >= this.durationSec - 0.05
          ? 0
          : this.currentPositionSec;

    this.currentPositionSec = pos;
    this.isPlaying = true;
    this.onPlayStateChange?.(true);
    await this.applySchedule(pos);
  }

  async pause(): Promise<void> {
    if (!this.stretchNode) return;
    this.isPlaying = false;
    this.onPlayStateChange?.(false);
    await this.stretchNode.stop();
  }

  stop(): void {
    this.isPlaying = false;
    this.onPlayStateChange?.(false);
    this.currentPositionSec = this.loopEnabled ? this.loopStartSec : 0;
    if (this.stretchNode) {
      void this.stretchNode.stop();
    }
    this.onPositionChange?.(this.currentPositionSec);
  }

  async seek(posSec: number): Promise<void> {
    const clamped = Math.max(0, Math.min(this.durationSec, posSec));
    this.currentPositionSec = clamped;
    this.onPositionChange?.(clamped);
    if (this.isPlaying) {
      await this.applySchedule(clamped);
    }
  }

  async setTempoPct(tempoPct: number): Promise<void> {
    const clampedPct = Math.max(25, Math.min(125, tempoPct));
    this.currentRate = clampedPct / 100;
    if (this.isPlaying) {
      await this.applySchedule(this.currentPositionSec);
    }
  }

  async setLoop(params: {
    enabled: boolean;
    startSec: number;
    endSec: number;
  }): Promise<void> {
    this.loopEnabled = params.enabled;
    this.loopStartSec = Math.max(0, Math.min(this.durationSec, params.startSec));
    this.loopEndSec = Math.max(
      this.loopStartSec + 0.25,
      Math.min(this.durationSec, params.endSec)
    );
    if (this.isPlaying) {
      await this.applySchedule(this.currentPositionSec);
    }
  }

  private async applySchedule(inputPosSec: number): Promise<void> {
    if (!this.ctx || !this.stretchNode) return;
    const effectiveLoopStart = this.loopEnabled ? this.loopStartSec : 0;
    const effectiveLoopEnd = this.loopEnabled ? this.loopEndSec : 0;

    await this.stretchNode.schedule({
      output: this.ctx.currentTime + 0.03,
      active: true,
      input: inputPosSec,
      rate: this.currentRate,
      semitones: 0, // Strict pitch preservation across 25%–125%
      loopStart: effectiveLoopStart,
      loopEnd: effectiveLoopEnd,
    });
  }

  destroy(): void {
    this.stop();
    if (this.stretchNode) {
      try {
        void this.stretchNode.dropBuffers();
        this.stretchNode.disconnect();
      } catch {
        // Ignore disconnect errors on unmount
      }
      this.stretchNode = null;
    }
    if (this.gainNode) {
      try {
        this.gainNode.disconnect();
      } catch {
        // Ignore
      }
      this.gainNode = null;
    }
    this.onPositionChange = undefined;
  }
}
