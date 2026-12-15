import type { DrumMachine, ElectricPiano, Smolken } from "smplr";
import { getPublicMediaUrl } from "@/lib/storage";
import {
  generateCompingVoicing,
  generateWalkingBasslineForChord,
  groupProgressionIntoBars,
  type JamProgressionEntry,
  type JamStyle,
} from "@/core/jam/generator";
import { getAudioContext } from "./context";
import { shouldLoadRemoteSoundfonts } from "./sound-engine";

export interface JamPlaybackState {
  isPlaying: boolean;
  barIndex: number;
  barNumber: number;
  beatInBar: number;
  slotIndex: number;
  activeChord: string;
}

export interface JamMixerState {
  drumsVolume: number; // 0..1
  drumsMuted: boolean;
  bassVolume: number;
  bassMuted: boolean;
  keysVolume: number;
  keysMuted: boolean;
}

interface FlattenedSlot {
  slotIndex: number;
  barIndex: number;
  barNumber: number;
  beatInBar: number;
  chord: string;
  beats: number;
  nextChord: string;
  midiNotes: number[];
  frequenciesHz: number[];
}

interface ScheduledVisualEvent {
  audioTimeSec: number;
  slotIndex: number;
  barIndex: number;
  barNumber: number;
  beatInBar: number;
  chord: string;
}

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.22;

export class JamTrackEngine {
  private ctx: AudioContext | null = null;
  private drumsBus: GainNode | null = null;
  private bassBus: GainNode | null = null;
  private keysBus: GainNode | null = null;
  private masterBus: GainNode | null = null;

  private remoteSmolken: Smolken | null = null;
  private remoteEp: ElectricPiano | null = null;
  private remoteDrums: DrumMachine | null = null;
  private remoteSmolkenReady = false;
  private remoteEpReady = false;
  private remoteDrumsReady = false;
  private remoteLoadStarted = false;

  private timerId: number | null = null;
  private rafId: number | null = null;
  private running = false;

  private bpm = 100;
  private beatsPerBar = 4;
  private style: JamStyle = "POP";
  private visualOffsetMs = 0;

  private flattenedSlots: FlattenedSlot[] = [];
  private cursorSlot = 0;
  private cursorBeatInSlot = 0;
  private nextBeatTimeSec = 0;
  private prevCompCenterMidi = 58;

  private scheduledVisuals: ScheduledVisualEvent[] = [];
  private lastEmittedKey = "";

  private mixer: JamMixerState = {
    drumsVolume: 0.78,
    drumsMuted: false,
    bassVolume: 0.85,
    bassMuted: false,
    keysVolume: 0.72,
    keysMuted: false,
  };

  private onStateUpdate?: (state: JamPlaybackState) => void;

  setConfig(params: {
    progression: JamProgressionEntry[];
    bpm: number;
    timeSignature: string;
    style: JamStyle;
    visualOffsetMs?: number;
  }): void {
    const [numStr] = params.timeSignature.split("/");
    this.beatsPerBar = Math.max(2, Math.min(8, Number.parseInt(numStr ?? "4", 10) || 4));
    this.bpm = Math.max(40, Math.min(220, Math.round(params.bpm)));
    this.style = params.style;
    this.visualOffsetMs = params.visualOffsetMs ?? 0;

    const bars = groupProgressionIntoBars(params.progression);
    const linear: Array<{
      barIndex: number;
      barNumber: number;
      beatInBar: number;
      chord: string;
      beats: number;
    }> = [];

    bars.forEach((bar, barIdx) => {
      for (const slot of bar.slots) {
        linear.push({
          barIndex: barIdx,
          barNumber: bar.barNumber,
          beatInBar: slot.startBeatInBar,
          chord: slot.chord,
          beats: slot.beats,
        });
      }
    });

    if (linear.length === 0) {
      linear.push({
        barIndex: 0,
        barNumber: 1,
        beatInBar: 0,
        chord: "C",
        beats: this.beatsPerBar,
      });
    }

    let centerMidi = 58;
    this.flattenedSlots = linear.map((item, idx) => {
      const next = linear[(idx + 1) % linear.length];
      const voicing = generateCompingVoicing(item.chord, centerMidi);
      if (voicing.midiNotes.length > 0) {
        centerMidi =
          voicing.midiNotes.reduce((a, b) => a + b, 0) /
          voicing.midiNotes.length;
      }
      return {
        slotIndex: idx,
        barIndex: item.barIndex,
        barNumber: item.barNumber,
        beatInBar: item.beatInBar,
        chord: item.chord,
        beats: item.beats,
        nextChord: next.chord,
        midiNotes: voicing.midiNotes,
        frequenciesHz: voicing.frequenciesHz,
      };
    });
    this.prevCompCenterMidi = centerMidi;

    if (this.cursorSlot >= this.flattenedSlots.length) {
      this.cursorSlot = 0;
      this.cursorBeatInSlot = 0;
    }
  }

