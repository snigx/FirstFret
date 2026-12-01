import * as tf from "@tensorflow/tfjs";
import {
  BasicPitch,
  addPitchBendsToNoteEvents,
  noteFramesToTime,
  outputToNotesPoly,
} from "@spotify/basic-pitch";

export interface BasicPitchDetectedNote {
  startTimeSeconds: number;
  durationSeconds: number;
  pitchMidi: number;
  noteName: string;
  amplitude: number;
  bendMaxSemitones: number;
}

interface WorkerRequestMessage {
  type: "analyze";
  mono22050: Float32Array;
  modelUrl?: string;
}

const NOTE_NAMES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
];

function midiToNoteName(midi: number): string {
  const rounded = Math.round(midi);
  const pc = ((rounded % 12) + 12) % 12;
  const oct = Math.floor(rounded / 12) - 1;
  return `${NOTE_NAMES[pc]}${oct}`;
}

let cachedModelUrl: string | null = null;
let cachedBasicPitch: BasicPitch | null = null;

async function ensureBackend(): Promise<void> {
  // Explicitly select TFJS CPU backend in Web Workers: executes 1-clip BasicPitch
  // inference in ~1.5s across all browsers without headless OffscreenCanvas WebGL stalls.
  if (tf.getBackend() !== "cpu") {
    await tf.setBackend("cpu");
  }
  await tf.ready();
}

self.onmessage = async (event: MessageEvent<WorkerRequestMessage>) => {
  const payload = event.data;
  if (!payload || payload.type !== "analyze") return;

  try {
    self.postMessage({ type: "progress", percent: 0.05 });
    await ensureBackend();

    const modelUrl = payload.modelUrl ?? "/models/basic-pitch/model.json";
    if (!cachedBasicPitch || cachedModelUrl !== modelUrl) {
      cachedModelUrl = modelUrl;
      cachedBasicPitch = new BasicPitch(modelUrl);
    }

    await cachedBasicPitch.model;
    self.postMessage({ type: "progress", percent: 0.15 });

    const frames: number[][] = [];
    const onsets: number[][] = [];
    const contours: number[][] = [];

    await cachedBasicPitch.evaluateModel(
      payload.mono22050,
      (f, o, c) => {
        for (const row of f) frames.push(row);
        for (const row of o) onsets.push(row);
        for (const row of c) contours.push(row);
      },
      (percent) => {
        self.postMessage({
          type: "progress",
          percent: 0.15 + percent * 0.8,
        });
      }
    );

    const rawEvents = outputToNotesPoly(
      frames,
      onsets,
      0.28,
      0.28,
      5,
      true,
      1100,
      75
    );
    const withBends = addPitchBendsToNoteEvents(contours, rawEvents);
    const timed = noteFramesToTime(withBends);

    const notes: BasicPitchDetectedNote[] = timed
      .filter((n) => n.pitchMidi >= 36 && n.pitchMidi <= 88)
      .slice(0, 180)
      .map((n) => {
        const bends = n.pitchBends ?? [];
        const maxBendBins = bends.reduce(
          (max, b) => (Math.abs(b) > Math.abs(max) ? b : max),
          0
        );
        return {
          startTimeSeconds: Number(n.startTimeSeconds.toFixed(3)),
          durationSeconds: Number(n.durationSeconds.toFixed(3)),
          pitchMidi: Math.round(n.pitchMidi),
          noteName: midiToNoteName(n.pitchMidi),
          amplitude: Number(n.amplitude.toFixed(3)),
          bendMaxSemitones: Number((maxBendBins / 3).toFixed(2)),
        };
      });

    self.postMessage({ type: "progress", percent: 1 });
    self.postMessage({ type: "result", notes });
  } catch (error) {
    self.postMessage({
      type: "error",
      message:
        error instanceof Error
          ? error.message
          : "BasicPitch worker transcription failed.",
    });
  }
};
