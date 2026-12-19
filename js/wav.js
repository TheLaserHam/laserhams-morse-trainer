// LaserHam’s Morse Trainer — PCM tones and WAV files. MIT License, see LICENSE.

import {
  assertGap,
  assertSampleRate,
  eventSamples,
  morseEvents,
  normalizeCharacter,
  SAMPLE_RATE,
  SEQUENCE_END_SECONDS,
  SEQUENCE_TAIL_SECONDS,
  unitSeconds,
} from "./morse.js";
import { TONE_AMPLITUDE } from "./loudness.js";

export { TONE_AMPLITUDE };
export const TONE_FADE_SECONDS = 0.005;

export function silence(sampleCount) {
  if (!Number.isInteger(sampleCount) || sampleCount < 0) {
    throw new Error("Silence length must be a non-negative integer");
  }
  return new Float32Array(sampleCount);
}

export function concat(parts) {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Float32Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function writeTone(out, offset, sampleCount, frequency, sampleRate, amplitude) {
  const fade = Math.min(
    Math.floor(sampleRate * TONE_FADE_SECONDS),
    Math.floor(sampleCount / 2),
  );
  for (let i = 0; i < sampleCount; i += 1) {
    let envelope = 1;
    if (fade > 0 && i < fade) {
      envelope = 0.5 * (1 - Math.cos((Math.PI * i) / fade));
    } else if (fade > 0 && i > sampleCount - 1 - fade) {
      envelope = 0.5 * (1 - Math.cos((Math.PI * (sampleCount - 1 - i)) / fade));
    }
    const angle = (2 * Math.PI * frequency * i) / sampleRate;
    out[offset + i] = amplitude * envelope * Math.sin(angle);
  }
}

export function renderEvents(events, { wpm, frequency, sampleRate = SAMPLE_RATE, amplitude = TONE_AMPLITUDE } = {}) {
  if (!Array.isArray(events)) throw new Error("Events must be an array");
  assertSampleRate(sampleRate);
  if (typeof frequency !== "number" || !Number.isFinite(frequency) || frequency <= 0 || frequency >= sampleRate / 2) {
    throw new Error("Frequency must be a positive finite number below the Nyquist rate");
  }
  const widths = events.map((item) => eventSamples(item.units, wpm, sampleRate));
  const out = new Float32Array(widths.reduce((sum, width) => sum + width, 0));
  let offset = 0;
  for (let i = 0; i < events.length; i += 1) {
    const width = widths[i];
    if ((events[i].kind === "dit" || events[i].kind === "dah") && width > 0) {
      writeTone(out, offset, width, frequency, sampleRate, amplitude);
    }
    offset += width;
  }
  return out;
}

export function renderMorse(text, options) {
  return renderEvents(morseEvents(text), options);
}

/**
 * Morse, then silence, then the spoken-name samples, then an optional tail.
 * speechSamples must already be at sampleRate.
 */
export function renderNamedCharacter({
  character,
  wpm,
  frequency,
  gapSeconds,
  speechSamples,
  tailSeconds = 0,
  sampleRate = SAMPLE_RATE,
}) {
  assertGap(gapSeconds);
  if (!(speechSamples instanceof Float32Array)) {
    throw new Error("Speech samples must be a Float32Array");
  }
  if (typeof tailSeconds !== "number" || !Number.isFinite(tailSeconds) || tailSeconds < 0) {
    throw new Error("Tail must be a non-negative finite number of seconds");
  }
  const morse = renderMorse(normalizeCharacter(character), { wpm, frequency, sampleRate });
  return concat([
    morse,
    silence(Math.round(gapSeconds * sampleRate)),
    speechSamples,
    silence(Math.round(tailSeconds * sampleRate)),
  ]);
}

export function renderNamedSequence({
  characters,
  wpm,
  frequency,
  gapSeconds,
  speechFor,
  tailSeconds = SEQUENCE_TAIL_SECONDS,
  endSeconds = SEQUENCE_END_SECONDS,
  sampleRate = SAMPLE_RATE,
}) {
  if (!Array.isArray(characters) || characters.length === 0) {
    throw new Error("Sequence needs at least one character");
  }
  const parts = characters.map((character, index) =>
    renderNamedCharacter({
      character,
      wpm,
      frequency,
      gapSeconds,
      speechSamples: speechFor(character),
      tailSeconds: index === characters.length - 1 ? endSeconds : tailSeconds,
      sampleRate,
    }),
  );
  return concat(parts);
}

/**
 * Drop long leading and trailing silence, then keep a short pad so names
 * do not start or end on a clipped sample.
 */
export function trimSilence(samples, sampleRate, options = {}) {
  if (!(samples instanceof Float32Array)) throw new Error("Samples must be a Float32Array");
  assertSampleRate(sampleRate);
  const threshold = options.threshold ?? 200 / 32768;
  const padStart = Math.round(sampleRate * (options.padStartSeconds ?? 0.02));
  const padEnd = Math.round(sampleRate * (options.padEndSeconds ?? 0.05));
  const fade = Math.round(sampleRate * (options.fadeSeconds ?? 0.002));
  let first = -1;
  let last = -1;
  for (let i = 0; i < samples.length; i += 1) {
    if (Math.abs(samples[i]) > threshold) {
      if (first < 0) first = i;
      last = i;
    }
  }
  if (first < 0) return silence(padStart + padEnd);
  const end = Math.min(samples.length, last + 1 + padEnd);
  const core = samples.subarray(first, end);
  const out = new Float32Array(padStart + core.length);
  out.set(core, padStart);
  const fadeIn = Math.min(fade, core.length);
  for (let i = 0; i < fadeIn; i += 1) {
    out[padStart + i] *= fadeIn === 1 ? 1 : i / (fadeIn - 1);
  }
  const fadeOut = Math.min(fade, out.length);
  for (let i = 0; i < fadeOut; i += 1) {
    const index = out.length - fadeOut + i;
    out[index] *= fadeOut === 1 ? 0 : 1 - i / (fadeOut - 1);
  }
  return out;
}

function writeString(view, offset, value) {
  for (let i = 0; i < value.length; i += 1) view.setUint8(offset + i, value.charCodeAt(i));
}

function readString(bytes, offset, length) {
  let value = "";
  for (let i = 0; i < length; i += 1) value += String.fromCharCode(bytes[offset + i]);
  return value;
}

export function encodePcm16Wav(samples, sampleRate = SAMPLE_RATE) {
  if (!(samples instanceof Float32Array)) throw new Error("Samples must be a Float32Array");
  assertSampleRate(sampleRate);
  const dataSize = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  writeString(view, 0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeString(view, 8, "WAVE");
  writeString(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(view, 36, "data");
  view.setUint32(40, dataSize, true);
  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, Math.round(clamped * 32767), true);
    offset += 2;
  }
  return new Uint8Array(buffer);
}

export function decodePcm16Wav(bytes) {
  if (!(bytes instanceof Uint8Array)) throw new Error("WAV bytes must be a Uint8Array");
  if (bytes.byteLength < 44) throw new Error("WAV file is too small");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (readString(bytes, 0, 4) !== "RIFF" || readString(bytes, 8, 4) !== "WAVE") {
    throw new Error("Not a WAV file");
  }
  let offset = 12;
  let fmt = null;
  let data = null;
  while (offset + 8 <= bytes.byteLength) {
    const id = readString(bytes, offset, 4);
    const size = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (start + size > bytes.byteLength) throw new Error("WAV chunk is truncated");
    if (id === "fmt ") fmt = { start, size };
    if (id === "data") data = { start, size };
    offset = start + size + (size % 2);
  }
  if (!fmt || !data) throw new Error("WAV file is missing fmt or data");
  if (fmt.size < 16) throw new Error("WAV fmt chunk is too small");
  const format = view.getUint16(fmt.start, true);
  const channels = view.getUint16(fmt.start + 2, true);
  const sampleRate = view.getUint32(fmt.start + 4, true);
  const bits = view.getUint16(fmt.start + 14, true);
  if (format !== 1 || channels !== 1 || bits !== 16) {
    throw new Error("Only mono 16-bit PCM WAV is supported");
  }
  const count = Math.floor(data.size / 2);
  const samples = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    samples[i] = view.getInt16(data.start + i * 2, true) / 32768;
  }
  return { sampleRate, samples };
}

