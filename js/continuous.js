// LaserHam’s Morse Trainer — Continuous Play time limits. MIT License, see LICENSE.

export const CONTINUOUS_MINUTES = Object.freeze([1, 2, 5, 10]);
export const DEFAULT_CONTINUOUS_MINUTES = 2;

export function isContinuousMinutes(value) {
  const minutes = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return CONTINUOUS_MINUTES.includes(minutes);
}

export function continuousLimitLabel(minutes) {
  const value = isContinuousMinutes(minutes) ? Number(minutes) : DEFAULT_CONTINUOUS_MINUTES;
  return value === 1 ? "1 minute" : `${value} minutes`;
}

export function continuousLimitMs(minutes) {
  if (!isContinuousMinutes(minutes)) {
    throw new Error("Unsupported continuous time limit");
  }
  return Number(minutes) * 60 * 1000;
}

/**
 * Words for the countdown. The page shows this while Continuous Play is running.
 */
export function formatRemaining(milliseconds) {
  const safe = Number.isFinite(milliseconds) ? Math.max(0, Math.ceil(milliseconds / 1000)) : 0;
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  const minuteLabel = `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
  const secondLabel = `${seconds} ${seconds === 1 ? "second" : "seconds"}`;
  if (minutes === 0) return `${secondLabel} remaining`;
  if (seconds === 0) return `${minuteLabel} remaining`;
  return `${minuteLabel} ${secondLabel} remaining`;
}

/**
 * One Continuous Play run.
 * The limit is checked when a character finishes, not by cutting its audio.
 * A character that is already playing when time is up is allowed to finish.
 * The next character starts only when `advance` is true.
 */
export function createContinuousRun({ minutes = DEFAULT_CONTINUOUS_MINUTES, startedAt } = {}) {
  if (typeof startedAt !== "number" || !Number.isFinite(startedAt)) {
    throw new Error("A continuous run needs a start time");
  }
  const limitMs = continuousLimitMs(minutes);
  let running = true;
  let reason = null;

  function elapsed(at) {
    return at - startedAt;
  }

  function remainingMs(at) {
    if (!running && reason === "early") return 0;
    return Math.max(0, limitMs - elapsed(at));
  }

  function limitReached(at) {
    return elapsed(at) >= limitMs;
  }

  function characterFinished(at) {
    if (!running) return { advance: false, reason };
    if (limitReached(at)) {
      running = false;
      reason = "limit";
      return { advance: false, reason };
    }
    return { advance: true, reason: null };
  }

  function stopEarly() {
    if (!running) return { advance: false, reason };
    running = false;
    reason = "early";
    return { advance: false, reason };
  }

  return {
    get running() {
      return running;
    },
    get reason() {
      return reason;
    },
    get limitMs() {
      return limitMs;
    },
    get startedAt() {
      return startedAt;
    },
    remainingMs,
    limitReached,
    characterFinished,
    stopEarly,
  };
}

/**
 * After Morse, the gap, and the spoken name: play another character the way Next does,
 * or stop when the limit has been reached or the run was stopped early.
 * `playNext` is called only when another character should start.
 */
export function advanceContinuous(run, at, playNext) {
  const decision = run ? run.characterFinished(at) : { advance: false, reason: "early" };
  if (decision.advance) playNext();
  return decision;
}
