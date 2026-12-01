import { PitchDetector } from "pitchy";
import {
  TUNER_HOP_SIZE,
  TUNER_RMS_THRESHOLD,
  TUNER_WINDOW_SIZE,
} from "../core/dsp/constants";
import { computeRms, passesClarityGate } from "../core/dsp/pitch";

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

class FirstFretPitchProcessor extends AudioWorkletProcessor {
  private readonly ringBuffer = new Float32Array(TUNER_WINDOW_SIZE);
  private readonly analysisBuffer = new Float32Array(TUNER_WINDOW_SIZE);
  private readonly detector: PitchDetector<Float32Array>;
  private writeIndex = 0;
  private totalSamples = 0;
  private samplesSinceHop = 0;

  constructor() {
    super();
    this.detector = PitchDetector.forFloat32Array(TUNER_WINDOW_SIZE);
    this.detector.clarityThreshold = 0.9;
    this.detector.minVolumeAbsolute = TUNER_RMS_THRESHOLD;
  }

  process(inputs: Float32Array[][]): boolean {
    const channel = inputs[0]?.[0];
    if (!channel || channel.length === 0) {
      return true;
    }

    for (let i = 0; i < channel.length; i++) {
      this.ringBuffer[this.writeIndex] = channel[i];
      this.writeIndex = (this.writeIndex + 1) % TUNER_WINDOW_SIZE;
      if (this.totalSamples < TUNER_WINDOW_SIZE) {
        this.totalSamples++;
      }
      this.samplesSinceHop++;
    }

    if (
      this.totalSamples >= TUNER_WINDOW_SIZE &&
      this.samplesSinceHop >= TUNER_HOP_SIZE
    ) {
      this.samplesSinceHop = 0;

      // Linearize circular ring buffer oldest -> newest
      const tailLength = TUNER_WINDOW_SIZE - this.writeIndex;
      if (tailLength > 0) {
        this.analysisBuffer.set(
          this.ringBuffer.subarray(this.writeIndex),
          0
        );
      }
      if (this.writeIndex > 0) {
        this.analysisBuffer.set(
          this.ringBuffer.subarray(0, this.writeIndex),
          tailLength
        );
      }

      const rms = computeRms(this.analysisBuffer);
      const timestampMs = currentTime * 1000;

      if (rms < TUNER_RMS_THRESHOLD) {
        this.port.postMessage({ type: "silence", rms, timestampMs });
        return true;
      }

      const [frequencyHz, clarity] = this.detector.findPitch(
        this.analysisBuffer,
        sampleRate
      );

      if (passesClarityGate(frequencyHz, clarity)) {
        this.port.postMessage({
          type: "pitch",
          frequencyHz,
          clarity,
          rms,
          timestampMs,
        });
      } else {
        this.port.postMessage({ type: "silence", rms, timestampMs });
      }
    }

    return true;
  }
}

registerProcessor("firstfret-pitch-processor", FirstFretPitchProcessor);
