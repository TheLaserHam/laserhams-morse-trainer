// LaserHam’s Morse Trainer — timing, Koch order, and practice sequences.
// MIT License, see LICENSE.

/** International Morse for A–Z, 0–9, and ITU-R M.1677 punctuation. */
export const MORSE = Object.freeze({
  A: ".-",
  B: "-...",
  C: "-.-.",
  D: "-..",
  E: ".",
  F: "..-.",
  G: "--.",
  H: "....",
  I: "..",
  J: ".---",
  K: "-.-",
  L: ".-..",
  M: "--",
  N: "-.",
  O: "---",
  P: ".--.",
  Q: "--.-",
  R: ".-.",
  S: "...",
  T: "-",
  U: "..-",
  V: "...-",
  W: ".--",
  X: "-..-",
  Y: "-.--",
  Z: "--..",
  0: "-----",
  1: ".----",
  2: "..---",
  3: "...--",
  4: "....-",
  5: ".....",
  6: "-....",
  7: "--...",
  8: "---..",
  9: "----.",
  ".": ".-.-.-",
  ",": "--..--",
  "?": "..--..",
  "/": "-..-.",
  "=": "-...-",
  "+": ".-.-.",
  "-": "-....-",
  "(": "-.--.",
  ")": "-.--.-",
  ":": "---...",
  ";": "-.-.-.",
  "'": ".----.",
  '"': ".-..-.",
  "@": ".--.-.",
  "!": "-.-.--",
});

/** General American names, written so a speech synthesizer says the character. */
export const SPOKEN_NAMES = Object.freeze({
  A: "ay",
  B: "bee",
  C: "see",
  D: "dee",
  E: "ee",
  F: "ef",
  G: "jee",
  H: "aitch",
  I: "eye",
  J: "jay",
  K: "kay",
  L: "ell",
  M: "em",
  N: "en",
  O: "oh",
  P: "pee",
  Q: "cue",
  R: "are",
  S: "ess",
  T: "tee",
  U: "you",
  V: "vee",
  W: "double-you",
  X: "ex",
  Y: "why",
  Z: "zee",
  0: "zero",
  1: "one",
  2: "two",
  3: "three",
  4: "four",
  5: "five",
  6: "six",
  7: "seven",
  8: "eight",
  9: "nine",
  ".": "period",
  ",": "comma",
  "?": "question mark",
  "/": "slash",
  "=": "equals",
  "+": "plus",
  "-": "hyphen",
  "(": "open parenthesis",
  ")": "close parenthesis",
  ":": "colon",
  ";": "semicolon",
  "'": "apostrophe",
  '"': "quotation mark",
  "@": "at sign",
  "!": "exclamation mark",
});

/**
 * URL-safe file stems. Letters and digits keep A.wav–Z.wav and 0.wav–9.wav.
 * Punctuation uses lowercase slugs so names stay free of extra dots.
 */
export const FILE_STEMS = Object.freeze({
  ".": "period",
  ",": "comma",
  "?": "question",
  "/": "slash",
  "=": "equals",
  "+": "plus",
  "-": "hyphen",
  "(": "open-paren",
  ")": "close-paren",
  ":": "colon",
  ";": "semicolon",
  "'": "apostrophe",
  '"': "quote",
  "@": "at",
  "!": "exclamation",
});

export const LETTERS = Object.freeze("ABCDEFGHIJKLMNOPQRSTUVWXYZ".split(""));
export const DIGITS = Object.freeze("0123456789".split(""));
export const PUNCTUATION = Object.freeze([".", ",", "?", "/", "=", "+", "-", "(", ")", ":", ";", "'", '"', "@", "!"]);
export const CHARACTERS = Object.freeze([...LETTERS, ...DIGITS, ...PUNCTUATION]);

/**
 * Traditional Koch order, including the five classic Koch punctuation marks,
 * then the remaining ten ITU punctuation characters.
 * The lesson starts with the first two characters and grows one character at a time.
 */
export const KOCH_ORDER = Object.freeze([
  "K",
  "M",
  "R",
  "S",
  "U",
  "A",
  "P",
  "T",
  "L",
  "O",
  "W",
  "I",
  ".",
  "N",
  "J",
  "E",
  "F",
  "0",
  "Y",
  ",",
  "V",
  "G",
  "5",
  "/",
  "Q",
  "9",
  "Z",
  "H",
  "3",
  "8",
  "B",
  "?",
  "4",
  "2",
  "7",
  "C",
  "1",
  "D",
  "6",
  "X",
  "=",
  "+",
  "-",
  "(",
  ")",
  ":",
  ";",
  "'",
  '"',
  "@",
  "!",
]);