  setMixer(next: Partial<JamMixerState>): void {
    this.mixer = { ...this.mixer, ...next };
    this.applyMixerGains();
  }

  private applyMixerGains(): void {
    if (!this.ctx || !this.drumsBus || !this.bassBus || !this.keysBus) return;
    const now = this.ctx.currentTime;
    this.drumsBus.gain.setTargetAtTime(
      this.mixer.drumsMuted ? 0 : this.mixer.drumsVolume,
      now,
      0.015
    );
    this.bassBus.gain.setTargetAtTime(
      this.mixer.bassMuted ? 0 : this.mixer.bassVolume,
      now,
      0.015
    );
    this.keysBus.gain.setTargetAtTime(
      this.mixer.keysMuted ? 0 : this.mixer.keysVolume,
      now,
      0.015
    );
  }

  private ensureAudioGraph(ctx: AudioContext): void {
    if (this.ctx === ctx && this.masterBus) return;
    this.ctx = ctx;

    this.masterBus = ctx.createGain();
    this.masterBus.gain.value = 0.9;
    this.masterBus.connect(ctx.destination);

    this.drumsBus = ctx.createGain();
    this.bassBus = ctx.createGain();
    this.keysBus = ctx.createGain();

    this.drumsBus.connect(this.masterBus);
    this.bassBus.connect(this.masterBus);
    this.keysBus.connect(this.masterBus);

    this.applyMixerGains();

    if (!this.remoteLoadStarted && shouldLoadRemoteSoundfonts()) {
      this.remoteLoadStarted = true;
      void import("smplr")
        .then(({ CacheStorage, DrumMachine, ElectricPiano, Smolken }) => {
          if (
            !this.ctx ||
            this.ctx !== ctx ||
            !this.drumsBus ||
            !this.bassBus ||
            !this.keysBus
          ) {
            return;
          }
          try {
            const storage = CacheStorage("firstfret-jam-samples");
            this.remoteSmolken = new Smolken(ctx, {
              destination: this.bassBus,
              storage,
            });
            void this.remoteSmolken.load
              .then(() => {
                if (this.ctx === ctx) this.remoteSmolkenReady = true;
              })
              .catch(() => {
                this.remoteSmolkenReady = false;
              });

            this.remoteEp = new ElectricPiano(ctx, {
              destination: this.keysBus,
              instrument: "CP80",
              storage,
            });
            void this.remoteEp.load
              .then(() => {
                if (this.ctx === ctx) this.remoteEpReady = true;
              })
              .catch(() => {
                this.remoteEpReady = false;
              });

            this.remoteDrums = new DrumMachine(ctx, {
              destination: this.drumsBus,
              url: getPublicMediaUrl("audio-samples", "drum-machine-tr808.json"),
              storage,
            });
            void this.remoteDrums.load
              .then(() => {
                if (this.ctx === ctx) this.remoteDrumsReady = true;
              })
              .catch(() => {
                this.remoteDrumsReady = false;
              });
          } catch {
            this.remoteSmolken = null;
            this.remoteEp = null;
            this.remoteDrums = null;
          }
        })
        .catch(() => {
          this.remoteSmolken = null;
          this.remoteEp = null;
          this.remoteDrums = null;
        });
    }
  }

  private startSeq = 0;

