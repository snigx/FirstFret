"use strict";
(() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));

  // node_modules/fft.js/lib/fft.js
  var require_fft = __commonJS({
    "node_modules/fft.js/lib/fft.js"(exports, module) {
      "use strict";
      function FFT3(size) {
        this.size = size | 0;
        if (this.size <= 1 || (this.size & this.size - 1) !== 0)
          throw new Error("FFT size must be a power of two and bigger than 1");
        this._csize = size << 1;
        var table = new Array(this.size * 2);
        for (var i = 0; i < table.length; i += 2) {
          const angle = Math.PI * i / this.size;
          table[i] = Math.cos(angle);
          table[i + 1] = -Math.sin(angle);
        }
        this.table = table;
        var power = 0;
        for (var t = 1; this.size > t; t <<= 1)
          power++;
        this._width = power % 2 === 0 ? power - 1 : power;
        this._bitrev = new Array(1 << this._width);
        for (var j = 0; j < this._bitrev.length; j++) {
          this._bitrev[j] = 0;
          for (var shift = 0; shift < this._width; shift += 2) {
            var revShift = this._width - shift - 2;
            this._bitrev[j] |= (j >>> shift & 3) << revShift;
          }
        }
        this._out = null;
        this._data = null;
        this._inv = 0;
      }
      module.exports = FFT3;
      FFT3.prototype.fromComplexArray = function fromComplexArray(complex, storage) {
        var res = storage || new Array(complex.length >>> 1);
        for (var i = 0; i < complex.length; i += 2)
          res[i >>> 1] = complex[i];
        return res;
      };
      FFT3.prototype.createComplexArray = function createComplexArray() {
        const res = new Array(this._csize);
        for (var i = 0; i < res.length; i++)
          res[i] = 0;
        return res;
      };
      FFT3.prototype.toComplexArray = function toComplexArray(input, storage) {
        var res = storage || this.createComplexArray();
        for (var i = 0; i < res.length; i += 2) {
          res[i] = input[i >>> 1];
          res[i + 1] = 0;
        }
        return res;
      };
      FFT3.prototype.completeSpectrum = function completeSpectrum(spectrum) {
        var size = this._csize;
        var half = size >>> 1;
        for (var i = 2; i < half; i += 2) {
          spectrum[size - i] = spectrum[i];
          spectrum[size - i + 1] = -spectrum[i + 1];
        }
      };
      FFT3.prototype.transform = function transform(out, data) {
        if (out === data)
          throw new Error("Input and output buffers must be different");
        this._out = out;
        this._data = data;
        this._inv = 0;
        this._transform4();
        this._out = null;
        this._data = null;
      };
      FFT3.prototype.realTransform = function realTransform(out, data) {
        if (out === data)
          throw new Error("Input and output buffers must be different");
        this._out = out;
        this._data = data;
        this._inv = 0;
        this._realTransform4();
        this._out = null;
        this._data = null;
      };
      FFT3.prototype.inverseTransform = function inverseTransform(out, data) {
        if (out === data)
          throw new Error("Input and output buffers must be different");
        this._out = out;
        this._data = data;
        this._inv = 1;
        this._transform4();
        for (var i = 0; i < out.length; i++)
          out[i] /= this.size;
        this._out = null;
        this._data = null;
      };
      FFT3.prototype._transform4 = function _transform4() {
        var out = this._out;
        var size = this._csize;
        var width = this._width;
        var step = 1 << width;
        var len = size / step << 1;
        var outOff;
        var t;
        var bitrev = this._bitrev;
        if (len === 4) {
          for (outOff = 0, t = 0; outOff < size; outOff += len, t++) {
            const off = bitrev[t];
            this._singleTransform2(outOff, off, step);
          }
        } else {
          for (outOff = 0, t = 0; outOff < size; outOff += len, t++) {
            const off = bitrev[t];
            this._singleTransform4(outOff, off, step);
          }
        }
        var inv = this._inv ? -1 : 1;
        var table = this.table;
        for (step >>= 2; step >= 2; step >>= 2) {
          len = size / step << 1;
          var quarterLen = len >>> 2;
          for (outOff = 0; outOff < size; outOff += len) {
            var limit = outOff + quarterLen;
            for (var i = outOff, k = 0; i < limit; i += 2, k += step) {
              const A = i;
              const B = A + quarterLen;
              const C = B + quarterLen;
              const D = C + quarterLen;
              const Ar = out[A];
              const Ai = out[A + 1];
              const Br = out[B];
              const Bi = out[B + 1];
              const Cr = out[C];
              const Ci = out[C + 1];
              const Dr = out[D];
              const Di = out[D + 1];
              const MAr = Ar;
              const MAi = Ai;
              const tableBr = table[k];
              const tableBi = inv * table[k + 1];
              const MBr = Br * tableBr - Bi * tableBi;
              const MBi = Br * tableBi + Bi * tableBr;
              const tableCr = table[2 * k];
              const tableCi = inv * table[2 * k + 1];
              const MCr = Cr * tableCr - Ci * tableCi;
              const MCi = Cr * tableCi + Ci * tableCr;
              const tableDr = table[3 * k];
              const tableDi = inv * table[3 * k + 1];
              const MDr = Dr * tableDr - Di * tableDi;
              const MDi = Dr * tableDi + Di * tableDr;
              const T0r = MAr + MCr;
              const T0i = MAi + MCi;
              const T1r = MAr - MCr;
              const T1i = MAi - MCi;
              const T2r = MBr + MDr;
              const T2i = MBi + MDi;
              const T3r = inv * (MBr - MDr);
              const T3i = inv * (MBi - MDi);
              const FAr = T0r + T2r;
              const FAi = T0i + T2i;
              const FCr = T0r - T2r;
              const FCi = T0i - T2i;
              const FBr = T1r + T3i;
              const FBi = T1i - T3r;
              const FDr = T1r - T3i;
              const FDi = T1i + T3r;
              out[A] = FAr;
              out[A + 1] = FAi;
              out[B] = FBr;
              out[B + 1] = FBi;
              out[C] = FCr;
              out[C + 1] = FCi;
              out[D] = FDr;
              out[D + 1] = FDi;
            }
          }
        }
      };
      FFT3.prototype._singleTransform2 = function _singleTransform2(outOff, off, step) {
        const out = this._out;
        const data = this._data;
        const evenR = data[off];
        const evenI = data[off + 1];
        const oddR = data[off + step];
        const oddI = data[off + step + 1];
        const leftR = evenR + oddR;
        const leftI = evenI + oddI;
        const rightR = evenR - oddR;
        const rightI = evenI - oddI;
        out[outOff] = leftR;
        out[outOff + 1] = leftI;
        out[outOff + 2] = rightR;
        out[outOff + 3] = rightI;
      };
      FFT3.prototype._singleTransform4 = function _singleTransform4(outOff, off, step) {
        const out = this._out;
        const data = this._data;
        const inv = this._inv ? -1 : 1;
        const step2 = step * 2;
        const step3 = step * 3;
        const Ar = data[off];
        const Ai = data[off + 1];
        const Br = data[off + step];
        const Bi = data[off + step + 1];
        const Cr = data[off + step2];
        const Ci = data[off + step2 + 1];
        const Dr = data[off + step3];
        const Di = data[off + step3 + 1];
        const T0r = Ar + Cr;
        const T0i = Ai + Ci;
        const T1r = Ar - Cr;
        const T1i = Ai - Ci;
        const T2r = Br + Dr;
        const T2i = Bi + Di;
        const T3r = inv * (Br - Dr);
        const T3i = inv * (Bi - Di);
        const FAr = T0r + T2r;
        const FAi = T0i + T2i;
        const FBr = T1r + T3i;
        const FBi = T1i - T3r;
        const FCr = T0r - T2r;
        const FCi = T0i - T2i;
        const FDr = T1r - T3i;
        const FDi = T1i + T3r;
        out[outOff] = FAr;
        out[outOff + 1] = FAi;
        out[outOff + 2] = FBr;
        out[outOff + 3] = FBi;
        out[outOff + 4] = FCr;
        out[outOff + 5] = FCi;
        out[outOff + 6] = FDr;
        out[outOff + 7] = FDi;
      };
      FFT3.prototype._realTransform4 = function _realTransform4() {
        var out = this._out;
        var size = this._csize;
        var width = this._width;
        var step = 1 << width;
        var len = size / step << 1;
        var outOff;
        var t;
        var bitrev = this._bitrev;
        if (len === 4) {
          for (outOff = 0, t = 0; outOff < size; outOff += len, t++) {
            const off = bitrev[t];
            this._singleRealTransform2(outOff, off >>> 1, step >>> 1);
          }
        } else {
          for (outOff = 0, t = 0; outOff < size; outOff += len, t++) {
            const off = bitrev[t];
            this._singleRealTransform4(outOff, off >>> 1, step >>> 1);
          }
        }
        var inv = this._inv ? -1 : 1;
        var table = this.table;
        for (step >>= 2; step >= 2; step >>= 2) {
          len = size / step << 1;
          var halfLen = len >>> 1;
          var quarterLen = halfLen >>> 1;
          var hquarterLen = quarterLen >>> 1;
          for (outOff = 0; outOff < size; outOff += len) {
            for (var i = 0, k = 0; i <= hquarterLen; i += 2, k += step) {
              var A = outOff + i;
              var B = A + quarterLen;
              var C = B + quarterLen;
              var D = C + quarterLen;
              var Ar = out[A];
              var Ai = out[A + 1];
              var Br = out[B];
              var Bi = out[B + 1];
              var Cr = out[C];
              var Ci = out[C + 1];
              var Dr = out[D];
              var Di = out[D + 1];
              var MAr = Ar;
              var MAi = Ai;
              var tableBr = table[k];
              var tableBi = inv * table[k + 1];
              var MBr = Br * tableBr - Bi * tableBi;
              var MBi = Br * tableBi + Bi * tableBr;
              var tableCr = table[2 * k];
              var tableCi = inv * table[2 * k + 1];
              var MCr = Cr * tableCr - Ci * tableCi;
              var MCi = Cr * tableCi + Ci * tableCr;
              var tableDr = table[3 * k];
              var tableDi = inv * table[3 * k + 1];
              var MDr = Dr * tableDr - Di * tableDi;
              var MDi = Dr * tableDi + Di * tableDr;
              var T0r = MAr + MCr;
              var T0i = MAi + MCi;
              var T1r = MAr - MCr;
              var T1i = MAi - MCi;
              var T2r = MBr + MDr;
              var T2i = MBi + MDi;
              var T3r = inv * (MBr - MDr);
              var T3i = inv * (MBi - MDi);
              var FAr = T0r + T2r;
              var FAi = T0i + T2i;
              var FBr = T1r + T3i;
              var FBi = T1i - T3r;
              out[A] = FAr;
              out[A + 1] = FAi;
              out[B] = FBr;
              out[B + 1] = FBi;
              if (i === 0) {
                var FCr = T0r - T2r;
                var FCi = T0i - T2i;
                out[C] = FCr;
                out[C + 1] = FCi;
                continue;
              }
              if (i === hquarterLen)
                continue;
              var ST0r = T1r;
              var ST0i = -T1i;
              var ST1r = T0r;
              var ST1i = -T0i;
              var ST2r = -inv * T3i;
              var ST2i = -inv * T3r;
              var ST3r = -inv * T2i;
              var ST3i = -inv * T2r;
              var SFAr = ST0r + ST2r;
              var SFAi = ST0i + ST2i;
              var SFBr = ST1r + ST3i;
              var SFBi = ST1i - ST3r;
              var SA = outOff + quarterLen - i;
              var SB = outOff + halfLen - i;
              out[SA] = SFAr;
              out[SA + 1] = SFAi;
              out[SB] = SFBr;
              out[SB + 1] = SFBi;
            }
          }
        }
      };
      FFT3.prototype._singleRealTransform2 = function _singleRealTransform2(outOff, off, step) {
        const out = this._out;
        const data = this._data;
        const evenR = data[off];
        const oddR = data[off + step];
        const leftR = evenR + oddR;
        const rightR = evenR - oddR;
        out[outOff] = leftR;
        out[outOff + 1] = 0;
        out[outOff + 2] = rightR;
        out[outOff + 3] = 0;
      };
      FFT3.prototype._singleRealTransform4 = function _singleRealTransform4(outOff, off, step) {
        const out = this._out;
        const data = this._data;
        const inv = this._inv ? -1 : 1;
        const step2 = step * 2;
        const step3 = step * 3;
        const Ar = data[off];
        const Br = data[off + step];
        const Cr = data[off + step2];
        const Dr = data[off + step3];
        const T0r = Ar + Cr;
        const T1r = Ar - Cr;
        const T2r = Br + Dr;
        const T3r = inv * (Br - Dr);
        const FAr = T0r + T2r;
        const FBr = T1r;
        const FBi = -T3r;
        const FCr = T0r - T2r;
        const FDr = T1r;
        const FDi = T3r;
        out[outOff] = FAr;
        out[outOff + 1] = 0;
        out[outOff + 2] = FBr;
        out[outOff + 3] = FBi;
        out[outOff + 4] = FCr;
        out[outOff + 5] = 0;
        out[outOff + 6] = FDr;
        out[outOff + 7] = FDi;
      };
    }
  });

  // src/core/dsp/chromagram-fft.ts
  var import_fft = __toESM(require_fft());
  var CHROMA_FFT_SIZE = 4096;
  var CHROMA_MIN_FREQ_HZ = 75;
  var CHROMA_MAX_FREQ_HZ = 1200;
  var cachedFft = null;
  var cachedHann = null;
  var cachedWindowed = null;
  var cachedComplexOut = null;
  var cachedMagnitudes = null;
  var cachedPeakChroma = null;
  var cachedBinChroma = null;
  var cachedNormPeak = null;
  var cachedNormBin = null;
  var cachedCombined = null;
  function getFftResources() {
    if (!cachedFft) {
      cachedFft = new import_fft.default(CHROMA_FFT_SIZE);
    }
    if (!cachedHann) {
      cachedHann = new Float32Array(CHROMA_FFT_SIZE);
      for (let i = 0; i < CHROMA_FFT_SIZE; i++) {
        cachedHann[i] = 0.5 * (1 - Math.cos(2 * Math.PI * i / (CHROMA_FFT_SIZE - 1)));
      }
    }
    if (!cachedWindowed) {
      cachedWindowed = new Float32Array(CHROMA_FFT_SIZE);
    }
    if (!cachedComplexOut) {
      cachedComplexOut = cachedFft.createComplexArray();
    }
    if (!cachedMagnitudes) {
      cachedMagnitudes = new Float32Array(CHROMA_FFT_SIZE >> 1);
    }
    if (!cachedPeakChroma) cachedPeakChroma = new Float64Array(12);
    if (!cachedBinChroma) cachedBinChroma = new Float64Array(12);
    if (!cachedNormPeak) cachedNormPeak = new Float64Array(12);
    if (!cachedNormBin) cachedNormBin = new Float64Array(12);
    if (!cachedCombined) cachedCombined = new Float64Array(12);
    return {
      fft: cachedFft,
      hann: cachedHann,
      windowed: cachedWindowed,
      complexOut: cachedComplexOut,
      magnitudes: cachedMagnitudes,
      peakChroma: cachedPeakChroma,
      binChroma: cachedBinChroma,
      normPeak: cachedNormPeak,
      normBin: cachedNormBin,
      combined: cachedCombined
    };
  }
  function l2NormalizeInto(src, dst) {
    let sumSq = 0;
    for (let i = 0; i < 12; i++) {
      sumSq += src[i] * src[i];
    }
    const norm = Math.sqrt(sumSq);
    if (norm < 1e-9) {
      dst.fill(0);
      return;
    }
    for (let i = 0; i < 12; i++) {
      dst[i] = src[i] / norm;
    }
  }
  function computeChromagram(samples, sampleRate2 = 44100) {
    const {
      fft,
      hann,
      windowed,
      complexOut,
      magnitudes,
      peakChroma,
      binChroma,
      normPeak,
      normBin,
      combined
    } = getFftResources();
    const len = Math.min(samples.length, CHROMA_FFT_SIZE);
    windowed.fill(0);
    for (let i = 0; i < len; i++) {
      windowed[i] = samples[i] * hann[i];
    }
    fft.realTransform(complexOut, windowed);
    const halfBins = CHROMA_FFT_SIZE >> 1;
    magnitudes.fill(0);
    const minBin = Math.max(
      1,
      Math.floor(CHROMA_MIN_FREQ_HZ * CHROMA_FFT_SIZE / sampleRate2)
    );
    const maxBin = Math.min(
      halfBins - 2,
      Math.ceil(CHROMA_MAX_FREQ_HZ * CHROMA_FFT_SIZE / sampleRate2)
    );
    for (let k = Math.max(1, minBin - 1); k <= maxBin + 1; k++) {
      const re = complexOut[2 * k];
      const im = complexOut[2 * k + 1];
      magnitudes[k] = Math.hypot(re, im);
    }
    peakChroma.fill(0);
    binChroma.fill(0);
    for (let k = minBin; k <= maxBin; k++) {
      const mag = magnitudes[k];
      if (mag <= 1e-6) continue;
      const rawFreq = k * sampleRate2 / CHROMA_FFT_SIZE;
      if (rawFreq >= CHROMA_MIN_FREQ_HZ && rawFreq <= CHROMA_MAX_FREQ_HZ) {
        const midiRaw = 69 + 12 * Math.log2(rawFreq / 440);
        const pcRaw = (Math.round(midiRaw) % 12 + 12) % 12;
        binChroma[pcRaw] += mag;
      }
      if (mag >= magnitudes[k - 1] && mag > magnitudes[k + 1]) {
        const alpha = magnitudes[k - 1];
        const beta = mag;
        const gamma = magnitudes[k + 1];
        const denom = alpha - 2 * beta + gamma;
        const delta = Math.abs(denom) > 1e-9 ? 0.5 * (alpha - gamma) / denom : 0;
        const clampedDelta = Math.max(-0.5, Math.min(0.5, delta));
        const freqRefined = (k + clampedDelta) * sampleRate2 / CHROMA_FFT_SIZE;
        if (freqRefined >= CHROMA_MIN_FREQ_HZ && freqRefined <= CHROMA_MAX_FREQ_HZ) {
          const midiExact = 69 + 12 * Math.log2(freqRefined / 440);
          const pc = (Math.round(midiExact) % 12 + 12) % 12;
          const energy = beta + 0.5 * (alpha + gamma);
          peakChroma[pc] += energy;
        }
      }
    }
    l2NormalizeInto(peakChroma, normPeak);
    l2NormalizeInto(binChroma, normBin);
    let sumSq = 0;
    for (let i = 0; i < 12; i++) {
      const val = 0.85 * normPeak[i] + 0.15 * normBin[i];
      combined[i] = val;
      sumSq += val * val;
    }
    const norm = Math.sqrt(sumSq);
    const out = new Array(12);
    if (norm < 1e-9) {
      out.fill(0);
      return out;
    }
    for (let i = 0; i < 12; i++) {
      out[i] = combined[i] / norm;
    }
    return out;
  }

  // node_modules/pitchy/index.js
  var import_fft2 = __toESM(require_fft(), 1);

  // src/core/dsp/pitch.ts
  function computeRms(samples) {
    if (samples.length === 0) return 0;
    let sumSq = 0;
    for (let i = 0; i < samples.length; i++) {
      const v = samples[i];
      sumSq += v * v;
    }
    return Math.sqrt(sumSq / samples.length);
  }

  // src/worklets/chroma-processor.ts
  var CHROMA_HOP_SIZE = 1024;
  var FirstFretChromaProcessor = class extends AudioWorkletProcessor {
    ringBuffer = new Float32Array(CHROMA_FFT_SIZE);
    analysisBuffer = new Float32Array(CHROMA_FFT_SIZE);
    writeIndex = 0;
    totalSamples = 0;
    samplesSinceHop = 0;
    process(inputs) {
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
      if (this.totalSamples >= CHROMA_FFT_SIZE && this.samplesSinceHop >= CHROMA_HOP_SIZE) {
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
        const chromagram = rms >= 8e-3 ? computeChromagram(
          this.analysisBuffer,
          typeof sampleRate === "number" ? sampleRate : 44100
        ) : new Array(12).fill(0);
        this.port.postMessage({
          type: "chroma",
          rms,
          chromagram,
          timestampMs: currentTime * 1e3
        });
      }
      return true;
    }
  };
  registerProcessor("firstfret-chroma-processor", FirstFretChromaProcessor);
})();