export const DEFAULT_WPM = 20;
export const DEFAULT_FREQUENCY = 600;
export const DEFAULT_GAP_SECONDS = 0.3;
export const SEQUENCE_TAIL_SECONDS = 0.75;
export const SEQUENCE_END_SECONDS = 0.2;
export const SAMPLE_RATE = 22050;
export const MAX_SEQUENCE_LENGTH = 500;

/** eSpeak NG voice used for every spoken name. See README and LICENSE-AUDIO. */
export const SPEECH_ENGINE = Object.freeze({
  command: "espeak-ng",
  voice: "en-us",
  speed: 145,
  pitch: 42,
  amplitude: 110,
  name: "English (America)",
  voiceFile: "gmw/en-US",
  license: "GPL-3.0-or-later",
});

const EVENT_UNITS = Object.freeze({
  dit: 1,
  dah: 3,
  "element-gap": 1,
  "char-gap": 3,
  "word-gap": 7,
});

export function normalizeCharacter(character) {
  if (typeof character !== "string" || character.length !== 1) {
    throw new Error(`Unsupported character: ${JSON.stringify(character)}`);
  }
  if (Object.prototype.hasOwnProperty.call(MORSE, character)) return character;
  const upper = character.toUpperCase();
  if (upper !== character && Object.prototype.hasOwnProperty.call(MORSE, upper)) return upper;
  throw new Error(`Unsupported character: ${JSON.stringify(character)}`);
}

export function characterFileStem(character) {
  const key = normalizeCharacter(character);
  return FILE_STEMS[key] ?? key;
}

export function characterKind(character) {
  const key = normalizeCharacter(character);
  if (DIGITS.includes(key)) return "digit";
  if (PUNCTUATION.includes(key)) return "punctuation";
  return "letter";
}

export function characterKindLabel(character) {
  const kind = characterKind(character);
  if (kind === "digit") return "Digit";
  if (kind === "punctuation") return "Punctuation";
  return "Letter";
}

export function spokenName(character) {
  const key = normalizeCharacter(character);
  return SPOKEN_NAMES[key];
}

/**
 * Kokoro text when a voice should not use the shared spelling.
 * am_michael says "are" as unstressed ɑɹ, with a dark start. "ar" is the stressed ˈɑɹ.
 * am_michael says "ay" as ˈI, the same sound as "eye". [ay](/ˈeɪ/) is the stressed ˈeɪ George chose, the same input as af_heart's A.
 * am_michael's H is [aitch](/ˈeɪʧ/), I is [eye](/ˈaɪ/), and O is [oh](/oʊ/). E and 6 use "letter E" and "number six", then a cut.
 * am_michael's @ is [at](/ˈæt/), [sign](/saɪn/), the Candidate 4 reading George chose.
 * af_heart says "kay" as kˈA, with a burst George heard as "tay". [kay](/keɪ/) is keɪ with no stress mark.
 * af_heart says "ay" as ˈI, the same sound as "eye". [ay](/ˈeɪ/) is the stressed ˈeɪ George chose.
 * af_heart says "aitch" with an extra syllable. "aitch, okay" is the reading George chose, then trimmed.
 * af_heart says "six" and "nine" with a trailing sound. "6." and "9." are the readings George chose.
 * eSpeak NG reads "ay" as ˈaɪ, the same sound as "eye". The spelling "eigh" is the ˈeɪ George chose.
 * Each override is one character of one voice.
 */
export const KOKORO_SPOKEN_OVERRIDES = Object.freeze({
  am_michael: Object.freeze({
    A: "[ay](/ˈeɪ/)",
    E: "letter E",
    H: "[aitch](/ˈeɪʧ/)",
    I: "[eye](/ˈaɪ/)",
    O: "[oh](/oʊ/)",
    R: "ar",
    6: "number six",
    "@": "[at](/ˈæt/), [sign](/saɪn/)",
  }),
  af_heart: Object.freeze({
    A: "[ay](/ˈeɪ/)",
    H: "aitch, okay",
    K: "[kay](/keɪ/)",
    6: "6.",
    9: "9.",
  }),
});

/** eSpeak NG text when it should not use the shared spelling. */
export const ESPEAK_SPOKEN_OVERRIDES = Object.freeze({
  A: "eigh",
});