  async start(onStateUpdate: (state: JamPlaybackState) => void): Promise<void> {
    this.stop();
    const seq = ++this.startSeq;
    this.onStateUpdate = onStateUpdate;

    const ctx = await getAudioContext();
    if (seq !== this.startSeq) return;
    this.ensureAudioGraph(ctx);

    this.running = true;
    this.cursorSlot = 0;
    this.cursorBeatInSlot = 0;
    this.scheduledVisuals = [];
    this.lastEmittedKey = "";
    this.nextBeatTimeSec = ctx.currentTime + 0.06;

    const firstSlot = this.flattenedSlots[0];
    if (firstSlot) {
      onStateUpdate({
        isPlaying: true,
        barIndex: firstSlot.barIndex,
        barNumber: firstSlot.barNumber,
        beatInBar: 0,
        slotIndex: 0,
        activeChord: firstSlot.chord,
      });
    }

    this.timerId = window.setInterval(() => this.schedulerTick(), LOOKAHEAD_MS);
    this.schedulerTick();

    const visualLoop = () => {
      if (!this.running || !this.ctx) return;
      this.drainVisualClock();
      this.rafId = window.requestAnimationFrame(visualLoop);
    };
    this.rafId = window.requestAnimationFrame(visualLoop);
  }

  stop(): void {
    this.startSeq += 1;
    this.running = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.scheduledVisuals = [];
    const slot = this.flattenedSlots[this.cursorSlot] ?? this.flattenedSlots[0];
    if (this.onStateUpdate && slot) {
      this.onStateUpdate({
        isPlaying: false,
        barIndex: slot.barIndex,
        barNumber: slot.barNumber,
        beatInBar: 0,
        slotIndex: slot.slotIndex,
        activeChord: slot.chord,
      });
    }
  }

  destroy(): void {
    this.stop();
    this.onStateUpdate = undefined;
  }

  private drainVisualClock(): void {
    if (!this.ctx || !this.onStateUpdate || this.scheduledVisuals.length === 0) {
      return;
    }
    const effectiveNow = this.ctx.currentTime - this.visualOffsetMs / 1000;
    let latest: ScheduledVisualEvent | null = null;

    while (
      this.scheduledVisuals.length > 0 &&
      this.scheduledVisuals[0].audioTimeSec <= effectiveNow + 0.004
    ) {
      latest = this.scheduledVisuals.shift()!;
    }

    if (latest) {
      const key = `${latest.slotIndex}-${latest.barIndex}-${latest.beatInBar}`;
      if (key !== this.lastEmittedKey) {
        this.lastEmittedKey = key;
        this.onStateUpdate({
          isPlaying: true,
          barIndex: latest.barIndex,
          barNumber: latest.barNumber,
          beatInBar: latest.beatInBar,
          slotIndex: latest.slotIndex,
          activeChord: latest.chord,
        });
      }
    }
  }

  private schedulerTick(): void {
    if (!this.running || !this.ctx || this.flattenedSlots.length === 0) return;

    while (this.nextBeatTimeSec < this.ctx.currentTime + SCHEDULE_AHEAD_SEC) {
      const slot = this.flattenedSlots[this.cursorSlot];
      const beatDurationSec = 60 / this.bpm;
      const beatInSlot = this.cursorBeatInSlot;
      const absoluteBeatInBar = slot.beatInBar + beatInSlot;

      this.scheduledVisuals.push({
        audioTimeSec: this.nextBeatTimeSec,
        slotIndex: slot.slotIndex,
        barIndex: slot.barIndex,
        barNumber: slot.barNumber,
        beatInBar: Math.floor(absoluteBeatInBar),
        chord: slot.chord,
      });

      this.scheduleSlotBeatAudio(
        slot,
        beatInSlot,
        absoluteBeatInBar,
        this.nextBeatTimeSec,
        beatDurationSec
      );

      this.nextBeatTimeSec += beatDurationSec;
      this.cursorBeatInSlot += 1;
      if (this.cursorBeatInSlot >= Math.max(1, Math.round(slot.beats))) {
        this.cursorBeatInSlot = 0;
        this.cursorSlot = (this.cursorSlot + 1) % this.flattenedSlots.length;
      }
    }
  }

