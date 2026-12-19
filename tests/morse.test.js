import assert from "node:assert/strict";
import test from "node:test";
import {
  CHARACTERS,
  DIGITS,
  FILE_STEMS,
  KOCH_ORDER,
  LETTERS,
  MORSE,
  PUNCTUATION,
  SPOKEN_NAMES,
  characterFileStem,
  espeakSpokenText,
  kokoroSpokenText,
  eventSamples,
  morseDurationSeconds,
  morseEvents,
  patternMarks,
  patternUnits,
  patternWords,
  totalUnits,
  unitMilliseconds,
  unitSeconds,
} from "../js/morse.js";

const PATTERNS = {
  A: [".-", 5],
  B: ["-...", 9],
  C: ["-.-.", 11],
  D: ["-..", 7],
  E: [".", 1],
  F: ["..-.", 9],
  G: ["--.", 9],
  H: ["....", 7],
  I: ["..", 3],
  J: [".---", 13],
  K: ["-.-", 9],
  L: [".-..", 9],
  M: ["--", 7],
  N: ["-.", 5],
  O: ["---", 11],
  P: [".--.", 11],
  Q: ["--.-", 13],
  R: [".-.", 7],
  S: ["...", 5],
  T: ["-", 3],
  U: ["..-", 7],
  V: ["...-", 9],
  W: [".--", 9],
  X: ["-..-", 11],
  Y: ["-.--", 13],
  Z: ["--..", 11],
  0: ["-----", 19],
  1: [".----", 17],
  2: ["..---", 15],
  3: ["...--", 13],
  4: ["....-", 11],
  5: [".....", 9],
  6: ["-....", 11],
  7: ["--...", 13],
  8: ["---..", 15],
  9: ["----.", 17],
  ".": [".-.-.-", 17],
  ",": ["--..--", 19],
  "?": ["..--..", 15],
  "/": ["-..-.", 13],
  "=": ["-...-", 13],
  "+": [".-.-.", 13],
  "-": ["-....-", 15],
  "(": ["-.--.", 15],
  ")": ["-.--.-", 19],
  ":": ["---...", 17],
  ";": ["-.-.-.", 17],
  "'": [".----.", 19],
  '"': [".-..-.", 15],
  "@": [".--.-.", 17],
  "!": ["-.-.--", 19],
};

function unitsFromPattern(pattern) {
  let units = 0;
  for (let i = 0; i < pattern.length; i += 1) {
    if (i > 0) units += 1;
    units += pattern[i] === "." ? 1 : 3;
  }
  return units;
}

test("every letter, digit, and punctuation mark has the International Morse pattern and unit length", () => {
  assert.deepEqual(Object.keys(PATTERNS).sort(), [...CHARACTERS].sort());
  for (const [character, [pattern, units]] of Object.entries(PATTERNS)) {
    assert.equal(MORSE[character], pattern);
    assert.equal(unitsFromPattern(pattern), units);
    assert.equal(patternUnits(character), units);
    if (/[A-Z]/.test(character)) assert.equal(patternUnits(character.toLowerCase()), units);
  }
});

test("dit is 1 unit, dah is 3, and the gap inside a character is 1", () => {
  assert.deepEqual(
    morseEvents("C").map((item) => [item.kind, item.units]),
    [
      ["dah", 3],
      ["element-gap", 1],
      ["dit", 1],
      ["element-gap", 1],
      ["dah", 3],
      ["element-gap", 1],
      ["dit", 1],
    ],
  );
  assert.deepEqual(morseEvents("E"), [{ kind: "dit", units: 1 }]);
  assert.deepEqual(morseEvents("T"), [{ kind: "dah", units: 3 }]);
});

