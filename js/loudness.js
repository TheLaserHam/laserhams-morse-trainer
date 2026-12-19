// LaserHam’s Morse Trainer — K-weighted loudness. MIT License, see LICENSE.
//
// ITU-R BS.1770-4 K-weighting (the head-effect shelf and the RLB high-pass),
// using the De Man coefficients that reproduce the 48 kHz filter in the
// Recommendation. Loudness is measured on the sounding samples only: silent
// gaps are left out, then
//   LUFS = −0.691 + 10 log10(mean square of the weighted samples).

export const LOUDNESS_TARGET_LUFS = -20.2;
export const LOUDNESS_PEAK_LIMIT = 0.95;
const ABSOLUTE_GATE_DB = -70;

function shelfCoefficients(frequency, db, q, sampleRate) {
  const k = Math.tan((Math.PI * frequency) / sampleRate);
  const vh = 10 ** (db / 20);
  const vb = vh ** 0.4996667741545416;
  const a0 = 1 + k / q + k * k;
  return {
    b0: (vh + (vb * k) / q + k * k) / a0,
    b1: (2 * (k * k - vh)) / a0,
    b2: (vh - (vb * k) / q + k * k) / a0,
    a1: (2 * (k * k - 1)) / a0,
    a2: (1 - k / q + k * k) / a0,
  };
}

function highpassCoefficients(frequency, q, sampleRate) {
  const k = Math.tan((Math.PI * frequency) / sampleRate);
  const a0 = 1 + k / q + k * k;
  return {
    b0: 1 / a0,
    b1: -2 / a0,
    b2: 1 / a0,
    a1: (2 * (k * k - 1)) / a0,
    a2: (1 - k / q + k * k) / a0,
  };
}

/** K-weighting biquads at one sample rate. The shelf matches BS.1770-4 at 48 kHz. */
export function kWeightCoefficients(sampleRate) {
  return {
    shelf: shelfCoefficients(1681.974450955533, 3.999843853973347, 0.7071752369554196, sampleRate),
    highpass: highpassCoefficients(38.13547087602444, 0.5003270373238773, sampleRate),
  };
}

function applyBiquad(samples, coeff) {
  const out = new Float32Array(samples.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const x0 = samples[i];
    const y0 = coeff.b0 * x0 + coeff.b1 * x1 + coeff.b2 * x2 - coeff.a1 * y1 - coeff.a2 * y2;
    out[i] = y0;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
  }
  return out;
}

export function kWeight(samples, sampleRate) {
  const { shelf, highpass } = kWeightCoefficients(sampleRate);
  return applyBiquad(applyBiquad(samples, shelf), highpass);
}

function lufsFromMeanSquare(meanSquare) {
  return -0.691 + 10 * Math.log10(meanSquare);
}

/**
 * K-weighted loudness of the sounding samples, in LUFS.
 * Samples quieter than the −70 dB absolute gate are treated as silence.
 */
export function activeLoudnessLufs(samples, sampleRate) {
  if (!(samples instanceof Float32Array) || samples.length === 0) {
    throw new Error("Loudness needs samples");
  }
  if (!Number.isFinite(sampleRate) || sampleRate <= 0) {
    throw new Error("Loudness needs a sample rate");
  }
  const weighted = kWeight(samples, sampleRate);
  const threshold = 10 ** (ABSOLUTE_GATE_DB / 20);
  let sum = 0;
  let count = 0;
  for (let i = 0; i < weighted.length; i += 1) {
    if (Math.abs(weighted[i]) >= threshold) {
      sum += weighted[i] * weighted[i];
      count += 1;
    }
  }
  if (count === 0) throw new Error("Loudness needs a sounding signal");
  return lufsFromMeanSquare(sum / count);
}

export function median(values) {
  if (!values.length) throw new Error("Median needs at least one value");
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * One gain for a whole voice, so the median sounding loudness meets the target.
 * If that gain would push any peak past peakLimit, the gain stops there.
 */
export function gainForMedianLoudness(recordings, sampleRate, targetLufs, peakLimit = LOUDNESS_PEAK_LIMIT) {
  if (!Array.isArray(recordings) || recordings.length === 0) {
    throw new Error("Loudness match needs at least one recording");
  }
  const levels = recordings.map((samples) => activeLoudnessLufs(samples, sampleRate));
  let peak = 0;
  for (const samples of recordings) {
    for (let i = 0; i < samples.length; i += 1) peak = Math.max(peak, Math.abs(samples[i]));
  }
  const level = median(levels);
  let gain = 10 ** ((targetLufs - level) / 20);
  let limited = false;
  if (!(peak > 0)) throw new Error("Loudness match needs a sounding signal");
  if (peak * gain > peakLimit) {
    gain = peakLimit / peak;
    limited = true;
  }
  return { gain, medianLufs: level, peak, limited };
}

export function applyGain(samples, gain) {
  const out = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i += 1) out[i] = samples[i] * gain;
  return out;
}

/** Sine amplitude whose steady K-weighted loudness is the shared target, at 600 Hz. */
export function toneAmplitudeForTarget(sampleRate, frequency = 600, targetLufs = LOUDNESS_TARGET_LUFS) {
  const samples = new Float32Array(sampleRate);
  for (let i = 0; i < samples.length; i += 1) {
    samples[i] = Math.sin((2 * Math.PI * frequency * i) / sampleRate);
  }
  const current = activeLoudnessLufs(samples, sampleRate);
  return 10 ** ((targetLufs - current) / 20);
}

export const TONE_AMPLITUDE = toneAmplitudeForTarget(22050);