  private scheduleSlotBeatAudio(
    slot: FlattenedSlot,
    beatInSlot: number,
    beatInBar: number,
    timeSec: number,
    beatDurationSec: number
  ): void {
    if (!this.ctx) return;

    // 1. Drums
    this.scheduleDrumBeat(beatInBar, timeSec, beatDurationSec);

    // 2. Bass (scheduled cleanly at start of slot or per beat in walking styles)
    if (beatInSlot === 0) {
      const bassNotes = generateWalkingBasslineForChord({
        chordSymbol: slot.chord,
        nextChordSymbol: slot.nextChord,
        beats: slot.beats,
        style: this.style,
      });
      for (const note of bassNotes) {
        const noteStart = timeSec + note.beatInBar * beatDurationSec;
        const noteDur = Math.max(0.18, note.durationBeats * beatDurationSec * 0.9);
        this.triggerBassNote(note.midi, note.frequencyHz, noteStart, noteDur);
      }
    }

    // 3. Keys / Comping Voicings
    if (this.style === "JAZZ") {
      if (beatInSlot === 0) {
        this.triggerCompVoicing(
          slot.midiNotes,
          slot.frequenciesHz,
          timeSec,
          beatDurationSec * 0.85,
          0.35
        );
      } else if (beatInSlot === 1 && slot.beats >= 3) {
        // Charleston skip on & of 2
        const syncTime = timeSec + beatDurationSec * 0.66;
        this.triggerCompVoicing(
          slot.midiNotes,
          slot.frequenciesHz,
          syncTime,
          beatDurationSec * 1.1,
          0.26
        );
      }
    } else if (this.style === "ISLAND") {
      if (beatInSlot === 0) {
        this.triggerCompVoicing(
          slot.midiNotes,
          slot.frequenciesHz,
          timeSec,
          beatDurationSec * 1.25,
          0.32
        );
      } else if (beatInSlot === 1 || beatInSlot === 3) {
        this.triggerCompVoicing(
          slot.midiNotes,
          slot.frequenciesHz,
          timeSec + beatDurationSec * 0.5,
          beatDurationSec * 0.4,
          0.22
        );
      }
    } else {
      // POP / BLUES / FOLK: chord hit on beat 0 + subtle sustain/stab
      if (beatInSlot === 0) {
        this.triggerCompVoicing(
          slot.midiNotes,
          slot.frequenciesHz,
          timeSec,
          Math.max(0.4, Math.min(beatDurationSec * 2.2, 1.8)),
          0.32
        );
      } else if (this.style === "BLUES" && beatInSlot === 2 && slot.beats >= 3) {
        this.triggerCompVoicing(
          slot.midiNotes,
          slot.frequenciesHz,
          timeSec + beatDurationSec * 0.66,
          beatDurationSec * 0.35,
          0.22
        );
      }
    }

    void this.prevCompCenterMidi;
  }

  private scheduleDrumBeat(
    beatInBar: number,
    timeSec: number,
    beatDurationSec: number
  ): void {
    const isSwing = this.style === "JAZZ" || this.style === "BLUES";
    const subRatio = isSwing ? 0.66 : 0.5;

    // Kick on 0 & 2 (or 0 in 3/4)
    if (beatInBar === 0 || (this.beatsPerBar >= 4 && beatInBar === 2)) {
      this.triggerDrumHit("kick", timeSec, 0.7);
    }

    // Snare / Rim on 1 & 3 (or 1 & 2 soft in 3/4)
    if (beatInBar === 1 || (this.beatsPerBar >= 4 && beatInBar === 3)) {
      if (this.style === "JAZZ") {
        this.triggerDrumHit("hihat-pedal", timeSec, 0.38);
      } else {
        this.triggerDrumHit("snare", timeSec, this.style === "FOLK" ? 0.35 : 0.55);
      }
    }

    // Ride / Hi-Hat pulses
    this.triggerDrumHit("hihat", timeSec, 0.28);
    if (isSwing) {
      if (beatInBar % 2 === 1 || this.style === "BLUES") {
        this.triggerDrumHit("hihat", timeSec + beatDurationSec * subRatio, 0.22);
      }
    } else {
      this.triggerDrumHit("hihat", timeSec + beatDurationSec * subRatio, 0.16);
    }
  }

