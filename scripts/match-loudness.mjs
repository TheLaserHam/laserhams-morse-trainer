// Set every stored voice, and the Morse mixes built from it, to the shared
// K-weighted loudness. Pronunciation is unchanged: this only applies one gain
// per voice and rebuilds the tone at the same level. MIT License, see LICENSE.

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  LOUDNESS_TARGET_LUFS,
  TONE_AMPLITUDE,
  activeLoudnessLufs,
  applyGain,
  gainForMedianLoudness,
  median,
} from "../js/loudness.js";
import {
  CHARACTERS,
  DEFAULT_FREQUENCY,
  DEFAULT_GAP_SECONDS,
  DEFAULT_WPM,
  PRACTICE_SEQUENCES,
  SAMPLE_RATE,
  SEQUENCE_END_SECONDS,
  SEQUENCE_TAIL_SECONDS,
  characterFileStem,
  generateSequence,
} from "../js/morse.js";
import { VOICES } from "../js/voices.js";
import { decodePcm16Wav, encodePcm16Wav, renderNamedCharacter, renderNamedSequence } from "../js/wav.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function loadSpeech(voice) {
  const speech = new Map();
  for (const character of CHARACTERS) {
    const decoded = decodePcm16Wav(
      readFileSync(path.join(root, voice.directory, "speech", `${characterFileStem(character)}.wav`)),
    );
    speech.set(character, decoded.samples);
  }
  return speech;
}

function summarize(label, speech) {
  const levels = CHARACTERS.map((character) => activeLoudnessLufs(speech.get(character), SAMPLE_RATE));
  const level = median(levels);
  process.stdout.write(
    `${label} median ${level.toFixed(2)} LUFS  min ${Math.min(...levels).toFixed(2)}  max ${Math.max(...levels).toFixed(2)}\n`,
  );
  return level;
}

const tone = new Float32Array(SAMPLE_RATE);
for (let i = 0; i < tone.length; i += 1) {
  tone[i] = TONE_AMPLITUDE * Math.sin((2 * Math.PI * DEFAULT_FREQUENCY * i) / SAMPLE_RATE);
}
process.stdout.write(
  `tone amplitude ${TONE_AMPLITUDE.toFixed(4)} at ${DEFAULT_FREQUENCY} Hz, ` +
    `${activeLoudnessLufs(tone, SAMPLE_RATE).toFixed(2)} LUFS, target ${LOUDNESS_TARGET_LUFS}\n`,
);

for (const voice of VOICES) {
  const before = loadSpeech(voice);
  const beforeLevel = summarize(`${voice.id} before`, before);
  const match = gainForMedianLoudness(
    CHARACTERS.map((character) => before.get(character)),
    SAMPLE_RATE,
    LOUDNESS_TARGET_LUFS,
  );
  const speech = new Map();
  for (const character of CHARACTERS) {
    const leveled = applyGain(before.get(character), match.gain);
    speech.set(character, leveled);
    writeFileSync(
      path.join(root, voice.directory, "speech", `${characterFileStem(character)}.wav`),
      encodePcm16Wav(leveled, SAMPLE_RATE),
    );
  }
  process.stdout.write(
    `${voice.id} gain ${match.gain.toFixed(4)} from ${beforeLevel.toFixed(2)} LUFS` +
      `${match.limited ? " (peak limited)" : ""}\n`,
  );
  for (const character of CHARACTERS) {
    const mixed = renderNamedCharacter({
      character,
      wpm: DEFAULT_WPM,
      frequency: DEFAULT_FREQUENCY,
      gapSeconds: DEFAULT_GAP_SECONDS,
      speechSamples: speech.get(character),
      tailSeconds: 0,
      sampleRate: SAMPLE_RATE,
    });
    writeFileSync(
      path.join(root, voice.directory, "characters", `${characterFileStem(character)}.wav`),
      encodePcm16Wav(mixed, SAMPLE_RATE),
    );
  }
  for (const sequence of PRACTICE_SEQUENCES) {
    const generated = generateSequence(sequence);
    const mixed = renderNamedSequence({
      characters: generated.characters,
      wpm: DEFAULT_WPM,
      frequency: DEFAULT_FREQUENCY,
      gapSeconds: DEFAULT_GAP_SECONDS,
      speechFor: (character) => speech.get(character),
      tailSeconds: SEQUENCE_TAIL_SECONDS,
      endSeconds: SEQUENCE_END_SECONDS,
      sampleRate: SAMPLE_RATE,
    });
    writeFileSync(
      path.join(root, voice.directory, "sequences", `${sequence.id}.wav`),
      encodePcm16Wav(mixed, SAMPLE_RATE),
    );
  }
  const stored = loadSpeech(voice);
  summarize(`${voice.id} after`, stored);
}
