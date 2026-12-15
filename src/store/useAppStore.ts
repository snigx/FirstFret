"use client";

import { create } from "zustand";

export type InstrumentType = "GUITAR" | "UKULELE";
export type Handedness = "RIGHT" | "LEFT";
export type DifficultyLevel = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
export type ThemeMode = "dark" | "light";

interface AppState {
  hydrated: boolean;
  activeInstrument: InstrumentType;
  handedness: Handedness;
  theme: ThemeMode;
  noMicMode: boolean;
  audioLatencyOffsetMs: number;
  zenMode: boolean;
  setActiveInstrument: (instrument: InstrumentType) => void;
  setHandedness: (handedness: Handedness) => void;
  setTheme: (theme: ThemeMode) => void;
  setNoMicMode: (noMicMode: boolean) => void;
  setAudioLatencyOffsetMs: (offsetMs: number) => void;
  setZenMode: (zenMode: boolean) => void;
  hydrate: (
    partial: Partial<
      Pick<
        AppState,
        | "activeInstrument"
        | "handedness"
        | "theme"
        | "noMicMode"
        | "audioLatencyOffsetMs"
        | "zenMode"
      >
    >
  ) => void;
}

export const useAppStore = create<AppState>((set) => ({
  hydrated: false,
  activeInstrument: "GUITAR",
  handedness: "RIGHT",
  theme: "dark",
  noMicMode: false,
  audioLatencyOffsetMs: 0,
  zenMode: false,
  setActiveInstrument: (activeInstrument) => set({ activeInstrument }),
  setHandedness: (handedness) => set({ handedness }),
  setTheme: (theme) => set({ theme }),
  setNoMicMode: (noMicMode) => set({ noMicMode }),
  setAudioLatencyOffsetMs: (audioLatencyOffsetMs) => set({ audioLatencyOffsetMs }),
  setZenMode: (zenMode) => set({ zenMode }),
  hydrate: (partial) =>
    set((state) => {
      const next = { ...state };
      for (const [key, value] of Object.entries(partial)) {
        if (value !== undefined) {
          (next as Record<string, unknown>)[key] = value;
        }
      }
      next.hydrated = true;
      return next;
    }),
}));