export function rms(samples) {
  if (!samples.length) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i += 1) sum += samples[i] * samples[i];
  return Math.sqrt(sum / samples.length);
}

/** Linear resample. Kokoro-82M speaks at 24000 Hz; the trainer stores 22050 Hz. */
export function resampleLinear(samples, fromRate, toRate) {
  assertSampleRate(fromRate);
  assertSampleRate(toRate);
  if (fromRate === toRate) return samples;
  const outLength = Math.max(1, Math.round((samples.length * toRate) / fromRate));
  const out = new Float32Array(outLength);
  const last = samples.length - 1;
  for (let i = 0; i < outLength; i += 1) {
    const position = (i * fromRate) / toRate;
    const left = Math.min(last, Math.floor(position));
    const right = Math.min(last, left + 1);
    const fraction = position - left;
    out[i] = samples[left] * (1 - fraction) + samples[right] * fraction;
  }
  return out;
}

/**
 * Scale a recording toward a target RMS. If that would push the peak past
 * peakLimit, use the smaller gain so the file does not clip.
 */
export function scaleToRms(samples, targetRms, peakLimit = 0.95) {
  const current = rms(samples);
  if (!(current > 0) || !(targetRms > 0)) throw new Error("RMS must be positive");
  let peak = 0;
  for (let i = 0; i < samples.length; i += 1) peak = Math.max(peak, Math.abs(samples[i]));
  let gain = targetRms / current;
  if (peak * gain > peakLimit) gain = peakLimit / peak;
  const out = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i += 1) out[i] = samples[i] * gain;
  return out;
}

export function secondsToSamples(seconds, sampleRate = SAMPLE_RATE) {
  assertSampleRate(sampleRate);
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 0) {
    throw new Error("Seconds must be a non-negative finite number");
  }
  return Math.round(seconds * sampleRate);
}

export { unitSeconds };
