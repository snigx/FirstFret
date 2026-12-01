declare module "signalsmith-stretch" {
  export interface SignalsmithScheduleOptions {
    output?: number;
    active?: boolean;
    input?: number;
    rate?: number;
    semitones?: number;
    tonalityHz?: number;
    formantSemitones?: number;
    formantCompensation?: boolean;
    formantBaseHz?: number;
    loopStart?: number;
    loopEnd?: number;
  }

  export interface SignalsmithStretchNode extends AudioWorkletNode {
    inputTime: number;
    addBuffers: (channelBuffers: Float32Array[]) => Promise<number>;
    dropBuffers: (
      toSeconds?: number
    ) => Promise<{ start: number; end: number } | number>;
    schedule: (options: SignalsmithScheduleOptions) => Promise<void>;
    start: (when?: number, offset?: number, duration?: number) => Promise<void>;
    stop: (when?: number) => Promise<void>;
    latency: () => Promise<number>;
    configure: (options: {
      blockMs?: number | null;
      intervalMs?: number;
      splitComputation?: boolean;
      preset?: "default" | "cheaper";
    }) => Promise<void>;
    setUpdateInterval: (
      seconds: number,
      callback?: (inputTimeSeconds: number) => void
    ) => Promise<void>;
  }

  export default function SignalsmithStretch(
    audioContext: AudioContext,
    channelOptions?: AudioWorkletNodeOptions
  ): Promise<SignalsmithStretchNode>;
}