export function espeakSpokenText(character) {
  const key = normalizeCharacter(character);
  if (Object.prototype.hasOwnProperty.call(ESPEAK_SPOKEN_OVERRIDES, key)) return ESPEAK_SPOKEN_OVERRIDES[key];
  return SPOKEN_NAMES[key];
}

export function kokoroSpokenText(engineVoice, character) {
  const key = normalizeCharacter(character);
  const overrides = KOKORO_SPOKEN_OVERRIDES[engineVoice];
  if (overrides && Object.prototype.hasOwnProperty.call(overrides, key)) return overrides[key];
  return SPOKEN_NAMES[key];
}

export function patternOf(character) {
  return MORSE[normalizeCharacter(character)];
}

/** Visual dit/dah, for example "− · −". */
export function patternMarks(character) {
  return [...patternOf(character)].map((symbol) => (symbol === "." ? "·" : "−")).join(" ");
}

/** Spoken element names, for example "dah dit dah". */
export function patternWords(character) {
  return [...patternOf(character)].map((symbol) => (symbol === "." ? "dit" : "dah")).join(" ");
}

/**
 * Morse events for text. Letters are case-insensitive. Digits and punctuation stay as typed.
 * A space is a word gap of 7 units and replaces the 3-unit gap between characters.
 * A trailing space counts, so "PARIS " is the 50-unit reference word.
 * There is no extra gap after the final character when the text does not end in a space.
 */
export function morseEvents(text) {
  if (typeof text !== "string") {
    throw new Error("Morse text must be a string");
  }
  const events = [];
  let pending = null;
  for (const raw of text) {
    if (raw === " ") {
      if (pending !== null) pending = "word";
      continue;
    }
    const character = normalizeCharacter(raw);
    if (pending === "word") events.push(event("word-gap"));
    else if (pending === "char") events.push(event("char-gap"));
    const pattern = MORSE[character];
    for (let i = 0; i < pattern.length; i += 1) {
      if (i > 0) events.push(event("element-gap"));
      events.push(event(pattern[i] === "." ? "dit" : "dah"));
    }
    pending = "char";
  }
  if (pending === "word") events.push(event("word-gap"));
  return events;
}

function event(kind) {
  return { kind, units: EVENT_UNITS[kind] };
}

export function totalUnits(text) {
  return morseEvents(text).reduce((sum, item) => sum + item.units, 0);
}

/** Pattern length only: tones plus the gaps inside the character. */
export function patternUnits(character) {
  return totalUnits(normalizeCharacter(character));
}

/**
 * Length of one unit in seconds. PARIS, including the word space, is 50 units
 * and one word, so a unit is 1.2 / WPM seconds (60 / 50).
 */
export function unitSeconds(wpm) {
  if (typeof wpm !== "number" || !Number.isFinite(wpm) || wpm <= 0) {
    throw new Error("Words per minute must be a positive finite number");
  }
  return 1.2 / wpm;
}

export function unitMilliseconds(wpm) {
  return unitSeconds(wpm) * 1000;
}

export function morseDurationSeconds(text, wpm) {
  return totalUnits(text) * unitSeconds(wpm);
}

export function eventSamples(units, wpm, sampleRate) {
  if (!Number.isInteger(units) || units < 0) {
    throw new Error("Units must be a non-negative integer");
  }
  assertSampleRate(sampleRate);
  return Math.round(units * sampleRate * unitSeconds(wpm));
}

export function kochAlphabet(count) {
  if (!Number.isInteger(count) || count < 1 || count > KOCH_ORDER.length) {
    throw new Error(`Koch lesson size must be an integer from 1 to ${KOCH_ORDER.length}`);
  }
  return KOCH_ORDER.slice(0, count);
}

export function normalizeAlphabet(alphabet) {
  if (!Array.isArray(alphabet) || alphabet.length === 0) {
    throw new Error("Alphabet must not be empty");
  }
  const seen = new Set();
  const normalized = [];
  for (const character of alphabet) {
    const key = normalizeCharacter(character);
    if (seen.has(key)) throw new Error(`Duplicate alphabet character: ${key}`);
    seen.add(key);
    normalized.push(key);
  }
  return normalized;
}

