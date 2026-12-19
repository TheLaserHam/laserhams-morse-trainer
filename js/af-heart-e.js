// af_heart's spoken E is not Kokoro's "ee".
// It is the steady vowel of this voice's own B ("bee"): the part after the b,
// lengthened by duplicating 24 evenly spaced pitch cycles, then faded and padded.
// George chose that recording. The 0.6 ms crossfade in the experiment script
// shortens every cycle and does not match the file he approved, so it is not used.

import { activeLoudnessLufs } from "./loudness.js";

export const AF_HEART_E_SAMPLE_RATE = 22050;
export const AF_HEART_E_START_MS = 115;
export const AF_HEART_E_END_MS = 330;
/** Pitch cycles are chosen inside the cut, measured from the cut's start. */
export const AF_HEART_E_LOOP_START_MS = 60;
export const AF_HEART_E_LOOP_END_MS = 190;
export const AF_HEART_E_INSERTIONS = 24;
export const AF_HEART_E_FADE_IN_MS = 18;
export const AF_HEART_E_FADE_OUT_MS = 35;
export const AF_HEART_E_LEAD_MS = 20;
export const AF_HEART_E_TAIL_MS = 50;
export const AF_HEART_E_LOUDNESS_LUFS = -20.29;

const LOWPASS_B = Object.freeze([
  7.721932234153237e-05, 0.00030887728936612946, 0.00046331593404919417, 0.00030887728936612946,
  7.721932234153237e-05,
]);
const LOWPASS_A = Object.freeze([1, -3.4791823700814475, 4.568918827660823, -2.6816873225413236, 0.5931863741194128]);
const LOWPASS_ZI = Object.freeze([0.9999227806778452, -2.479568466693617, 2.088887045034008, -0.593109154797182]);

/** Python 3 round: halves go to the even integer. 50 ms at 22050 Hz is 1102.5. */
function roundHalfEven(value) {
  const floor = Math.floor(value);
  const fraction = value - floor;
  if (fraction > 0.5) return floor + 1;
  if (fraction < 0.5) return floor;
  return floor % 2 === 0 ? floor : floor + 1;
}

function msToSamples(ms, sampleRate) {
  return roundHalfEven((ms * sampleRate) / 1000);
}

function risingZeroAtOrBefore(samples, index) {
  let j = Math.min(samples.length - 1, Math.max(0, index));
  while (j > 1 && !(samples[j - 1] <= 0 && samples[j] > 0)) j -= 1;
  return j;
}

function oddExtend(samples, edge) {
  const out = new Float64Array(samples.length + 2 * edge);
  for (let i = 0; i < edge; i += 1) out[i] = 2 * samples[0] - samples[edge - i];
  out.set(samples, edge);
  for (let i = 0; i < edge; i += 1) out[edge + samples.length + i] = 2 * samples[samples.length - 1] - samples[samples.length - 2 - i];
  return out;
}

function lfilter(b, a, input, zi) {
  const y = new Float64Array(input.length);
  const z = Float64Array.from(zi);
  for (let n = 0; n < input.length; n += 1) {
    const x = input[n];
    y[n] = b[0] * x + z[0];
    for (let i = 0; i < z.length - 1; i += 1) z[i] = b[i + 1] * x - a[i + 1] * y[n] + z[i + 1];
    z[z.length - 1] = b[z.length] * x - a[z.length] * y[n];
  }
  return y;
}

function filtfilt(samples) {
  const edge = LOWPASS_B.length * 3;
  const extended = oddExtend(samples, edge);
  const forwardZi = LOWPASS_ZI.map((value) => value * extended[0]);
  const forward = lfilter(LOWPASS_B, LOWPASS_A, extended, forwardZi);
  const reversed = new Float64Array(forward.length);
  for (let i = 0; i < forward.length; i += 1) reversed[i] = forward[forward.length - 1 - i];
  const backZi = LOWPASS_ZI.map((value) => value * reversed[0]);
  const backward = lfilter(LOWPASS_B, LOWPASS_A, reversed, backZi);
  const out = new Float64Array(samples.length);
  for (let i = 0; i < samples.length; i += 1) out[i] = backward[backward.length - 1 - edge - i];
  return out;
}

function findPeaks(values, distance) {
  const peaks = [];
  for (let i = 1; i < values.length - 1; i += 1) {
    if (values[i] > values[i - 1] && values[i] > values[i + 1]) peaks.push(i);
  }
  const keep = new Array(peaks.length).fill(true);
  const order = peaks.map((_, index) => index).sort((a, b) => values[peaks[b]] - values[peaks[a]] || peaks[a] - peaks[b]);
  for (const index of order) {
    if (!keep[index]) continue;
    let left = index - 1;
    while (left >= 0 && peaks[index] - peaks[left] < distance) {
      keep[left] = false;
      left -= 1;
    }
    let right = index + 1;
    while (right < peaks.length && peaks[right] - peaks[index] < distance) {
      keep[right] = false;
      right += 1;
    }
  }
  return peaks.filter((_, index) => keep[index]);
}

