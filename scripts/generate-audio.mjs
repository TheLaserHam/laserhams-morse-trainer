// Generate spoken names and Morse practice files.
// The audio is licensed under CC BY 4.0. See LICENSE-AUDIO.
// Requires eSpeak NG on PATH. The timing comes from js/morse.js.

import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CHARACTERS,
  DEFAULT_FREQUENCY,
  DEFAULT_GAP_SECONDS,
  DEFAULT_WPM,
  PRACTICE_SEQUENCES,
  SAMPLE_RATE,
  SEQUENCE_END_SECONDS,
  SEQUENCE_TAIL_SECONDS,
  SPEECH_ENGINE,
  generateSequence,
  patternOf,
  spokenName,
} from "../js/morse.js";
import {
  decodePcm16Wav,
  encodePcm16Wav,
  renderNamedCharacter,
  renderNamedSequence,
  trimSilence,
} from "../js/wav.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const speechDir = path.join(root, "audio", "speech");
const characterDir = path.join(root, "audio", "characters");
const sequenceDir = path.join(root, "audio", "sequences");

const version = execFileSync(SPEECH_ENGINE.command, ["--version"], { encoding: "utf8" }).trim();
let packageVersion = "";
try {
  packageVersion = execFileSync("dpkg-query", ["-W", "-f=${Package} ${Version}", "espeak-ng"], {
    encoding: "utf8",
  }).trim();
} catch {
  packageVersion = "";
}
mkdirSync(speechDir, { recursive: true });
mkdirSync(characterDir, { recursive: true });
mkdirSync(sequenceDir, { recursive: true });

const tempDir = mkdtempSync(path.join(tmpdir(), "laserham-speech-"));
const speech = new Map();

try {
  for (const character of CHARACTERS) {
    const rawPath = path.join(tempDir, `${character}.wav`);
    execFileSync(
      SPEECH_ENGINE.command,
      [
        "-v",
        SPEECH_ENGINE.voice,
        "-s",
        String(SPEECH_ENGINE.speed),
        "-p",
        String(SPEECH_ENGINE.pitch),
        "-a",
        String(SPEECH_ENGINE.amplitude),
        "-w",
        rawPath,
        spokenName(character),
      ],
      { stdio: ["ignore", "ignore", "pipe"] },
    );
    const decoded = decodePcm16Wav(readFileSync(rawPath));
    if (decoded.sampleRate !== SAMPLE_RATE) {
      throw new Error(`eSpeak NG wrote ${decoded.sampleRate} Hz, expected ${SAMPLE_RATE}.`);
    }
    const trimmed = trimSilence(decoded.samples, decoded.sampleRate);
    const peak = trimmed.reduce((max, sample) => Math.max(max, Math.abs(sample)), 0);
    if (trimmed.length < SAMPLE_RATE * 0.15 || peak < 0.05) {
      throw new Error(`Spoken audio for ${character} looks empty.`);
    }
    const dest = path.join(speechDir, `${character}.wav`);
    writeFileSync(dest, encodePcm16Wav(trimmed, SAMPLE_RATE));
    speech.set(character, trimmed);
    process.stdout.write(`speech ${character} ${(trimmed.length / SAMPLE_RATE).toFixed(2)}s\n`);
  }
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}

const renderOptions = {
  wpm: DEFAULT_WPM,
  frequency: DEFAULT_FREQUENCY,
  gapSeconds: DEFAULT_GAP_SECONDS,
  sampleRate: SAMPLE_RATE,
};

for (const character of CHARACTERS) {
  const mixed = renderNamedCharacter({
    ...renderOptions,
    character,
    speechSamples: speech.get(character),
    tailSeconds: 0,
  });
  writeFileSync(path.join(characterDir, `${character}.wav`), encodePcm16Wav(mixed, SAMPLE_RATE));
}

const sequences = PRACTICE_SEQUENCES.map((sequence) => {
  const generated = generateSequence(sequence);
  const mixed = renderNamedSequence({
    ...renderOptions,
    characters: generated.characters,
    speechFor: (character) => speech.get(character),
    tailSeconds: SEQUENCE_TAIL_SECONDS,
    endSeconds: SEQUENCE_END_SECONDS,
  });
  const id = sequence.id;
  writeFileSync(path.join(sequenceDir, `${id}.wav`), encodePcm16Wav(mixed, SAMPLE_RATE));
  writeFileSync(path.join(sequenceDir, `${id}.txt`), transcript(sequence, generated));
  return {
    id,
    title: sequence.title,
    description: sequence.description,
    file: `audio/sequences/${id}.wav`,
    transcript: `audio/sequences/${id}.txt`,
    seed: sequence.seed,
    alphabet: [...sequence.alphabet],
    length: sequence.length,
    groupSize: sequence.groupSize,
    text: generated.text,
    groupedText: generated.groupedText,
  };
});

const manifest = {
  license: "CC-BY-4.0",
  attribution:
    "LaserHam’s Morse Trainer by TheLaserHam. Spoken names synthesized with eSpeak NG.",
  voice: {
    engine: "eSpeak NG",
    version,
    package: packageVersion,
    id: SPEECH_ENGINE.voice,
    name: SPEECH_ENGINE.name,
    voiceFile: SPEECH_ENGINE.voiceFile,
    gender: "male",
    license: SPEECH_ENGINE.license,
    arguments: [
      "-v",
      SPEECH_ENGINE.voice,
      "-s",
      String(SPEECH_ENGINE.speed),
      "-p",
      String(SPEECH_ENGINE.pitch),
      "-a",
      String(SPEECH_ENGINE.amplitude),
    ],
    spokenNames: Object.fromEntries(CHARACTERS.map((character) => [character, spokenName(character)])),
    outputLicense: "CC-BY-4.0",
  },
  defaults: {
    wpm: DEFAULT_WPM,
    frequencyHz: DEFAULT_FREQUENCY,
    gapSeconds: DEFAULT_GAP_SECONDS,
    tailSeconds: SEQUENCE_TAIL_SECONDS,
    endSeconds: SEQUENCE_END_SECONDS,
    sampleRate: SAMPLE_RATE,
  },
  characters: CHARACTERS.map((character) => ({
    character,
    pattern: patternOf(character),
    spoken: spokenName(character),
    speech: `audio/speech/${character}.wav`,
    mix: `audio/characters/${character}.wav`,
  })),
  sequences,
};

writeFileSync(path.join(root, "audio", "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
process.stdout.write(`Wrote ${CHARACTERS.length} characters and ${sequences.length} sequences.\n`);

function transcript(sequence, generated) {
  return [
    "LaserHam’s Morse Trainer",
    sequence.title,
    "",
    "Licensed under Creative Commons Attribution 4.0 International (CC BY 4.0).",
    "Attribution: “LaserHam’s Morse Trainer” by TheLaserHam, spoken with eSpeak NG.",
    "Full license: https://creativecommons.org/licenses/by/4.0/",
    "",
    `Morse: ${DEFAULT_WPM} WPM, ${DEFAULT_FREQUENCY} Hz.`,
    `Gap before the spoken name: ${DEFAULT_GAP_SECONDS} seconds.`,
    `Pause after the name: ${SEQUENCE_TAIL_SECONDS} seconds.`,
    "Groups are for reading. The audio uses the same pause after every name.",
    "",
    generated.groupedText,
    "",
  ].join("\n");
}
