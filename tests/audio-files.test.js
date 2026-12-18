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
import { VOICES } from "../js/voices.js";
import { decodePcm16Wav, rms } from "../js/wav.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function readWav(relativePath) {
  return decodePcm16Wav(readFileSync(path.join(root, relativePath)));
}

test("shipped audio matches the manifest, every voice, and Morse timing", () => {
  const manifest = JSON.parse(readFileSync(path.join(root, "audio", "manifest.json"), "utf8"));
  assert.equal(manifest.license, "CC-BY-4.0");
  assert.equal(manifest.defaultVoice, "espeak-ng");
  assert.deepEqual(
    manifest.voices.map((voice) => voice.id),
    VOICES.map((voice) => voice.id),
  );
  assert.equal(JSON.stringify(manifest).includes("bella"), false);
  assert.equal(manifest.defaults.wpm, DEFAULT_WPM);
  assert.equal(manifest.defaults.gapSeconds, DEFAULT_GAP_SECONDS);
  assert.equal(manifest.defaults.sampleRate, SAMPLE_RATE);
  assert.equal(manifest.sequences.length, 4);

  const espeak = manifest.voices.find((voice) => voice.id === "espeak-ng");
  assert.equal(espeak.engine, "eSpeak NG");
  assert.equal(espeak.engineVoice, "en-us");
  assert.equal(espeak.license, "GPL-3.0-or-later");
  assert.equal(espeak.outputLicense, "CC-BY-4.0");

  for (const voice of manifest.voices) {
    if (voice.engine === "Kokoro-82M") {
      assert.equal(voice.license, "Apache-2.0");
      assert.equal(voice.outputLicense, "CC-BY-4.0");
      assert.equal(voice.nativeSampleRate, 24000);
    }
    assert.equal(voice.characters.length, CHARACTERS.length);
    const gapSamples = Math.round(DEFAULT_GAP_SECONDS * SAMPLE_RATE);
    for (const entry of voice.characters) {
      assert.equal(entry.spoken, SPOKEN_NAMES[entry.character]);
      const spoken = readWav(entry.speech);
      assert.equal(spoken.sampleRate, SAMPLE_RATE);
      const spokenSeconds = spoken.samples.length / SAMPLE_RATE;
      assert.ok(spokenSeconds > 0.12 && spokenSeconds < 3.5, `${voice.id} ${entry.character} speech length`);
      if (voice.id !== "espeak-ng") {
        const reference = readWav(espeak.characters.find((item) => item.character === entry.character).speech);
        const ratio = rms(spoken.samples) / rms(reference.samples);
        assert.ok(ratio > 0.55 && ratio < 1.25, `${voice.id} ${entry.character} loudness ${ratio}`);
      }

      const mixed = readWav(entry.mix);
      assert.equal(mixed.sampleRate, SAMPLE_RATE);
      const morseSamples = patternUnits(entry.character) * Math.round((SAMPLE_RATE * 1.2) / DEFAULT_WPM);
      assert.ok(mixed.samples.length > morseSamples + gapSamples);
      let morseEnergy = 0;
      for (let i = 0; i < morseSamples; i += 1) morseEnergy += mixed.samples[i] ** 2;
      assert.ok(morseEnergy > 1, `${voice.id} ${entry.character} Morse energy`);
      let gapPeak = 0;
      for (let i = morseSamples; i < morseSamples + gapSamples; i += 1) {
        gapPeak = Math.max(gapPeak, Math.abs(mixed.samples[i]));
      }
      assert.equal(gapPeak, 0, `${voice.id} ${entry.character} gap`);
      let speechPeak = 0;
      for (let i = morseSamples + gapSamples; i < mixed.samples.length; i += 1) {
        speechPeak = Math.max(speechPeak, Math.abs(mixed.samples[i]));
      }
      assert.ok(speechPeak > 0.05, `${voice.id} ${entry.character} spoken name`);
    }

    assert.equal(voice.sequences.length, manifest.sequences.length);
    for (const sequence of manifest.sequences) {
      const generated = generateSequence({
        alphabet: sequence.alphabet,
        length: sequence.length,
        seed: sequence.seed,
        groupSize: sequence.groupSize,
      });
      assert.equal(generated.text, sequence.text);
      assert.equal(generated.groupedText, sequence.groupedText);
      const files = voice.sequences.find((item) => item.id === sequence.id);
      const transcript = readFileSync(path.join(root, files.transcript), "utf8");
      assert.ok(transcript.includes(sequence.groupedText));
      assert.match(transcript, /CC BY 4\.0/);
      const audio = readWav(files.file);
      assert.equal(audio.sampleRate, SAMPLE_RATE);
      assert.ok(audio.samples.length / SAMPLE_RATE > sequence.length * 0.4);
    }
  }
});