/** Waveform maxima nearest the low-passed pitch peaks. One mark per pitch cycle. */
export function pitchMarks(samples, sampleRate) {
  if (sampleRate !== AF_HEART_E_SAMPLE_RATE) {
    throw new Error(`af_heart E is built at ${AF_HEART_E_SAMPLE_RATE} Hz`);
  }
  const lowpassed = filtfilt(samples);
  const peaks = findPeaks(lowpassed, Math.trunc(sampleRate / 420));
  const window = Math.trunc(0.0006 * sampleRate);
  const marks = [];
  for (const peak of peaks) {
    const start = Math.max(0, peak - window);
    const end = Math.min(samples.length, peak + window + 1);
    let best = start;
    for (let i = start + 1; i < end; i += 1) if (samples[i] > samples[best]) best = i;
    marks.push(best);
  }
  return [...new Set(marks)].sort((a, b) => a - b);
}

function raisedCosineIn(samples, count) {
  for (let i = 0; i < count; i += 1) {
    samples[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / count);
  }
}

function raisedCosineOut(samples, count) {
  const start = samples.length - count;
  for (let i = 0; i < count; i += 1) {
    samples[start + i] *= 0.5 + 0.5 * Math.cos((Math.PI * i) / count);
  }
}

/**
 * Build af_heart's spoken E from the already level-matched spoken B.
 * The result is one recording at AF_HEART_E_LOUDNESS_LUFS.
 */
export function afHeartSpokenE(bee, sampleRate = AF_HEART_E_SAMPLE_RATE) {
  if (!(bee instanceof Float32Array) || bee.length < sampleRate * 0.2) {
    throw new Error("af_heart E needs the spoken B recording");
  }
  const source = Float64Array.from(bee);
  const start = risingZeroAtOrBefore(source, msToSamples(AF_HEART_E_START_MS, sampleRate));
  const end = risingZeroAtOrBefore(source, msToSamples(AF_HEART_E_END_MS, sampleRate));
  if (end <= start) throw new Error("af_heart E cut is empty");
  const marks = pitchMarks(source, sampleRate).filter((mark) => mark >= start && mark < end).map((mark) => mark - start);
  if (marks.length < AF_HEART_E_INSERTIONS + 2) throw new Error("af_heart E could not find enough pitch cycles");
  const loopStart = (AF_HEART_E_LOOP_START_MS * sampleRate) / 1000;
  const loopEnd = (AF_HEART_E_LOOP_END_MS * sampleRate) / 1000;
  const loop = [];
  for (let i = 0; i < marks.length - 1; i += 1) {
    if (marks[i] >= loopStart && marks[i + 1] <= loopEnd) loop.push(i);
  }
  if (loop.length < AF_HEART_E_INSERTIONS) throw new Error("af_heart E steady vowel is too short to lengthen");
  const picked = new Set();
  for (let k = 0; k < AF_HEART_E_INSERTIONS; k += 1) {
    picked.add(loop[Math.round(((k + 0.5) * loop.length) / AF_HEART_E_INSERTIONS - 0.5)]);
  }
  for (const index of loop) {
    if (picked.size >= AF_HEART_E_INSERTIONS) break;
    picked.add(index);
  }
  const parts = [source.subarray(start, start + marks[0])];
  for (let i = 0; i < marks.length - 1; i += 1) {
    const cycle = source.subarray(start + marks[i], start + marks[i + 1]);
    parts.push(cycle);
    if (picked.has(i)) parts.push(cycle);
  }
  parts.push(source.subarray(start + marks[marks.length - 1], end));
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const vowel = new Float64Array(length);
  let offset = 0;
  for (const part of parts) {
    vowel.set(part, offset);
    offset += part.length;
  }
  raisedCosineIn(vowel, msToSamples(AF_HEART_E_FADE_IN_MS, sampleRate));
  raisedCosineOut(vowel, msToSamples(AF_HEART_E_FADE_OUT_MS, sampleRate));
  const lead = msToSamples(AF_HEART_E_LEAD_MS, sampleRate);
  const tail = msToSamples(AF_HEART_E_TAIL_MS, sampleRate);
  const shaped = new Float64Array(lead + vowel.length + tail);
  shaped.set(vowel, lead);
  const before = activeLoudnessLufs(Float32Array.from(shaped), sampleRate);
  const gain = 10 ** ((AF_HEART_E_LOUDNESS_LUFS - before) / 20);
  const out = new Float32Array(shaped.length);
  let peak = 0;
  for (let i = 0; i < shaped.length; i += 1) {
    out[i] = shaped[i] * gain;
    peak = Math.max(peak, Math.abs(out[i]));
  }
  if (peak > 0.95) throw new Error("af_heart E would clip");
  return out;
}