test("gaps between characters are 3 units and word gaps are 7, including a trailing word space", () => {
  assert.equal(totalUnits("PARIS "), 50);
  assert.equal(totalUnits("paris "), 50);
  assert.equal(totalUnits("PARIS"), 43);
  assert.equal(totalUnits("AB"), 17);
  assert.equal(totalUnits("A B"), 21);
  assert.equal(totalUnits("A  B"), 21);
  assert.equal(totalUnits(" E"), 1);
  assert.equal(totalUnits("SOS"), 27);
  assert.equal(totalUnits(""), 0);
  assert.equal(totalUnits("   "), 0);

  const paris = morseEvents("PARIS ");
  assert.equal(paris.filter((item) => item.kind === "char-gap").length, 4);
  assert.equal(paris.filter((item) => item.kind === "word-gap").length, 1);
  assert.equal(paris.at(-1).kind, "word-gap");
  assert.equal(paris.at(-1).units, 7);
  assert.equal(morseEvents("AB").some((item) => item.kind === "word-gap"), false);
});

test("words per minute use the PARIS standard of 50 units", () => {
  assert.ok(Math.abs(unitSeconds(1) - 1.2) < 1e-12);
  assert.ok(Math.abs(unitSeconds(20) - 0.06) < 1e-12);
  assert.ok(Math.abs(unitMilliseconds(20) - 60) < 1e-9);
  assert.ok(Math.abs(unitMilliseconds(15) - 80) < 1e-9);
  assert.ok(Math.abs(morseDurationSeconds("PARIS ", 20) - 3) < 1e-9);
  assert.ok(Math.abs(morseDurationSeconds("PARIS ", 1) - 60) < 1e-9);
  assert.ok(Math.abs(morseDurationSeconds("E", 20) - 0.06) < 1e-12);
  assert.equal(eventSamples(1, 20, 22050), 1323);
  assert.equal(eventSamples(50, 20, 22050), 66150);
  assert.equal(eventSamples(1, 15, 22050), 1764);
});

test("timing rejects bad input", () => {
  assert.equal(totalUnits("A?"), 5 + 3 + 15);
  assert.throws(() => morseEvents("A#"), /Unsupported character/);
  assert.throws(() => morseEvents(null), /string/);
  assert.throws(() => unitSeconds(0), /positive/);
  assert.throws(() => unitSeconds(-5), /positive/);
  assert.throws(() => unitSeconds(Number.NaN), /positive/);
  assert.throws(() => unitSeconds(Number.POSITIVE_INFINITY), /positive/);
  assert.throws(() => eventSamples(1.5, 20, 22050), /integer/);
});

test("pattern text uses dit and dah names", () => {
  assert.equal(patternMarks("K"), "− · −");
  assert.equal(patternWords("K"), "dah dit dah");
  assert.equal(patternWords("e"), "dit");
});