  private triggerDrumHit(
    kind: "kick" | "snare" | "hihat" | "hihat-pedal",
    timeSec: number,
    gainLevel: number
  ): void {
    if (!this.ctx || !this.drumsBus || this.mixer.drumsMuted) return;

    if (this.remoteDrums && this.remoteDrumsReady) {
      const sampleName =
        kind === "kick"
          ? "kick"
          : kind === "snare"
            ? "snare"
            : "hihat-close";
      try {
        this.remoteDrums.start({
          note: sampleName,
          time: timeSec,
          velocity: Math.round(gainLevel * 110),
        });
        return;
      } catch {
        // Fallback to synthesized drum below
      }
    }

    const ctx = this.ctx;
    if (kind === "kick") {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(125, timeSec);
      osc.frequency.exponentialRampToValueAtTime(42, timeSec + 0.11);
      g.gain.setValueAtTime(gainLevel * 0.75, timeSec);
      g.gain.exponentialRampToValueAtTime(0.001, timeSec + 0.18);
      osc.connect(g);
      g.connect(this.drumsBus);
      osc.start(timeSec);
      osc.stop(timeSec + 0.2);
      return;
    }

    if (kind === "snare") {
      const bufSize = Math.floor(ctx.sampleRate * 0.12);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.35));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1800;
      const g = ctx.createGain();
      g.gain.setValueAtTime(gainLevel * 0.45, timeSec);
      g.gain.exponentialRampToValueAtTime(0.001, timeSec + 0.12);
      noise.connect(filter);
      filter.connect(g);
      g.connect(this.drumsBus);
      noise.start(timeSec);
      return;
    }

    // hihat / hihat-pedal
    const dur = kind === "hihat-pedal" ? 0.065 : 0.045;
    const bufSize = Math.max(64, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.28));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = kind === "hihat-pedal" ? 4500 : 6500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainLevel * 0.3, timeSec);
    g.gain.exponentialRampToValueAtTime(0.001, timeSec + dur);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.drumsBus);
    noise.start(timeSec);
  }

  private triggerBassNote(
    midi: number,
    frequencyHz: number,
    timeSec: number,
    durationSec: number
  ): void {
    if (!this.ctx || !this.bassBus || this.mixer.bassMuted) return;

    if (this.remoteSmolken && this.remoteSmolkenReady) {
      try {
        this.remoteSmolken.start({
          note: midi,
          time: timeSec,
          duration: durationSec,
          velocity: 92,
        });
        return;
      } catch {
        // Fallback below
      }
    }

    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const subOsc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(frequencyHz, timeSec);
    subOsc.type = "sine";
    subOsc.frequency.setValueAtTime(frequencyHz, timeSec);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(520, timeSec);
    filter.frequency.exponentialRampToValueAtTime(180, timeSec + durationSec);

    g.gain.setValueAtTime(0.001, timeSec);
    g.gain.linearRampToValueAtTime(0.45, timeSec + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, timeSec + durationSec);

    osc.connect(filter);
    subOsc.connect(filter);
    filter.connect(g);
    g.connect(this.bassBus);

    osc.start(timeSec);
    subOsc.start(timeSec);
    osc.stop(timeSec + durationSec + 0.02);
    subOsc.stop(timeSec + durationSec + 0.02);
  }

  private triggerCompVoicing(
    midiNotes: number[],
    frequenciesHz: number[],
    timeSec: number,
    durationSec: number,
    gainPerVoice: number
  ): void {
    if (!this.ctx || !this.keysBus || this.mixer.keysMuted) return;

    if (this.remoteEp && this.remoteEpReady) {
      try {
        for (const midi of midiNotes) {
          this.remoteEp.start({
            note: midi,
            time: timeSec,
            duration: durationSec,
            velocity: 78,
          });
        }
        return;
      } catch {
        // Fallback below
      }
    }

    const ctx = this.ctx;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1600, timeSec);

    const g = ctx.createGain();
    const perNoteGain = gainPerVoice / Math.max(1, Math.sqrt(frequenciesHz.length));
    g.gain.setValueAtTime(0.001, timeSec);
    g.gain.linearRampToValueAtTime(perNoteGain, timeSec + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, timeSec + durationSec);

    filter.connect(g);
    g.connect(this.keysBus);

    for (const freq of frequenciesHz) {
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, timeSec);
      osc.connect(filter);
      osc.start(timeSec);
      osc.stop(timeSec + durationSec + 0.02);
    }
  }
}
