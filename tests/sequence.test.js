import assert from "node:assert/strict";
import test from "node:test";
import {
  CHARACTERS,
  DIGITS,
  KOCH_ORDER,
  LETTERS,
  PRACTICE_SEQUENCES,
  PUNCTUATION,
  generateSequence,
  groupCharacters,
  hashSeed,
  kochAlphabet,
  practiceTimeline,
} from "../js/morse.js";

test("Koch lessons grow in the traditional order and start with K and M", () => {
  assert.equal(
    KOCH_ORDER.join(" "),
    "K M R S U A P T L O W I . N J E F 0 Y , V G 5 / Q 9 Z H 3 8 B ? 4 2 7 C 1 D 6 X = + - ( ) : ; ' \" @ !",
  );
  assert.deepEqual(kochAlphabet(1), ["K"]);
  assert.deepEqual(kochAlphabet(2), ["K", "M"]);
  assert.deepEqual(kochAlphabet(3), ["K", "M", "R"]);
  assert.deepEqual(kochAlphabet(13), ["K", "M", "R", "S", "U", "A", "P", "T", "L", "O", "W", "I", "."]);
  assert.equal(kochAlphabet(41).at(-1), "=");
  assert.equal(kochAlphabet(51).length, 51);
  assert.deepEqual(kochAlphabet(51), [...KOCH_ORDER]);
  assert.throws(() => kochAlphabet(0), /1 to 51/);
  assert.throws(() => kochAlphabet(52), /1 to 51/);
  assert.throws(() => kochAlphabet(2.5), /integer/);
});

test("sequence generation is seeded, stays inside the alphabet, and groups by five", () => {
  const alphabet = ["K", "M"];
  const first = generateSequence({ alphabet, length: 20, seed: "laserham-koch-start" });
  const second = generateSequence({ alphabet, length: 20, seed: "laserham-koch-start" });
  assert.deepEqual(first, second);
  assert.equal(first.text, "MKKMMMMMMKMKKMKMKKMM");
  assert.equal(first.groupedText, "MKKMM MMMMK MKKMK MKKMM");
  assert.deepEqual(first.groups, ["MKKMM", "MMMMK", "MKKMK", "MKKMM"]);
  assert.equal(first.characters.length, 20);
  assert.ok(first.characters.every((character) => alphabet.includes(character)));
  assert.deepEqual(alphabet, ["K", "M"]);

  const other = generateSequence({ alphabet, length: 20, seed: "other-seed" });
  assert.notEqual(other.text, first.text);
});

test("shipped practice sequences match the generator", () => {
  const expected = {
    "koch-start": "MKKMM MMMMK MKKMK MKKMM",
    "koch-six": "USMAM RUAUS MSRRK ASURM KSUUM UKUMS",
    letters: "VJDOA HKRTW KZGQP KNEUZ MOODH WEKJD",
    digits: "98703 21310 20528 52919",
    punctuation: ';";:" ),:@= -.=(+ +(;-;',
  };
  assert.deepEqual(
    PRACTICE_SEQUENCES.map((sequence) => sequence.id),
    ["koch-start", "koch-six", "letters", "digits", "punctuation"],
  );
  for (const sequence of PRACTICE_SEQUENCES) {
    const generated = generateSequence(sequence);
    assert.equal(generated.groupedText, expected[sequence.id]);
    assert.equal(generated.characters.length, sequence.length);
    const allowed = new Set(sequence.alphabet);
    assert.ok(generated.characters.every((character) => allowed.has(character)));
  }
  assert.deepEqual(PRACTICE_SEQUENCES[2].alphabet, [...LETTERS]);
  assert.deepEqual(PRACTICE_SEQUENCES[3].alphabet, [...DIGITS]);
  assert.deepEqual(PRACTICE_SEQUENCES[4].alphabet, [...PUNCTUATION]);
  const punctuation = generateSequence(PRACTICE_SEQUENCES[4]);
  assert.equal(punctuation.characters.length, 20);
  assert.ok(punctuation.characters.every((character) => PUNCTUATION.includes(character)));
  assert.equal(new Set(CHARACTERS).size, 51);
});

test("sequence generation rejects bad requests", () => {
  assert.throws(() => generateSequence({ alphabet: [], length: 5, seed: "x" }), /empty/);
  assert.throws(() => generateSequence({ alphabet: ["A"], length: 0, seed: "x" }), /length/);
  assert.throws(() => generateSequence({ alphabet: ["A"], length: 501, seed: "x" }), /length/);
  assert.throws(() => generateSequence({ alphabet: ["A"], length: 1.2, seed: "x" }), /length/);
  assert.throws(() => generateSequence({ alphabet: ["A", "A"], length: 2, seed: "x" }), /Duplicate/);
  assert.deepEqual(generateSequence({ alphabet: ["?"], length: 3, seed: "only-question" }).characters, ["?", "?", "?"]);
  assert.throws(() => generateSequence({ alphabet: ["#"], length: 2, seed: "x" }), /Unsupported/);
  assert.throws(() => generateSequence({ alphabet: ["A"], length: 2 }), /Seed/);
  assert.throws(() => groupCharacters(["A", "B"], 0), /Group size/);
});

test("a one-character alphabet and lowercase input still produce a sequence", () => {
  const generated = generateSequence({ alphabet: ["e"], length: 6, seed: "only-e", groupSize: 5 });
  assert.deepEqual(generated.characters, ["E", "E", "E", "E", "E", "E"]);
  assert.equal(generated.groupedText, "EEEEE E");
});

test("the seed hash is stable", () => {
  assert.equal(hashSeed("laserham-koch-start"), 1814787709);
  assert.equal(hashSeed("laserham-koch-start"), hashSeed("laserham-koch-start"));
  assert.notEqual(hashSeed("a"), hashSeed("b"));
});

test("practice timeline places the spoken name after the Morse and the gap", () => {
  const timeline = practiceTimeline(["E", "T"], {
    wpm: 20,
    gapSeconds: 0.3,
    speechSeconds: [0.5, 0.4],
    tailSeconds: 0.75,
    endSeconds: 0.2,
  });
  const [first, second] = timeline.items;
  assert.equal(first.character, "E");
  assert.ok(Math.abs(first.start) < 1e-12);
  assert.ok(Math.abs(first.speechStart - 0.36) < 1e-12);
  assert.ok(Math.abs(first.speechEnd - 0.86) < 1e-12);
  assert.ok(Math.abs(first.end - 1.61) < 1e-12);
  assert.equal(second.character, "T");
  assert.ok(Math.abs(second.start - first.end) < 1e-12);
  assert.ok(Math.abs(second.speechStart - (second.start + 0.18 + 0.3)) < 1e-9);
  assert.ok(Math.abs(timeline.duration - 2.69) < 1e-9);
});

test("practice timeline rejects mismatched or empty input", () => {
  const options = { wpm: 20, gapSeconds: 0.3, speechSeconds: [], tailSeconds: 0.75, endSeconds: 0.2 };
  assert.throws(() => practiceTimeline([], options), /at least one/);
  assert.throws(
    () => practiceTimeline(["A"], { ...options, speechSeconds: [0.2, 0.2] }),
    /match/,
  );
  assert.throws(
    () => practiceTimeline(["A"], { ...options, speechSeconds: [-1], gapSeconds: 0.3 }),
    /Speech duration/,
  );
  assert.throws(
    () => practiceTimeline(["A"], { ...options, speechSeconds: [0.2], gapSeconds: -0.1 }),
    /Gap/,
  );
});
