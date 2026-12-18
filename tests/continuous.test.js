import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  CONTINUOUS_MINUTES,
  CONTINUOUS_NAME_PAUSE_EXTRA_SECONDS,
  DEFAULT_CONTINUOUS_MINUTES,
  advanceContinuous,
  continuousLimitLabel,
  continuousLimitMs,
  continuousPauseSeconds,
  createContinuousRun,
  formatRemaining,
  startNamePause,
} from "../js/continuous.js";
import { DEFAULT_GAP_SECONDS, SEQUENCE_TAIL_SECONDS } from "../js/morse.js";
import { defaultSettings, sanitizeSettings, sanitizeState } from "../js/progress.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("time limits are 1, 2, 5, and 10 minutes, and 2 minutes is the default", () => {
  assert.deepEqual(CONTINUOUS_MINUTES, [1, 2, 5, 10]);
  assert.equal(DEFAULT_CONTINUOUS_MINUTES, 2);
  assert.deepEqual(
    CONTINUOUS_MINUTES.map((minutes) => continuousLimitLabel(minutes)),
    ["1 minute", "2 minutes", "5 minutes", "10 minutes"],
  );
  assert.equal(continuousLimitMs(1), 60_000);
  assert.equal(continuousLimitMs(2), 120_000);
  assert.equal(continuousLimitMs(5), 300_000);
  assert.equal(continuousLimitMs(10), 600_000);
  assert.throws(() => continuousLimitMs(3), /Unsupported/);
  assert.equal(defaultSettings().continuousMinutes, 2);
  assert.equal(defaultSettings().mode, "listen");
  for (const minutes of CONTINUOUS_MINUTES) {
    const settings = sanitizeSettings({ continuousMinutes: minutes, mode: "continuous" });
    assert.equal(settings.continuousMinutes, minutes);
    assert.equal(settings.mode, "continuous");
  }
  assert.equal(sanitizeSettings({ continuousMinutes: "10" }).continuousMinutes, 10);
  assert.equal(sanitizeSettings({ continuousMinutes: 3 }).continuousMinutes, 2);
  assert.equal(sanitizeSettings({ continuousMinutes: 0 }).continuousMinutes, 2);
  assert.equal(sanitizeSettings({}).continuousMinutes, 2);
  assert.equal(sanitizeSettings({ mode: "listen" }).mode, "listen");
  assert.equal(sanitizeSettings({ mode: "practice", continuousMinutes: 5 }).mode, "practice");
  assert.equal(sanitizeSettings({ mode: "practice", continuousMinutes: 5 }).continuousMinutes, 5);
  assert.equal(sanitizeSettings({ mode: "test" }).mode, "test");
  assert.equal(sanitizeSettings({ mode: "exam" }).mode, "listen");
  const stored = sanitizeState({
    settings: { mode: "listen", voice: "af-heart", continuousMinutes: 1 },
    progress: { K: { known: 1, missed: 0 } },
  });
  assert.equal(stored.settings.mode, "listen");
  assert.equal(stored.settings.voice, "af-heart");
  assert.equal(stored.settings.continuousMinutes, 1);
  assert.deepEqual(stored.progress.K, { known: 1, missed: 0 });
});

test("the player lists Continuous Play and those four time limits", () => {
  const html = readFileSync(path.join(root, "index.html"), "utf8");
  const groupStart = html.indexOf('aria-label="Mode"');
  const group = html.slice(groupStart, html.indexOf("</div>", groupStart));
  assert.match(group, /Listen/);
  assert.match(group, /Practice/);
  assert.match(group, /Test/);
  assert.match(group, />Continuous Play</);
  assert.match(html, /<option value="1">1 minute<\/option>/);
  assert.match(html, /<option value="2" selected>2 minutes<\/option>/);
  assert.match(html, /<option value="5">5 minutes<\/option>/);
  assert.match(html, /<option value="10">10 minutes<\/option>/);
  assert.equal(html.includes(">3 minutes<"), false);
  assert.equal(html.includes(">4 minutes<"), false);
  assert.equal(html.includes(">15 minutes<"), false);
});

