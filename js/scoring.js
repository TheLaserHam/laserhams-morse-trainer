// LaserHam’s Morse Trainer — 50-attempt test scoring. MIT License, see LICENSE.

import { normalizeAlphabet, normalizeCharacter } from "./morse.js";

export const TEST_LENGTH = 50;

export function emptyTest() {
  return { score: 0, attempts: 0, active: false, finished: false };
}

/**
 * Compare one typed character with the Morse prompt.
 * Letters match in either case. Punctuation must match exactly.
 * Returns null when the key is not a lesson character, so a stray key does not use up an attempt.
 */
export function answersMatch(expected, typed) {
  if (typeof typed !== "string") return null;
  const text = typed.trim();
  if ([...text].length !== 1) return null;
  try {
    return normalizeCharacter(text) === normalizeCharacter(expected);
  } catch {
    return null;
  }
}

/**
 * Score one answer. A correct character adds one. A wrong character leaves the
 * score unchanged and still counts as an attempt. Nothing is accepted after
 * TEST_LENGTH attempts. The input object is not changed.
 */
export function gradeAnswer(test, expected, typed) {
  const current = {
    score: test.score,
    attempts: test.attempts,
    active: test.active,
    finished: test.finished || test.attempts >= TEST_LENGTH,
  };
  if (current.finished || current.attempts >= TEST_LENGTH) {
    return { ...current, finished: true, active: false, accepted: false, correct: false };
  }
  const matched = answersMatch(expected, typed);
  if (matched === null) {
    return { ...current, accepted: false, correct: false };
  }
  const score = current.score + (matched ? 1 : 0);
  const attempts = current.attempts + 1;
  const finished = attempts >= TEST_LENGTH;
  return {
    score,
    attempts,
    active: !finished,
    finished,
    accepted: true,
    correct: matched,
  };
}

/** Pick the next prompt from the current Koch lesson. Repeats are allowed. */
export function pickTestCharacter(alphabet, random) {
  const letters = normalizeAlphabet(alphabet);
  const roll = random();
  if (typeof roll !== "number" || !Number.isFinite(roll) || roll < 0 || roll >= 1) {
    throw new Error("Random source must return a number from 0 up to, but not including, 1");
  }
  const index = Math.floor(roll * letters.length);
  return letters[Math.min(index, letters.length - 1)];
}
