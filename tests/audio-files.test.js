import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  CHARACTERS,
  DEFAULT_GAP_SECONDS,
  DEFAULT_WPM,
  SAMPLE_RATE,
  SPOKEN_NAMES,
  generateSequence,
  patternUnits,
} from "../js/morse.js";
import { decodePcm16Wav } from "../js/wav.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function readWav(relativePath) {
  return decodePcm16Wav(readFileSync(path.join(root, relativePath)));
}

test("shipped audio matches the manifest, the voice, and Morse timing", () => {
  const manifest = JSON.parse(readFileSync(path.join(root, "audio", "manifest.json"), "utf8"));
  assert.equal(manifest.license, "CC-BY-4.0");
  assert.equal(manifest.voice.engine, "eSpeak NG");
  assert.equal(manifest.voice.id, "en-us");
  assert.equal(manifest.voice.license, "GPL-3.0-or-later");
  assert.equal(manifest.voice.outputLicense, "CC-BY-4.0");
  assert.equal(manifest.defaults.wpm, DEFAULT_WPM);
  assert.equal(manifest.defaults.gapSeconds, DEFAULT_GAP_SECONDS);
  assert.equal(manifest.defaults.sampleRate, SAMPLE_RATE);
  assert.equal(manifest.characters.length, CHARACTERS.length);

  const gapSamples = Math.round(DEFAULT_GAP_SECONDS * SAMPLE_RATE);
  for (const entry of manifest.characters) {
    assert.equal(entry.spoken, SPOKEN_NAMES[entry.character]);
    const spoken = readWav(entry.speech);
    assert.equal(spoken.sampleRate, SAMPLE_RATE);
    const spokenSeconds = spoken.samples.length / SAMPLE_RATE;
    assert.ok(spokenSeconds > 0.15 && spokenSeconds < 2, `${entry.character} speech length`);

    const mixed = readWav(entry.mix);
    assert.equal(mixed.sampleRate, SAMPLE_RATE);
    const morseSamples = patternUnits(entry.character) * Math.round((SAMPLE_RATE * 1.2) / DEFAULT_WPM);
    assert.ok(mixed.samples.length > morseSamples + gapSamples);
    let morseEnergy = 0;
    for (let i = 0; i < morseSamples; i += 1) morseEnergy += mixed.samples[i] ** 2;
    assert.ok(morseEnergy > 1, `${entry.character} Morse energy`);
    let gapPeak = 0;
    for (let i = morseSamples; i < morseSamples + gapSamples; i += 1) {
      gapPeak = Math.max(gapPeak, Math.abs(mixed.samples[i]));
    }
    assert.equal(gapPeak, 0, `${entry.character} gap`);
    let speechPeak = 0;
    for (let i = morseSamples + gapSamples; i < mixed.samples.length; i += 1) {
      speechPeak = Math.max(speechPeak, Math.abs(mixed.samples[i]));
    }
    assert.ok(speechPeak > 0.05, `${entry.character} spoken name`);
  }

  assert.equal(manifest.sequences.length, 4);
  for (const sequence of manifest.sequences) {
    const generated = generateSequence({
      alphabet: sequence.alphabet,
      length: sequence.length,
      seed: sequence.seed,
      groupSize: sequence.groupSize,
    });
    assert.equal(generated.text, sequence.text);
    assert.equal(generated.groupedText, sequence.groupedText);
    const transcript = readFileSync(path.join(root, sequence.transcript), "utf8");
    assert.ok(transcript.includes(sequence.groupedText));
    assert.match(transcript, /CC BY 4\.0/);
    const audio = readWav(sequence.file);
    assert.equal(audio.sampleRate, SAMPLE_RATE);
    assert.ok(audio.samples.length / SAMPLE_RATE > sequence.length * 0.4);
  }
});