test("each finished character advances until the time limit, then another does not start", () => {
  const run = createContinuousRun({ minutes: 1, startedAt: 0 });
  const played = [];
  for (const at of [10_000, 20_000, 30_000, 40_000, 50_000, 59_999]) {
    const decision = advanceContinuous(run, at, () => played.push(at));
    assert.equal(decision.advance, true);
    assert.equal(decision.reason, null);
    assert.equal(run.running, true);
  }
  assert.deepEqual(played, [10_000, 20_000, 30_000, 40_000, 50_000, 59_999]);
  const atLimit = advanceContinuous(run, 60_000, () => played.push("too late"));
  assert.equal(atLimit.advance, false);
  assert.equal(atLimit.reason, "limit");
  assert.equal(run.running, false);
  const after = advanceContinuous(run, 70_000, () => played.push("after"));
  assert.equal(after.advance, false);
  assert.equal(after.reason, "limit");
  assert.deepEqual(played, [10_000, 20_000, 30_000, 40_000, 50_000, 59_999]);
});

test("a character already playing at the limit finishes and does not start the next one", () => {
  const startedAt = 5_000;
  const run = createContinuousRun({ minutes: 2, startedAt });
  const limitAt = startedAt + continuousLimitMs(2);
  assert.equal(advanceContinuous(run, limitAt - 1, () => {}).advance, true);
  assert.equal(run.limitReached(limitAt), true);
  assert.equal(run.running, true);
  assert.equal(run.remainingMs(limitAt + 4_000), 0);
  assert.equal(formatRemaining(0), "0 seconds remaining");
  let startedAnother = false;
  const finishedLate = advanceContinuous(run, limitAt + 4_000, () => {
    startedAnother = true;
  });
  assert.equal(startedAnother, false);
  assert.equal(finishedLate.advance, false);
  assert.equal(finishedLate.reason, "limit");
  assert.equal(run.running, false);
  assert.equal(advanceContinuous(run, limitAt + 8_000, () => {
    startedAnother = true;
  }).advance, false);
  assert.equal(startedAnother, false);
});

test("the pause after a spoken name is longer than the gap before that name", () => {
  assert.equal(CONTINUOUS_NAME_PAUSE_EXTRA_SECONDS, SEQUENCE_TAIL_SECONDS);
  assert.equal(CONTINUOUS_NAME_PAUSE_EXTRA_SECONDS, 0.75);
  assert.equal(continuousPauseSeconds(0), 0.75);
  assert.equal(continuousPauseSeconds(DEFAULT_GAP_SECONDS), 1.05);
  assert.equal(continuousPauseSeconds(5), 5.75);
  for (let step = 0; step <= 50; step += 1) {
    const gap = step / 10;
    const pause = continuousPauseSeconds(gap);
    assert.ok(pause > gap, `${pause} should be longer than gap ${gap}`);
    assert.equal(Math.round((pause - gap) * 1000), 750);
  }
  assert.throws(() => continuousPauseSeconds(-0.1), /Gap/);
});

test("stopping during the pause does not start the next Morse sound", () => {
  const played = [];
  const pause = startNamePause(0.3, (delayMs, run) => {
    assert.equal(delayMs, 1050);
    return run;
  }, () => played.push("next"));
  pause.cancel(() => {});
  pause.cancel(() => {});
  assert.deepEqual(played, []);
  const waiting = startNamePause(5, (delayMs, run) => {
    assert.equal(delayMs, 5750);
    run();
    return run;
  }, () => played.push("after the pause"));
  assert.equal(waiting.delayMs, 5750);
  assert.deepEqual(played, ["after the pause"]);
});

test("stopping early does not play another character", () => {
  const run = createContinuousRun({ minutes: 10, startedAt: 0 });
  const played = [];
  assert.equal(advanceContinuous(run, 15_000, () => played.push("next")).advance, true);
  assert.equal(formatRemaining(run.remainingMs(15_000)), "9 minutes 45 seconds remaining");
  const stopped = run.stopEarly();
  assert.equal(stopped.advance, false);
  assert.equal(stopped.reason, "early");
  assert.equal(run.running, false);
  assert.equal(run.limitReached(20_000), false);
  const afterStop = advanceContinuous(run, 20_000, () => played.push("after stop"));
  assert.equal(afterStop.advance, false);
  assert.equal(afterStop.reason, "early");
  assert.deepEqual(played, ["next"]);
  assert.equal(run.stopEarly().reason, "early");
});
