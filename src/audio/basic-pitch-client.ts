import type { FretboardOverlayNote } from "@/components/FullNeckFretboard";
import type { FretboardMatrix } from "@/core/scales/fretboard";

export interface SoloMidiNote {
  startTimeSeconds: number;
  durationSeconds: number;
  pitchMidi: number;
  noteName: string;
  amplitude: number;
  bendMaxSemitones: number;
}

const TARGET_SAMPLE_RATE = 22050;

/**
 * Decodes an audio Blob/File in browser memory and resamples to 22,050 Hz mono Float32Array
 * using OfflineAudioContext directly (independent of hardware AudioContext resume state).
 */
async function decodeAndResampleToMono22050(
  blob: Blob
): Promise<Float32Array> {
  const arrayBuf = await blob.arrayBuffer();
  const decoderCtx = new OfflineAudioContext(1, TARGET_SAMPLE_RATE, TARGET_SAMPLE_RATE);
  const decoded = await decoderCtx.decodeAudioData(arrayBuf.slice(0));

  const targetLength = Math.max(
    TARGET_SAMPLE_RATE,
    Math.ceil(decoded.duration * TARGET_SAMPLE_RATE)
  );
  const offline = new OfflineAudioContext(1, targetLength, TARGET_SAMPLE_RATE);

  const monoBuffer = offline.createBuffer(
    1,
    decoded.length,
    decoded.sampleRate
  );
  const monoData = monoBuffer.getChannelData(0);
  const numChannels = decoded.numberOfChannels;
  for (let ch = 0; ch < numChannels; ch++) {
    const src = decoded.getChannelData(ch);
    for (let i = 0; i < decoded.length; i++) {
      monoData[i] += src[i] / numChannels;
    }
  }

  const source = offline.createBufferSource();
  source.buffer = monoBuffer;
  source.connect(offline.destination);
  source.start(0);

  const rendered = await offline.startRendering();
  return new Float32Array(rendered.getChannelData(0));
}

/**
 * Lazily spawns the BasicPitch Web Worker (~2.2 MB model + TFJS isolated off main bundle)
 * to transcribe recorded Practice Journal audio into MIDI notes and pitch bends.
 */
export async function analyzeSoloRecordingInWorker(
  blob: Blob,
  onProgress?: (percent: number) => void
): Promise<SoloMidiNote[]> {
  const mono22050 = await decodeAndResampleToMono22050(blob);

  return new Promise<SoloMidiNote[]>((resolve, reject) => {
    const worker = new Worker(
      new URL("../workers/basic-pitch-worker.ts", import.meta.url)
    );

    const cleanup = () => {
      worker.terminate();
    };

    worker.onmessage = (
      event: MessageEvent<
        | { type: "progress"; percent: number }
        | { type: "result"; notes: SoloMidiNote[] }
        | { type: "error"; message: string }
      >
    ) => {
      const msg = event.data;
      if (msg.type === "progress") {
        onProgress?.(Math.round(msg.percent * 100));
        return;
      }
      if (msg.type === "result") {
        cleanup();
        resolve(msg.notes);
        return;
      }
      if (msg.type === "error") {
        cleanup();
        reject(new Error(msg.message));
      }
    };

    worker.onerror = (err) => {
      cleanup();
      reject(new Error(err.message || "Solo analysis Web Worker failed."));
    };

    const modelUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/models/basic-pitch/model.json`
        : "/models/basic-pitch/model.json";

    worker.postMessage(
      {
        type: "analyze",
        mono22050,
        modelUrl,
      },
      [mono22050.buffer]
    );
  });
}

function noteNameToMidi(fullNote: string): number | null {
  const match = /^([A-G])([#b]?)(-?\d+)$/.exec(fullNote.trim());
  if (!match) return null;
  const [, letter, accidental, octStr] = match;
  const baseMap: Record<string, number> = {
    C: 0,
    D: 2,
    E: 4,
    F: 5,
    G: 7,
    A: 9,
    B: 11,
  };
  let pc = baseMap[letter];
  if (accidental === "#") pc += 1;
  if (accidental === "b") pc -= 1;
  const oct = Number.parseInt(octStr, 10);
  return (oct + 1) * 12 + pc;
}

/**
 * Maps transcribed MIDI pitches onto playable positions on the active FretboardMatrix.
 */
export function mapSoloNotesToFretboardOverlays(
  notes: SoloMidiNote[],
  matrix: FretboardMatrix
): FretboardOverlayNote[] {
  const uniqueMidis = new Map<number, SoloMidiNote>();
  for (const n of notes) {
    if (!uniqueMidis.has(n.pitchMidi)) {
      uniqueMidis.set(n.pitchMidi, n);
    }
  }

  const overlays: FretboardOverlayNote[] = [];
  for (const [targetMidi, noteInfo] of uniqueMidis.entries()) {
    let bestCell: { stringNumber: number; fret: number } | null = null;
    for (const sRow of matrix.strings) {
      for (const cell of sRow.cells) {
        if (cell.isCapoBlocked) continue;
        const cellMidi = noteNameToMidi(cell.fullNote);
        if (cellMidi === targetMidi) {
          // Prefer comfortable mid-neck position (frets 0..12)
          if (
            !bestCell ||
            Math.abs(cell.fret - 5) < Math.abs(bestCell.fret - 5)
          ) {
            bestCell = { stringNumber: cell.stringNumber, fret: cell.fret };
          }
        }
      }
    }
    if (bestCell) {
      overlays.push({
        stringNumber: bestCell.stringNumber,
        fret: bestCell.fret,
        label: noteInfo.noteName.replace(/\d+$/, ""),
        color:
          Math.abs(noteInfo.bendMaxSemitones) >= 0.4 ? "#f97316" : "#06b6d4",
      });
    }
  }

  return overlays;
}
