// LaserHam’s Morse Trainer — settings and browser-only progress. MIT License, see LICENSE.

import {
  CHARACTERS,
  DEFAULT_FREQUENCY,
  DEFAULT_GAP_SECONDS,
  DEFAULT_WPM,
  KOCH_ORDER,
  normalizeCharacter,
} from "./morse.js";
import { DEFAULT_CONTINUOUS_MINUTES, isContinuousMinutes } from "./continuous.js";
import { TEST_LENGTH, emptyTest } from "./scoring.js";
import { DEFAULT_VOICE_ID, isKnownVoice } from "./voices.js";

export const STORAGE_KEY = "laserham-morse-trainer.v1";

export const LIMITS = Object.freeze({
  wpm: Object.freeze({ min: 5, max: 40 }),
  frequency: Object.freeze({ min: 400, max: 1000 }),
  gap: Object.freeze({ min: 0, max: 5 }),
  koch: Object.freeze({ min: 1, max: KOCH_ORDER.length }),
});

export const TEXT_SCALES = Object.freeze([0.875, 1, 1.125, 1.25, 1.5, 1.75, 2]);
export const SEQUENCE_LENGTHS = Object.freeze([10, 20, 40]);
const MAX_COUNT = 100000;
const MODES = Object.freeze(["listen", "practice", "test", "continuous", "letters"]);

export function defaultSettings() {
  return {
    wpm: DEFAULT_WPM,
    frequency: DEFAULT_FREQUENCY,
    gap: DEFAULT_GAP_SECONDS,
    textSizeIndex: 1,
    kochCount: 2,
    mode: "listen",
    sequenceLength: 20,
    voice: DEFAULT_VOICE_ID,
    continuousMinutes: DEFAULT_CONTINUOUS_MINUTES,
  };
}

export function defaultState() {
  return { settings: defaultSettings(), progress: {}, test: emptyTest() };
}

function clampNumber(value, min, max, fallback) {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

export function sanitizeSettings(input) {
  const fallback = defaultSettings();
  const source = input && typeof input === "object" ? input : {};
  const wpm = Math.round(clampNumber(source.wpm, LIMITS.wpm.min, LIMITS.wpm.max, fallback.wpm));
  const frequency = Math.round(
    clampNumber(source.frequency, LIMITS.frequency.min, LIMITS.frequency.max, fallback.frequency),
  );
  const gap = Math.round(clampNumber(source.gap, LIMITS.gap.min, LIMITS.gap.max, fallback.gap) * 10) / 10;
  let textSizeIndex = Math.round(clampNumber(source.textSizeIndex, 0, TEXT_SCALES.length - 1, fallback.textSizeIndex));
  if (!Number.isInteger(textSizeIndex)) textSizeIndex = fallback.textSizeIndex;
  const kochCount = Math.round(
    clampNumber(source.kochCount, LIMITS.koch.min, LIMITS.koch.max, fallback.kochCount),
  );
  const mode = MODES.includes(source.mode) ? source.mode : "listen";
  const sequenceLength = SEQUENCE_LENGTHS.includes(source.sequenceLength)
    ? source.sequenceLength
    : fallback.sequenceLength;
  const voice = isKnownVoice(source.voice) ? source.voice : fallback.voice;
  const continuousMinutes = isContinuousMinutes(source.continuousMinutes)
    ? Number(source.continuousMinutes)
    : fallback.continuousMinutes;
  return { wpm, frequency, gap, textSizeIndex, kochCount, mode, sequenceLength, voice, continuousMinutes };
}

function sanitizeCount(value) {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(number) || number < 0) return 0;
  return Math.min(MAX_COUNT, number);
}

export function sanitizeProgress(input) {
  const progress = {};
  if (!input || typeof input !== "object") return progress;
  for (const character of CHARACTERS) {
    const entry = input[character];
    if (!entry || typeof entry !== "object") continue;
    const known = sanitizeCount(entry.known);
    const missed = sanitizeCount(entry.missed);
    if (known > 0 || missed > 0) progress[character] = { known, missed };
  }
  return progress;
}

export function sanitizeTest(input) {
  const source = input && typeof input === "object" ? input : {};
  const attempts = Math.min(TEST_LENGTH, sanitizeCount(source.attempts));
  const score = Math.min(attempts, sanitizeCount(source.score));
  const finished = attempts >= TEST_LENGTH;
  return {
    score,
    attempts,
    active: source.active === true && !finished,
    finished,
  };
}

export function sanitizeState(input) {
  const source = input && typeof input === "object" ? input : {};
  return {
    settings: sanitizeSettings(source.settings),
    progress: sanitizeProgress(source.progress),
    test: sanitizeTest(source.test),
  };
}

export function recordAttempt(progress, character, knew) {
  const key = normalizeCharacter(character);
  const current = progress[key] || { known: 0, missed: 0 };
  const next = {
    known: Math.min(MAX_COUNT, current.known + (knew ? 1 : 0)),
    missed: Math.min(MAX_COUNT, current.missed + (knew ? 0 : 1)),
  };
  return { ...progress, [key]: next };
}

export function textScale(index) {
  const safe = sanitizeSettings({ textSizeIndex: index }).textSizeIndex;
  return TEXT_SCALES[safe];
}
