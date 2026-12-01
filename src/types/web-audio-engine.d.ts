declare module "web-audio-engine" {
  export class OfflineAudioContext {
    readonly sampleRate: number;
    readonly destination: AudioDestinationNode;
    constructor(numberOfChannels: number, length: number, sampleRate: number);
    createOscillator(): OscillatorNode;
    createGain(): GainNode;
    createBuffer(numberOfChannels: number, length: number, sampleRate: number): AudioBuffer;
    createBufferSource(): AudioBufferSourceNode;
    createBiquadFilter(): BiquadFilterNode;
    startRendering(): Promise<AudioBuffer>;
  }
}
