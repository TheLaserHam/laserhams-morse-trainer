import assert from "node:assert/strict";
import test from "node:test";
import {
  defaultState,
  recordAttempt,
  sanitizeSettings,
  sanitizeState,
  textScale,
} from "../js/progress.js";

test("defaults start at a short gap, 20 WPM, and the first Koch pair", () => {
  const settings = defaultState().settings;
  assert.equal(settings.wpm, 20);
  assert.equal(settings.frequency, 600);
  assert.equal(settings.gap, 0.3);
  assert.equal(settings.kochCount, 2);
  assert.equal(settings.mode, "listen");
  assert.equal(settings.textSizeIndex, 1);
  assert.equal(textScale(1), 1);
});

test("settings from storage are clamped into the supported range", () => {
  const settings = sanitizeSettings({
    wpm: 99,
    frequency: 50,
    gap: 0.34,
    textSizeIndex: 20,
    kochCount: 0,
    mode: "exam",
    sequenceLength: 15,
  });
  assert.equal(settings.wpm, 40);
  assert.equal(settings.frequency, 400);
  assert.equal(settings.gap, 0.3);
  assert.equal(settings.textSizeIndex, 6);
  assert.equal(settings.kochCount, 1);
  assert.equal(settings.mode, "listen");
  assert.equal(settings.sequenceLength, 20);
  assert.deepEqual(sanitizeSettings(null), defaultState().settings);
});

test("progress ignores unknown characters and counts only real attempts", () => {
  const cleaned = sanitizeState({
    settings: { mode: "practice", gap: 1.04, sequenceLength: 40 },
    progress: {
      K: { known: 2, missed: 1 },
      Q: { known: -3, missed: 1.5 },
      "?": { known: 4, missed: 4 },
      "#": { known: 4, missed: 4 },
      7: { known: 1, missed: 0 },
    },
  });
  assert.equal(cleaned.settings.mode, "practice");
  assert.equal(cleaned.settings.gap, 1);
  assert.equal(cleaned.settings.sequenceLength, 40);
  assert.deepEqual(cleaned.progress.K, { known: 2, missed: 1 });
  assert.deepEqual(cleaned.progress[7], { known: 1, missed: 0 });
  assert.deepEqual(cleaned.progress["?"], { known: 4, missed: 4 });
  assert.equal(cleaned.progress.Q, undefined);
  assert.equal(cleaned.progress["#"], undefined);
});

test("lesson size accepts 1 to 51 characters and keeps the stored key", () => {
  assert.equal(sanitizeSettings({ kochCount: 51 }).kochCount, 51);
  assert.equal(sanitizeSettings({ kochCount: 52 }).kochCount, 51);
  assert.equal(sanitizeSettings({ kochCount: 36 }).kochCount, 36);
});

test("recording an attempt does not change the previous progress object", () => {
  const before = { K: { known: 1, missed: 0 } };
  const known = recordAttempt(before, "k", true);
  const missed = recordAttempt(known, "M", false);
  assert.deepEqual(before, { K: { known: 1, missed: 0 } });
  assert.deepEqual(known.K, { known: 2, missed: 0 });
  assert.deepEqual(missed.M, { known: 0, missed: 1 });
  assert.deepEqual(recordAttempt(before, "?", true)["?"], { known: 1, missed: 0 });
  assert.throws(() => recordAttempt(before, "#", true), /Unsupported/);
});
