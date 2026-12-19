import assert from "node:assert/strict";
import test from "node:test";
import { SAMPLE_RATE } from "../js/morse.js";
import { AM_MICHAEL_TRIM_LEAD_MS, AM_MICHAEL_TRIM_TAIL_MS, AM_MICHAEL_TRIMS, amMichaelPostTrim } from "../js/am-michael-trim.js";

function roundHalfEven(value) {
  const floor = Math.floor(value);
  const fraction = value - floor;
  if (fraction > 0.5) return floor + 1;
  if (fraction < 0.5) return floor;
  return floor % 2 === 0 ? floor : floor + 1;
}

function tone(seconds) {
  const samples = new Float32Array(Math.round(seconds * SAMPLE_RATE));
  for (let i = 0; i < samples.length; i += 1) {
    samples[i] = 0.4 * Math.sin((2 * Math.PI * 220 * i) / SAMPLE_RATE);
  }
  return samples;
}

function crossings(samples) {
  const found = [];
  for (let j = 2; j < samples.length; j += 1) {
    if (samples[j - 1] <= 0 && samples[j] > 0) found.push(j);
  }
  return found;
}

test("am_michael E, O, and 6 keep the chosen part, fade it, and add the silence pads", () => {
  const source = tone(0.8);
  const lead = roundHalfEven((AM_MICHAEL_TRIM_LEAD_MS * SAMPLE_RATE) / 1000);
  const tail = roundHalfEven((AM_MICHAEL_TRIM_TAIL_MS * SAMPLE_RATE) / 1000);
  const marks = crossings(source);

  for (const character of ["E", "6"]) {
    const spec = AM_MICHAEL_TRIMS[character];
    const target = roundHalfEven((spec.nearMs * SAMPLE_RATE) / 1000);
    let start = marks[0];
    for (const mark of marks) {
      if (Math.abs(mark - target) < Math.abs(start - target)) start = mark;
    }
    const cut = amMichaelPostTrim(character, source, SAMPLE_RATE);
    const fade = roundHalfEven((spec.fadeInMs * SAMPLE_RATE) / 1000);
    assert.equal(cut.length, lead + (source.length - start) + tail);
    for (let i = 0; i < lead; i += 1) assert.equal(cut[i], 0);
    for (let i = 0; i < tail; i += 1) assert.equal(cut[cut.length - 1 - i], 0);
    assert.ok(Math.abs(cut[lead]) < Math.abs(source[start]) || source[start] === 0);
    for (let i = fade; i < source.length - start; i += 1) assert.equal(cut[lead + i], source[start + i]);
  }

  const until = AM_MICHAEL_TRIMS.O;
  const requested = roundHalfEven((until.endMs * SAMPLE_RATE) / 1000);
  let end = Math.min(source.length - 1, requested);
  while (end > 1 && !(source[end - 1] <= 0 && source[end] > 0)) end -= 1;
  const cut = amMichaelPostTrim("O", source, SAMPLE_RATE);
  const fade = roundHalfEven((until.fadeOutMs * SAMPLE_RATE) / 1000);
  assert.equal(cut.length, lead + end + tail);
  for (let i = 0; i < end - fade; i += 1) assert.equal(cut[lead + i], source[i]);
  assert.ok(Math.abs(cut[lead + end - 1]) < Math.abs(source[end - 1]));
  assert.equal(amMichaelPostTrim("H", source, SAMPLE_RATE), source);
  assert.equal(amMichaelPostTrim("I", source, SAMPLE_RATE), source);
  assert.equal(amMichaelPostTrim("A", source, SAMPLE_RATE), source);
});
