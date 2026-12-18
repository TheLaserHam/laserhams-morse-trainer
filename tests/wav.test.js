import assert from "node:assert/strict";
import test from "node:test";
import { morseDurationSeconds } from "../js/morse.js";
import { TONE_AMPLITUDE } from "../js/loudness.js";
import {
  decodePcm16Wav,
  encodePcm16Wav,
  renderMorse,
  renderNamedCharacter,
  renderNamedSequence,
  resampleLinear,
  rms,
  scaleToRms,
  trimSilence,
} from "../js/wav.js";

test("a rendered dit has the PARIS length and fades to silence at both ends", () => {
  const dit = renderMorse("E", { wpm: 20, frequency: 600, sampleRate: 22050 });
  assert.equal(dit.length, 1323);
  assert.equal(dit[0], 0);
  assert.ok(Math.abs(dit[dit.length - 1]) < 1e-3);
  const peak = dit.reduce((max, sample) => Math.max(max, Math.abs(sample)), 0);
  assert.ok(peak > TONE_AMPLITUDE * 0.98 && peak <= TONE_AMPLITUDE + 1e-9);
});

test("element gaps are silent and PARIS at 20 WPM is exactly 3 seconds", () => {
  const letterA = renderMorse("A", { wpm: 20, frequency: 600, sampleRate: 22050 });
  assert.equal(letterA.length, 5 * 1323);
  for (let i = 1323; i < 1323 * 2; i += 1) assert.equal(letterA[i], 0);
  assert.ok(peakOf(letterA, 0, 1323) > TONE_AMPLITUDE * 0.98);
  assert.ok(peakOf(letterA, 1323 * 2, letterA.length) > TONE_AMPLITUDE * 0.98);

  const paris = renderMorse("PARIS ", { wpm: 20, frequency: 600, sampleRate: 22050 });
  assert.equal(paris.length, 66150);
  assert.equal(paris.length / 22050, 3);
});

test("a named clip is Morse, then the gap, then the spoken samples", () => {
  const speech = new Float32Array([0.25, -0.25, 0.5]);
  const clip = renderNamedCharacter({
    character: "e",
    wpm: 20,
    frequency: 600,
    gapSeconds: 0.3,
    speechSamples: speech,
    tailSeconds: 0,
    sampleRate: 22050,
  });
  const gap = Math.round(0.3 * 22050);
  assert.equal(clip.length, 1323 + gap + speech.length);
  for (let i = 1323; i < 1323 + gap; i += 1) assert.equal(clip[i], 0);
  assert.equal(clip[1323 + gap], 0.25);
  assert.equal(clip.at(-1), 0.5);
  const expected = morseDurationSeconds("E", 20) + 0.3 + speech.length / 22050;
  assert.ok(Math.abs(clip.length / 22050 - expected) < 1 / 22050);
});

test("sequence audio asks for each spoken name and pauses between characters", () => {
  const calls = [];
  const clip = renderNamedSequence({
    characters: ["E", "T"],
    wpm: 20,
    frequency: 700,
    gapSeconds: 0,
    tailSeconds: 0.5,
    endSeconds: 0.2,
    sampleRate: 22050,
    speechFor(character) {
      calls.push(character);
      return new Float32Array([0.2]);
    },
  });
  assert.deepEqual(calls, ["E", "T"]);
  const eSamples = 1323 + 1;
  const tail = Math.round(0.5 * 22050);
  const tSamples = 3 * 1323 + 1;
  const end = Math.round(0.2 * 22050);
  assert.equal(clip.length, eSamples + tail + tSamples + end);
  assert.ok(Math.abs(clip[1323] - 0.2) < 1e-6);
});

test("trimSilence keeps the signal and drops a long digital tail", () => {
  const samples = new Float32Array(8000);
  samples[4000] = 0.8;
  samples[4001] = -0.8;
  const trimmed = trimSilence(samples, 8000, {
    threshold: 0.1,
    padStartSeconds: 0.01,
    padEndSeconds: 0.02,
    fadeSeconds: 0,
  });
  assert.equal(trimmed.length, 242);
  assert.equal(trimmed[0], 0);
  assert.ok(Math.abs(trimmed[80] - 0.8) < 1e-6);
  assert.ok(Math.abs(trimmed[81] + 0.8) < 1e-6);
  assert.equal(trimmed[241], 0);
});

function peakOf(samples, start, end) {
  let peak = 0;
  for (let i = start; i < end; i += 1) peak = Math.max(peak, Math.abs(samples[i]));
  return peak;
}

test("WAV files round-trip as mono 16-bit PCM", () => {
  const source = new Float32Array([0, 0.5, -0.5, 1, -1]);
  const encoded = encodePcm16Wav(source, 22050);
  const decoded = decodePcm16Wav(encoded);
  assert.equal(decoded.sampleRate, 22050);
  assert.equal(decoded.samples.length, source.length);
  assert.equal(decoded.samples[0], 0);
  assert.ok(Math.abs(decoded.samples[1] - 0.5) < 0.001);
  assert.ok(Math.abs(decoded.samples[2] + 0.5) < 0.001);
  assert.ok(decoded.samples[3] > 0.99);
  assert.ok(decoded.samples[4] < -0.99);
});

test("resampling keeps a steady tone and loudness matching does not clip", () => {
  const source = new Float32Array(24000);
  source.fill(0.2);
  const resampled = resampleLinear(source, 24000, 22050);
  assert.equal(resampled.length, 22050);
  assert.ok(Math.abs(resampled[100] - 0.2) < 1e-6);
  const quiet = new Float32Array([0.1, -0.1, 0.1, -0.1]);
  const matched = scaleToRms(quiet, rms(source));
  let peak = 0;
  for (const sample of matched) peak = Math.max(peak, Math.abs(sample));
  assert.ok(peak <= 0.95);
  assert.ok(Math.abs(rms(matched) - rms(source)) < 1e-6);
});

test("the WAV reader rejects a file that is not mono 16-bit PCM", () => {
  assert.throws(() => decodePcm16Wav(new Uint8Array(10)), /too small/);
  assert.throws(() => decodePcm16Wav(encodePcm16Wav(new Float32Array(4), 4000)), /Sample rate/);
});
