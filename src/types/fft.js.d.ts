declare module "fft.js" {
  export default class FFT {
    readonly size: number;
    constructor(size: number);
    createComplexArray(): number[];
    realTransform(out: number[] | Float32Array, data: ArrayLike<number>): void;
    transform(out: number[] | Float32Array, data: ArrayLike<number>): void;
    completeSpectrum(spectrum: number[] | Float32Array): void;
  }
}
