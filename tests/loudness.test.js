import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  LOUDNESS_TARGET_LUFS,
  TONE_AMPLITUDE,
  activeLoudnessLufs,
  applyGain,
  gainForMedianLoudness,
  kWeightCoefficients,
  median,
} from "../js/loudness.js";
import { CHARACTERS, DEFAULT_FREQUENCY, DEFAULT_GAP_SECONDS, DEFAULT_WPM, SAMPLE_RATE, characterFileStem } from "../js/morse.js";
import { VOICES } from "../js/voices.js";
import { decodePcm16Wav, renderMorse, silence } from "../js/wav.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TOLERANCE_LU = 1;

function sine(frequency, amplitude, seconds, sampleRate = SAMPLE_RATE) {
  const samples = new Float32Array(Math.round(sampleRate * seconds));
  for (let i = 0; i < samples.length; i += 1) {
    samples[i] = amplitude * Math.sin((2 * Math.PI * frequency * i) / sampleRate);
  }
  return samples;
}

function readWav(relativePath) {
  return decodePcm16Wav(readFileSync(path.join(root, relativePath)));
}

test("K-weighting matches the BS.1770-4 shelf at 48 kHz", () => {
  const { shelf, highpass } = kWeightCoefficients(48000);
  assert.ok(Math.abs(shelf.b0 - 1.53512485958697) < 1e-12);
  assert.ok(Math.abs(shelf.b1 + 2.69169618940638) < 1e-12);
  assert.ok(Math.abs(shelf.b2 - 1.19839281085285) < 1e-12);
  assert.ok(Math.abs(shelf.a1 + 1.69065929318241) < 1e-12);
  assert.ok(Math.abs(shelf.a2 - 0.73248077421585) < 1e-12);
  assert.ok(Math.abs(highpass.a1 + 1.99004745483398) < 1e-12);
  assert.ok(Math.abs(highpass.a2 - 0.99007225036621) < 1e-12);
});

test("a level change of 6 dB changes K-weighted loudness by 6 LU", () => {
  const quiet = sine(600, 0.1, 1);
  const louder = applyGain(quiet, 10 ** (6 / 20));
  const difference = activeLoudnessLufs(louder, SAMPLE_RATE) - activeLoudnessLufs(quiet, SAMPLE_RATE);
  assert.ok(Math.abs(difference - 6) < 0.05, String(difference));
});

test("silent gaps do not change the loudness of the sounding tone", () => {
  const tone = sine(600, 0.2, 0.5);
  const gap = silence(SAMPLE_RATE);
  const withGaps = new Float32Array(gap.length + tone.length + gap.length);
  withGaps.set(tone, gap.length);
  const plain = activeLoudnessLufs(tone, SAMPLE_RATE);
  const gapped = activeLoudnessLufs(withGaps, SAMPLE_RATE);
  assert.ok(Math.abs(plain - gapped) < 0.25, `${plain} vs ${gapped}`);
});

test("the Morse tone is set to the shared loudness target", () => {
  const tone = sine(DEFAULT_FREQUENCY, TONE_AMPLITUDE, 1);
  const level = activeLoudnessLufs(tone, SAMPLE_RATE);
  assert.ok(Math.abs(level - LOUDNESS_TARGET_LUFS) < 0.2, `${level} LUFS at amplitude ${TONE_AMPLITUDE}`);
  assert.ok(TONE_AMPLITUDE < 0.5);
  assert.ok(TONE_AMPLITUDE > 0.05);
});

test("each voice matches the tone, and the voices match each other", () => {
  const toneLevel = activeLoudnessLufs(sine(DEFAULT_FREQUENCY, TONE_AMPLITUDE, 1), SAMPLE_RATE);
  const voiceLevels = [];
  for (const voice of VOICES) {
    const levels = CHARACTERS.map((character) => {
      const decoded = readWav(`${voice.directory}/speech/${characterFileStem(character)}.wav`);
      assert.equal(decoded.sampleRate, SAMPLE_RATE);
      let peak = 0;
      for (const sample of decoded.samples) peak = Math.max(peak, Math.abs(sample));
      assert.ok(peak <= 0.95, `${voice.id} ${character} peak ${peak}`);
      return activeLoudnessLufs(decoded.samples, SAMPLE_RATE);
    });
    const level = median(levels);
    voiceLevels.push(level);
    assert.ok(
      Math.abs(level - toneLevel) < TOLERANCE_LU,
      `${voice.id} median ${level.toFixed(2)} LUFS, tone ${toneLevel.toFixed(2)}`,
    );
  }
  const spread = Math.max(...voiceLevels) - Math.min(...voiceLevels);
  assert.ok(spread < TOLERANCE_LU, `voice spread ${spread.toFixed(2)} LU`);
});

test("a shipped character mix uses the matched tone and the matched voice", () => {
  const toneLevel = activeLoudnessLufs(sine(DEFAULT_FREQUENCY, TONE_AMPLITUDE, 1), SAMPLE_RATE);
  for (const voice of VOICES) {
    for (const character of ["K", "M", "5"]) {
      const mixed = readWav(`${voice.directory}/characters/${character}.wav`);
      const spoken = readWav(`${voice.directory}/speech/${character}.wav`);
      const morseSamples = renderMorse(character, {
        wpm: DEFAULT_WPM,
        frequency: DEFAULT_FREQUENCY,
        sampleRate: SAMPLE_RATE,
      }).length;
      const gapSamples = Math.round(DEFAULT_GAP_SECONDS * SAMPLE_RATE);
      const morse = mixed.samples.subarray(0, morseSamples);
      const speech = mixed.samples.subarray(morseSamples + gapSamples);
      assert.equal(speech.length, spoken.samples.length, `${voice.id} ${character} speech length`);
      const morseLevel = activeLoudnessLufs(morse, SAMPLE_RATE);
      const speechLevel = activeLoudnessLufs(speech, SAMPLE_RATE);
      assert.ok(
        Math.abs(morseLevel - toneLevel) < TOLERANCE_LU,
        `${voice.id} ${character} tone ${morseLevel.toFixed(2)} target ${toneLevel.toFixed(2)}`,
      );
      assert.ok(
        Math.abs(speechLevel - activeLoudnessLufs(spoken.samples, SAMPLE_RATE)) < 0.2,
        `${voice.id} ${character} mix speech ${speechLevel.toFixed(2)}`,
      );
    }
  }
});

test("matching a voice uses one gain and will not clip", () => {
  const quiet = sine(600, 0.05, 0.4);
  const louder = sine(600, 0.1, 0.4);
  const match = gainForMedianLoudness([quiet, louder], SAMPLE_RATE, LOUDNESS_TARGET_LUFS, 0.95);
  const scaled = [quiet, louder].map((samples) => applyGain(samples, match.gain));
  let peak = 0;
  for (const samples of scaled) {
    for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
  }
  assert.ok(peak <= 0.95);
  const level = median(scaled.map((samples) => activeLoudnessLufs(samples, SAMPLE_RATE)));
  assert.ok(Math.abs(level - LOUDNESS_TARGET_LUFS) < 0.2, String(level));
});
