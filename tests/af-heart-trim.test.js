import assert from "node:assert/strict";
import test from "node:test";
import { SAMPLE_RATE } from "../js/morse.js";
import {
  AF_HEART_TAIL_CUTS,
  AF_HEART_TAIL_LEAD_MS,
  AF_HEART_TAIL_TAIL_MS,
  afHeartPostTrim,
} from "../js/af-heart-trim.js";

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

test("af_heart H and 6 keep the start, fade out, and add the same silence pads", () => {
  const source = tone(0.8);
  for (const character of ["H", "6"]) {
    const spec = AF_HEART_TAIL_CUTS[character];
    const cut = afHeartPostTrim(character, source, SAMPLE_RATE);
    const lead = roundHalfEven((AF_HEART_TAIL_LEAD_MS * SAMPLE_RATE) / 1000);
    const tail = roundHalfEven((AF_HEART_TAIL_TAIL_MS * SAMPLE_RATE) / 1000);
    const fade = roundHalfEven((spec.fadeOutMs * SAMPLE_RATE) / 1000);
    const requested = roundHalfEven((spec.endMs * SAMPLE_RATE) / 1000);
    let end = Math.min(source.length - 1, requested);
    while (end > 1 && !(source[end - 1] <= 0 && source[end] > 0)) end -= 1;
    assert.equal(cut.length, lead + end + tail);
    for (let i = 0; i < lead; i += 1) assert.equal(cut[i], 0);
    for (let i = 0; i < tail; i += 1) assert.equal(cut[cut.length - 1 - i], 0);
    for (let i = 0; i < end - fade; i += 1) assert.equal(cut[lead + i], source[i]);
    assert.ok(Math.abs(cut[lead + end - 1]) < Math.abs(source[end - 1]));
    assert.ok(source[end - 1] <= 0 && source[end] > 0);
    assert.ok(end <= requested);
  }
  assert.equal(afHeartPostTrim("9", source, SAMPLE_RATE), source);
  assert.equal(afHeartPostTrim("A", source, SAMPLE_RATE), source);
});
