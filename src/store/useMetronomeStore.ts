"use client";

import { create } from "zustand";
import {
  clampBpm,
  computeTapTempoBpm,
  getTimeSignatureSpec,
  type GrooveId,
  type Subdivision,
  type TimeSignature,
} from "@/core/metronome";
import { getMetronomeEngine } from "@/audio/metronome-engine";
import { registerAudioStopper, stopOtherAudio } from "@/audio/audio-coordinator";
import { useAppStore } from "@/store/useAppStore";

interface MetronomeState {
  isPlaying: boolean;
  bpm: number;
  timeSignature: TimeSignature;
  subdivision: Subdivision;
  groove: GrooveId;
  currentBeat: number;
  beatsPerBar: number;
  isDrawerOpen: boolean;
  tapTimestamps: number[];
  setBpm: (bpm: number) => void;
  stepBpm: (delta: number) => void;
  setTimeSignature: (sig: TimeSignature) => void;
  setSubdivision: (sub: Subdivision) => void;
  setGroove: (groove: GrooveId) => void;
  setDrawerOpen: (open: boolean) => void;
  toggleDrawer: () => void;
  tapTempo: () => void;
  start: () => Promise<void>;
  stop: () => void;
  togglePlay: () => Promise<void>;
}

export const useMetronomeStore = create<MetronomeState>((set, get) => ({
  isPlaying: false,
  bpm: 90,
  timeSignature: "4/4",
  subdivision: "quarter",
  groove: "click",
  currentBeat: -1,
  beatsPerBar: 4,
  isDrawerOpen: false,
  tapTimestamps: [],

  setBpm: (nextBpm) => {
    const bpm = clampBpm(nextBpm);
    set({ bpm });
    getMetronomeEngine().setConfig({ bpm });
  },

  stepBpm: (delta) => {
    get().setBpm(get().bpm + delta);
  },

  setTimeSignature: (timeSignature) => {
    const { beatsPerBar } = getTimeSignatureSpec(timeSignature);
    set({ timeSignature, beatsPerBar, currentBeat: -1 });
    getMetronomeEngine().setConfig({ timeSignature });
  },

  setSubdivision: (subdivision) => {
    set({ subdivision });
    getMetronomeEngine().setConfig({ subdivision });
  },

  setGroove: (groove) => {
    set({ groove });
    getMetronomeEngine().setConfig({ groove });
  },

  setDrawerOpen: (isDrawerOpen) => set({ isDrawerOpen }),
  toggleDrawer: () => set((s) => ({ isDrawerOpen: !s.isDrawerOpen })),

  tapTempo: () => {
    const now = performance.now();
    const prev = get().tapTimestamps;
    const last = prev[prev.length - 1];
    const nextTaps =
      last && now - last > 2000 ? [now] : [...prev.slice(-3), now];
    const computed = computeTapTempoBpm(nextTaps);
    set({ tapTimestamps: nextTaps });
    if (computed !== null) {
      get().setBpm(computed);
    }
  },

  start: async () => {
    const state = get();
    stopOtherAudio("global-metronome");
    registerAudioStopper("global-metronome", () => {
      get().stop();
    });
    const engine = getMetronomeEngine();
    engine.setVisualCallback((ev) => {
      if (ev.subIndex === 0) {
        set({ currentBeat: ev.beatIndex, beatsPerBar: ev.beatsPerBar });
      }
    });
    await engine.start({
      bpm: state.bpm,
      timeSignature: state.timeSignature,
      subdivision: state.subdivision,
      groove: state.groove,
      visualOffsetMs: useAppStore.getState().audioLatencyOffsetMs,
    });
    set({ isPlaying: true });
  },

  stop: () => {
    getMetronomeEngine().stop();
    set({ isPlaying: false, currentBeat: -1 });
  },

  togglePlay: async () => {
    if (get().isPlaying) {
      get().stop();
    } else {
      await get().start();
    }
  },
}));