test("spoken names cover every character once", () => {
  assert.deepEqual(Object.keys(SPOKEN_NAMES).sort(), [...CHARACTERS].sort());
  for (const name of Object.values(SPOKEN_NAMES)) {
    assert.match(name, /^[a-z]+(?:[ -][a-z]+)*$/);
  }
  assert.equal(SPOKEN_NAMES.Z, "zee");
  assert.equal(SPOKEN_NAMES[0], "zero");
  assert.equal(SPOKEN_NAMES.R, "are");
  assert.equal(kokoroSpokenText("am_michael", "R"), "ar");
  assert.equal(kokoroSpokenText("am_michael", "r"), "ar");
  assert.equal(kokoroSpokenText("af_heart", "R"), "are");
  assert.equal(kokoroSpokenText("am_michael", "K"), "kay");
  assert.equal(kokoroSpokenText("af_heart", "K"), "[kay](/keɪ/)");
  assert.equal(kokoroSpokenText("af_heart", "k"), "[kay](/keɪ/)");
  assert.equal(kokoroSpokenText("af_heart", "A"), "[ay](/ˈeɪ/)");
  assert.equal(kokoroSpokenText("af_heart", "a"), "[ay](/ˈeɪ/)");
  assert.equal(kokoroSpokenText("am_michael", "A"), "[ay](/ˈeɪ/)");
  assert.equal(kokoroSpokenText("am_michael", "a"), "[ay](/ˈeɪ/)");
  assert.equal(kokoroSpokenText("af_heart", "I"), "eye");
  assert.equal(kokoroSpokenText("af_heart", "H"), "aitch, okay");
  assert.equal(kokoroSpokenText("af_heart", "h"), "aitch, okay");
  assert.equal(kokoroSpokenText("am_michael", "H"), "[aitch](/ˈeɪʧ/)");
  assert.equal(kokoroSpokenText("am_michael", "h"), "[aitch](/ˈeɪʧ/)");
  assert.equal(kokoroSpokenText("am_michael", "I"), "[eye](/ˈaɪ/)");
  assert.equal(kokoroSpokenText("am_michael", "E"), "letter E");
  assert.equal(kokoroSpokenText("am_michael", "O"), "[oh](/oʊ/)");
  assert.equal(kokoroSpokenText("am_michael", "o"), "[oh](/oʊ/)");
  assert.equal(kokoroSpokenText("af_heart", "6"), "6.");
  assert.equal(kokoroSpokenText("af_heart", "9"), "9.");
  assert.equal(kokoroSpokenText("am_michael", "6"), "number six");
  assert.equal(kokoroSpokenText("am_michael", "9"), "nine");
  assert.equal(kokoroSpokenText("am_michael", "@"), "[at](/ˈæt/), [sign](/saɪn/)");
  assert.equal(kokoroSpokenText("af_heart", "@"), "at sign");
  assert.equal(SPOKEN_NAMES["@"], "at sign");
  assert.equal(kokoroSpokenText("af_heart", "E"), "ee");
  assert.equal(kokoroSpokenText("af_heart", "O"), "oh");
  assert.equal(espeakSpokenText("H"), "aitch");
  assert.equal(espeakSpokenText("6"), "six");
  assert.equal(espeakSpokenText("9"), "nine");
  assert.equal(SPOKEN_NAMES.H, "aitch");
  assert.equal(SPOKEN_NAMES[6], "six");
  assert.equal(SPOKEN_NAMES[9], "nine");
  assert.equal(SPOKEN_NAMES.K, "kay");
  assert.equal(SPOKEN_NAMES.A, "ay");
  assert.equal(espeakSpokenText("A"), "eigh");
  assert.equal(espeakSpokenText("a"), "eigh");
  assert.equal(espeakSpokenText("I"), "eye");
  assert.equal(espeakSpokenText("K"), "kay");
});

test("the character set is A to Z, 0 to 9, and 15 ITU punctuation marks", () => {
  assert.equal(LETTERS.length, 26);
  assert.equal(DIGITS.length, 10);
  assert.equal(PUNCTUATION.length, 15);
  assert.equal(CHARACTERS.length, 51);
  assert.deepEqual([...KOCH_ORDER].sort(), [...CHARACTERS].sort());
  assert.deepEqual([...PUNCTUATION], [".", ",", "?", "/", "=", "+", "-", "(", ")", ":", ";", "'", '"', "@", "!"]);
});

test("punctuation uses URL-safe file stems and keeps letter and digit filenames", () => {
  assert.equal(characterFileStem("A"), "A");
  assert.equal(characterFileStem("0"), "0");
  assert.equal(characterFileStem("."), "period");
  assert.equal(characterFileStem("?"), "question");
  assert.equal(characterFileStem('"'), "quote");
  assert.equal(characterFileStem("("), "open-paren");
  for (const character of PUNCTUATION) {
    const stem = characterFileStem(character);
    assert.equal(stem, FILE_STEMS[character]);
    assert.match(stem, /^[a-z]+(?:-[a-z]+)?$/);
    assert.equal(stem.includes("."), false);
  }
  assert.equal(SPOKEN_NAMES["."], "period");
  assert.equal(SPOKEN_NAMES["?"], "question mark");
  assert.equal(SPOKEN_NAMES['"'], "quotation mark");
  assert.equal(SPOKEN_NAMES["@"], "at sign");
  assert.equal(SPOKEN_NAMES["!"], "exclamation mark");
});
