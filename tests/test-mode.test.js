import assert from "node:assert/strict";
import test from "node:test";
import { kochAlphabet } from "../js/morse.js";
import { sanitizeState } from "../js/progress.js";
import { TEST_LENGTH, answersMatch, emptyTest, gradeAnswer, pickTestCharacter } from "../js/scoring.js";

function apply(result) {
  return {
    score: result.score,
    attempts: result.attempts,
    active: result.active,
    finished: result.finished,
  };
}

test("a test score starts at zero and a correct answer adds one", () => {
  assert.equal(TEST_LENGTH, 50);
  const start = emptyTest();
  assert.deepEqual(start, { score: 0, attempts: 0, active: false, finished: false });
  const graded = gradeAnswer({ ...start, active: true }, "K", "K");
  assert.equal(graded.accepted, true);
  assert.equal(graded.correct, true);
  assert.equal(graded.score, 1);
  assert.equal(graded.attempts, 1);
  assert.equal(graded.finished, false);
  assert.deepEqual(start, emptyTest());
});

test("a wrong answer does not change the score and still counts as an attempt", () => {
  const first = gradeAnswer({ ...emptyTest(), active: true }, "K", "M");
  assert.equal(first.correct, false);
  assert.equal(first.score, 0);
  assert.equal(first.attempts, 1);
  const second = gradeAnswer(apply(first), "M", "M");
  assert.equal(second.score, 1);
  assert.equal(second.attempts, 2);
  const third = gradeAnswer(apply(second), "K", "R");
  assert.equal(third.score, 1);
  assert.equal(third.attempts, 3);
});

test("uppercase and lowercase letters are the same answer", () => {
  assert.equal(answersMatch("K", "k"), true);
  assert.equal(answersMatch("m", "M"), true);
  assert.equal(answersMatch("K", "m"), false);
  assert.equal(answersMatch("5", "5"), true);
  assert.equal(answersMatch("0", "O"), false);
  const graded = gradeAnswer({ ...emptyTest(), active: true }, "B", "b");
  assert.equal(graded.correct, true);
  assert.equal(graded.score, 1);
});

test("keys that are not a lesson character do not use an attempt", () => {
  const start = { ...emptyTest(), active: true };
  for (const typed of ["", " ", "#", "KK", "k m", "7.."]) {
    const graded = gradeAnswer(start, "K", typed);
    assert.equal(graded.accepted, false, typed);
    assert.equal(graded.score, 0);
    assert.equal(graded.attempts, 0);
  }
});

test("punctuation answers are accepted and must match exactly", () => {
  assert.equal(answersMatch("?", "?"), true);
  assert.equal(answersMatch(".", ","), false);
  assert.equal(answersMatch('"', '"'), true);
  assert.equal(answersMatch("'", "'"), true);
  const graded = gradeAnswer({ ...emptyTest(), active: true }, ".", ".");
  assert.equal(graded.accepted, true);
  assert.equal(graded.correct, true);
  assert.equal(graded.score, 1);
  const missed = gradeAnswer({ ...emptyTest(), active: true }, "?", "!");
  assert.equal(missed.accepted, true);
  assert.equal(missed.correct, false);
  assert.equal(missed.attempts, 1);
});

test("a test stops at 50 attempts and later answers do not change the score", () => {
  let testState = { ...emptyTest(), active: true };
  for (let i = 0; i < TEST_LENGTH; i += 1) {
    const typed = i % 2 === 0 ? "K" : "M";
    testState = apply(gradeAnswer(testState, "K", typed));
  }
  assert.equal(testState.attempts, 50);
  assert.equal(testState.score, 25);
  assert.equal(testState.finished, true);
  assert.equal(testState.active, false);
  const extra = gradeAnswer(testState, "K", "K");
  assert.equal(extra.accepted, false);
  assert.equal(extra.score, 25);
  assert.equal(extra.attempts, 50);
  assert.equal(extra.finished, true);
});

test("fifty correct answers score 50 out of 50", () => {
  let testState = { ...emptyTest(), active: true };
  for (let i = 0; i < TEST_LENGTH; i += 1) {
    testState = apply(gradeAnswer(testState, "E", "e"));
  }
  assert.equal(testState.score, 50);
  assert.equal(testState.attempts, 50);
  assert.equal(testState.finished, true);
});

test("test prompts come from the current lesson", () => {
  const alphabet = kochAlphabet(2);
  const rolls = [0, 0.49, 0.5, 0.999];
  const picks = rolls.map((roll) => pickTestCharacter(alphabet, () => roll));
  assert.deepEqual(picks, ["K", "K", "M", "M"]);
  for (let i = 0; i < 40; i += 1) {
    assert.ok(alphabet.includes(pickTestCharacter(alphabet, Math.random)));
  }
  assert.throws(() => pickTestCharacter(alphabet, () => 1), /Random/);
  assert.throws(() => pickTestCharacter([], Math.random), /empty/);
});

test("a stored test score stays inside the attempts and the 50-attempt limit", () => {
  const state = sanitizeState({
    settings: { mode: "test" },
    test: { score: 80, attempts: 90, active: true, finished: false },
  });
  assert.equal(state.settings.mode, "test");
  assert.equal(state.test.attempts, 50);
  assert.equal(state.test.score, 50);
  assert.equal(state.test.finished, true);
  assert.equal(state.test.active, false);
  const fresh = sanitizeState({});
  assert.deepEqual(fresh.test, emptyTest());
});
