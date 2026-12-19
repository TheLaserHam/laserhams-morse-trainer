import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { defaultSettings, sanitizeSettings } from "../js/progress.js";
import {
  DEFAULT_VOICE_ID,
  VOICES,
  characterFile,
  isKnownVoice,
  speechFile,
  voiceById,
} from "../js/voices.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("the trainer offers eSpeak NG, af_heart, and am_michael, and not af_bella", () => {
  assert.deepEqual(
    VOICES.map((voice) => voice.id),
    ["espeak-ng", "af-heart", "am-michael"],
  );
  assert.deepEqual(
    VOICES.map((voice) => voice.engineVoice),
    ["en-us", "af_heart", "am_michael"],
  );
  assert.equal(DEFAULT_VOICE_ID, "espeak-ng");
  assert.equal(VOICES[0].engine, "eSpeak NG");
  assert.equal(VOICES[0].license, "GPL-3.0-or-later");
  assert.equal(VOICES[1].engine, "Kokoro-82M");
  assert.equal(VOICES[1].license, "Apache-2.0");
  assert.equal(VOICES[1].gender, "female");
  assert.equal(VOICES[2].gender, "male");
  assert.equal(JSON.stringify(VOICES).includes("bella"), false);
  assert.equal(isKnownVoice("af-bella"), false);
  assert.equal(isKnownVoice("af_heart"), false);
  assert.equal(voiceById("nope").id, "espeak-ng");
});

test("voice choice is stored with the other settings and defaults to eSpeak NG", () => {
  assert.equal(defaultSettings().voice, "espeak-ng");
  assert.equal(sanitizeSettings({}).voice, "espeak-ng");
  assert.equal(sanitizeSettings({ voice: "af-heart" }).voice, "af-heart");
  assert.equal(sanitizeSettings({ voice: "am-michael" }).voice, "am-michael");
  assert.equal(sanitizeSettings({ voice: "af-bella" }).voice, "espeak-ng");
  assert.equal(sanitizeSettings({ voice: "af_heart" }).voice, "espeak-ng");
});

test("each voice has its own speech and character files", () => {
  assert.equal(speechFile("espeak-ng", "K"), "audio/voices/espeak-ng/speech/K.wav");
  assert.equal(speechFile("af-heart", "Z"), "audio/voices/af-heart/speech/Z.wav");
  assert.equal(characterFile("am-michael", "0"), "audio/voices/am-michael/characters/0.wav");
  assert.equal(speechFile("espeak-ng", "."), "audio/voices/espeak-ng/speech/period.wav");
  assert.equal(characterFile("af-heart", "?"), "audio/voices/af-heart/characters/question.wav");
  assert.equal(speechFile("am-michael", '"'), "audio/voices/am-michael/speech/quote.wav");
  assert.equal(speechFile("af-bella", "A"), "audio/voices/espeak-ng/speech/A.wav");
});

test("the page lists the same three voices", () => {
  const html = readFileSync(path.join(root, "index.html"), "utf8");
  for (const voice of VOICES) {
    assert.match(html, new RegExp(`<option value="${voice.id}">`));
  }
  assert.equal(html.includes("af-bella"), false);
  assert.equal(html.includes("af_bella"), false);
});
