import {
  CHROMA_FFT_SIZE,
  computeChromagram,
} from "../core/dsp/chromagram-fft";
import { computeRms } from "../core/dsp/pitch";

declare const sampleRate: number;
declare const currentTime: number;

declare abstract class AudioWorkletProcessor {
  readonly port: MessagePort;
  constructor(options?: AudioWorkletNodeOptions);
  abstract process(
    inputs: Float32Array[][],
    outputs: Float32Array[][],
    parameters: Record<string, Float32Array>
  ): boolean;
}

declare function registerProcessor(
  name: string,
  processorCtor: new () => AudioWorkletProcessor
): void;

const CHROMA_HOP_SIZE = 1024; // ~21–23 ms per chroma frame

class FirstFretChromaProcessor extends AudioWorkletProcessor {
  private readonly ringBuffer = new Float32Array(CHROMA_FFT_SIZE);
  private readonly analysisBuffer = new Float32Array(CHROMA_FFT_SIZE);
  private writeIndex = 0;
  private totalSamples = 0;
  private samplesSinceHop = 0;

  process(inputs: Float32Array[][]): boolean {
    const channel = inputs[0]?.[0];
    if (!channel || channel.length === 0) return true;

    for (let i = 0; i < channel.length; i++) {
      this.ringBuffer[this.writeIndex] = channel[i];
      this.writeIndex = (this.writeIndex + 1) % CHROMA_FFT_SIZE;
      if (this.totalSamples < CHROMA_FFT_SIZE) {
        this.totalSamples++;
      }
      this.samplesSinceHop++;
    }

    if (
      this.totalSamples >= CHROMA_FFT_SIZE &&
      this.samplesSinceHop >= CHROMA_HOP_SIZE
    ) {
      this.samplesSinceHop = 0;

      const tail = CHROMA_FFT_SIZE - this.writeIndex;
      if (tail > 0) {
        this.analysisBuffer.set(this.ringBuffer.subarray(this.writeIndex), 0);
      }
      if (this.writeIndex > 0) {
        this.analysisBuffer.set(
          this.ringBuffer.subarray(0, this.writeIndex),
          tail
        );
      }

      const rms = computeRms(this.analysisBuffer);
      const chromagram =
        rms >= 0.008
          ? computeChromagram(
              this.analysisBuffer,
              typeof sampleRate === "number" ? sampleRate : 44100
            )
          : new Array<number>(12).fill(0);

      this.port.postMessage({
        type: "chroma",
        rms,
        chromagram,
        timestampMs: currentTime * 1000,
      });
    }

    return true;
  }
}

registerProcessor("firstfret-chroma-processor", FirstFretChromaProcessor);
