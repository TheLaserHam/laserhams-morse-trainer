// LaserHam’s Morse Trainer — spoken-name voices. MIT License, see LICENSE.

import { characterFileStem } from "./morse.js";

/** Pre-generated voices. eSpeak NG stays the default. Kokoro af_bella is not offered. */
export const VOICES = Object.freeze([
  Object.freeze({
    id: "espeak-ng",
    label: "eSpeak NG",
    detail: "English (America), voice en-us. The same voice this trainer started with.",
    engine: "eSpeak NG",
    engineVoice: "en-us",
    gender: "male",
    license: "GPL-3.0-or-later",
    directory: "audio/voices/espeak-ng",
  }),
  Object.freeze({
    id: "af-heart",
    label: "af_heart",
    detail: "Kokoro-82M, American English, female.",
    engine: "Kokoro-82M",
    engineVoice: "af_heart",
    gender: "female",
    license: "Apache-2.0",
    directory: "audio/voices/af-heart",
  }),
  Object.freeze({
    id: "am-michael",
    label: "am_michael",
    detail: "Kokoro-82M, American English, male.",
    engine: "Kokoro-82M",
    engineVoice: "am_michael",
    gender: "male",
    license: "Apache-2.0",
    directory: "audio/voices/am-michael",
  }),
]);

export const DEFAULT_VOICE_ID = "espeak-ng";

export function voiceById(id) {
  return VOICES.find((voice) => voice.id === id) ?? VOICES[0];
}

export function isKnownVoice(id) {
  return VOICES.some((voice) => voice.id === id);
}

export function speechFile(voiceId, character) {
  return `${voiceById(voiceId).directory}/speech/${characterFileStem(character)}.wav`;
}

export function characterFile(voiceId, character) {
  return `${voiceById(voiceId).directory}/characters/${characterFileStem(character)}.wav`;
}

export function sequenceAudioFile(voiceId, sequenceId) {
  return `${voiceById(voiceId).directory}/sequences/${sequenceId}.wav`;
}

export function sequenceTranscriptFile(voiceId, sequenceId) {
  return `${voiceById(voiceId).directory}/sequences/${sequenceId}.txt`;
}
