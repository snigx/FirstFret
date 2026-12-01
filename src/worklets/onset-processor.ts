import {
  ONSET_FFT_SIZE,
  ONSET_HOP_SIZE,
  OnsetDetector,
} from "../core/dsp/onset";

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

class FirstFretOnsetProcessor extends AudioWorkletProcessor {
  private readonly ringBuffer = new Float32Array(ONSET_FFT_SIZE);
  private readonly analysisBuffer = new Float32Array(ONSET_FFT_SIZE);
  private readonly detector: OnsetDetector;
  private writeIndex = 0;
  private totalSamples = 0;
  private samplesSinceHop = 0;

  constructor() {
    super();
    this.detector = new OnsetDetector({
      fftSize: ONSET_FFT_SIZE,
      hopSize: ONSET_HOP_SIZE,
      sampleRate: typeof sampleRate === "number" ? sampleRate : 48000,
    });
  }

  process(inputs: Float32Array[][]): boolean {
    const channel = inputs[0]?.[0];
    if (!channel || channel.length === 0) return true;

    for (let i = 0; i < channel.length; i++) {
      this.ringBuffer[this.writeIndex] = channel[i];
      this.writeIndex = (this.writeIndex + 1) % ONSET_FFT_SIZE;
      if (this.totalSamples < ONSET_FFT_SIZE) {
        this.totalSamples++;
      }
      this.samplesSinceHop++;
    }

    if (
      this.totalSamples >= ONSET_FFT_SIZE &&
      this.samplesSinceHop >= ONSET_HOP_SIZE
    ) {
      this.samplesSinceHop = 0;

      const tail = ONSET_FFT_SIZE - this.writeIndex;
      if (tail > 0) {
        this.analysisBuffer.set(this.ringBuffer.subarray(this.writeIndex), 0);
      }
      if (this.writeIndex > 0) {
        this.analysisBuffer.set(
          this.ringBuffer.subarray(0, this.writeIndex),
          tail
        );
      }

      const timestampMs = currentTime * 1000;
      const onset = this.detector.processFrame(this.analysisBuffer, timestampMs);
      if (onset) {
        this.port.postMessage({
          type: "onset",
          timestampMs: onset.timestampMs,
          rms: onset.rms,
          flux: onset.flux,
          hfc: onset.hfc,
          odf: onset.odf,
        });
      }
    }

    return true;
  }
}

registerProcessor("firstfret-onset-processor", FirstFretOnsetProcessor);