export function hashSeed(seed) {
  const text = String(seed);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Deterministic 32-bit PRNG. Returns a number in [0, 1). */
export function mulberry32(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export function groupCharacters(characters, groupSize) {
  if (!Number.isInteger(groupSize) || groupSize < 1) {
    throw new Error("Group size must be a positive integer");
  }
  const groups = [];
  for (let i = 0; i < characters.length; i += groupSize) {
    groups.push(characters.slice(i, i + groupSize).join(""));
  }
  return groups;
}

/**
 * Build a practice sequence. The same seed and alphabet always produce the
 * same characters. Repeats are allowed, which matters for a two-character lesson.
 */
export function generateSequence({ alphabet, length, seed, groupSize = 5 }) {
  const letters = normalizeAlphabet(alphabet);
  if (!Number.isInteger(length) || length < 1 || length > MAX_SEQUENCE_LENGTH) {
    throw new Error(`Sequence length must be an integer from 1 to ${MAX_SEQUENCE_LENGTH}`);
  }
  if (seed === undefined || seed === null) throw new Error("Seed is required");
  const random = mulberry32(hashSeed(seed));
  const characters = [];
  for (let i = 0; i < length; i += 1) {
    const index = Math.floor(random() * letters.length);
    characters.push(letters[index]);
  }
  const groups = groupCharacters(characters, groupSize);
  return {
    characters,
    text: characters.join(""),
    groups,
    groupedText: groups.join(" "),
  };
}

/**
 * Schedule for Morse, then a gap, then the spoken name, for each character.
 * Times are seconds from the start of the sequence.
 */
export function practiceTimeline(characters, { wpm, gapSeconds, speechSeconds, tailSeconds, endSeconds }) {
  if (!Array.isArray(characters) || characters.length === 0) {
    throw new Error("Timeline needs at least one character");
  }
  if (!Array.isArray(speechSeconds) || speechSeconds.length !== characters.length) {
    throw new Error("Speech durations must match the characters");
  }
  assertGap(gapSeconds);
  assertPause(tailSeconds, "Tail");
  assertPause(endSeconds, "Ending pause");
  const unit = unitSeconds(wpm);
  const items = [];
  let cursor = 0;
  characters.forEach((character, index) => {
    const key = normalizeCharacter(character);
    const speech = speechSeconds[index];
    if (typeof speech !== "number" || !Number.isFinite(speech) || speech < 0) {
      throw new Error("Speech duration must be a non-negative finite number");
    }
    const morse = totalUnits(key) * unit;
    const start = cursor;
    const speechStart = start + morse + gapSeconds;
    const speechEnd = speechStart + speech;
    const pause = index === characters.length - 1 ? endSeconds : tailSeconds;
    const end = speechEnd + pause;
    items.push({ character: key, index, start, speechStart, speechEnd, end });
    cursor = end;
  });
  return { items, duration: cursor };
}

export function assertGap(gapSeconds) {
  if (typeof gapSeconds !== "number" || !Number.isFinite(gapSeconds) || gapSeconds < 0) {
    throw new Error("Gap must be a non-negative finite number of seconds");
  }
}

function assertPause(value, label) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new Error(`${label} must be a non-negative finite number of seconds`);
  }
}

export function assertSampleRate(sampleRate) {
  if (!Number.isInteger(sampleRate) || sampleRate < 8000 || sampleRate > 96000) {
    throw new Error("Sample rate must be an integer from 8000 to 96000");
  }
}

export const PRACTICE_SEQUENCES = Object.freeze([
  Object.freeze({
    id: "koch-start",
    title: "Koch start: K and M",
    description: "Random groups using only the first two Koch characters.",
    alphabet: Object.freeze(kochAlphabet(2)),
    length: 20,
    seed: "laserham-koch-start",
    groupSize: 5,
  }),
  Object.freeze({
    id: "koch-six",
    title: "First six Koch characters",
    description: "K, M, R, S, U, and A.",
    alphabet: Object.freeze(kochAlphabet(6)),
    length: 30,
    seed: "laserham-koch-six",
    groupSize: 5,
  }),
  Object.freeze({
    id: "letters",
    title: "Letters A to Z",
    description: "Random groups from the full alphabet.",
    alphabet: LETTERS,
    length: 30,
    seed: "laserham-letters",
    groupSize: 5,
  }),
  Object.freeze({
    id: "digits",
    title: "Digits 0 to 9",
    description: "Random groups from the digits.",
    alphabet: DIGITS,
    length: 20,
    seed: "laserham-digits",
    groupSize: 5,
  }),
  Object.freeze({
    id: "punctuation",
    title: "Punctuation",
    description: "Random groups from the 15 ITU punctuation characters.",
    alphabet: PUNCTUATION,
    length: 20,
    seed: "laserham-punctuation",
    groupSize: 5,
  }),
]);
