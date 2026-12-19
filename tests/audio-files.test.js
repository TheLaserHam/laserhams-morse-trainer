import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  CHARACTERS,
  DEFAULT_GAP_SECONDS,
  DEFAULT_WPM,
  PUNCTUATION,
  SAMPLE_RATE,
  SPOKEN_NAMES,
  characterFileStem,
  generateSequence,
  patternUnits,
} from "../js/morse.js";
import { VOICES } from "../js/voices.js";
import { afHeartSpokenE } from "../js/af-heart-e.js";
import { activeLoudnessLufs } from "../js/loudness.js";
import { decodePcm16Wav, rms } from "../js/wav.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function sha256(relativePath) {
  return createHash("sha256").update(readFileSync(path.join(root, relativePath))).digest("hex");
}

function readWav(relativePath) {
  return decodePcm16Wav(readFileSync(path.join(root, relativePath)));
}

test("eSpeak NG A is the approved eigh pronunciation, and eSpeak NG I stays", () => {
  assert.equal(
    sha256("audio/voices/espeak-ng/speech/A.wav"),
    "f3d883c87862787e78e44b6d125f036358067d6d86dfe6d7e61e4e30fb6df546",
  );
  assert.equal(
    sha256("audio/voices/espeak-ng/characters/A.wav"),
    "7f7b9e6e2c4fe7d8a0e92bab645d63ee06448c2e29e761d0988431ed0b9a142d",
  );
  assert.equal(
    sha256("audio/voices/espeak-ng/speech/I.wav"),
    "c99a909edd377021aaa6bce37af1059d7d5e4e2157869854f832e4fb16c7ff04",
  );
  assert.equal(
    sha256("audio/voices/espeak-ng/sequences/digits.wav"),
    "a64c37a020ff6a4d5ec24ce463f74dd7dc56b4c9d411148671c90cfd1412fc0e",
  );
  assert.equal(
    sha256("audio/voices/espeak-ng/sequences/koch-start.wav"),
    "948d2b28ff12bbaa81a92cae0415228083dbee0a48207be72516a9de4468702f",
  );
});

test("af_heart H, 6, and 9 are the approved recordings, and the other voices stay", () => {
  assert.equal(
    sha256("audio/voices/af-heart/speech/H.wav"),
    "046203d99108e886f591fe5a50476d7acf727d54adb10cf1d065b1eb7d443866",
  );
  assert.equal(
    sha256("audio/voices/af-heart/characters/H.wav"),
    "5153b9047747430e64ff0354537a49bde02f76038861e44ffe37566387dd331a",
  );
  assert.equal(
    sha256("audio/voices/af-heart/speech/6.wav"),
    "f6e64c6634f827e256e6f5e10f77047d5b1b9dfb53122e0779029711a15d6923",
  );
  assert.equal(
    sha256("audio/voices/af-heart/characters/6.wav"),
    "42ae9a67fd693c63bf57d00b7434af32c0894ae7e0e5bb27b64e50795a3cf8f9",
  );
  assert.equal(
    sha256("audio/voices/af-heart/speech/9.wav"),
    "e7dd8dfed197fa072bda47c6ae4760294e7a118bf8dee06a3c67b8bc4f718d70",
  );
  assert.equal(
    sha256("audio/voices/af-heart/characters/9.wav"),
    "7250b5036bb0faa1f2a7c45dbe658b7c1e0f22c6551aa8c80881261317be6773",
  );
  assert.equal(
    sha256("audio/voices/af-heart/sequences/letters.wav"),
    "a3d596880ab4b056ffa87dadc9690248897d3d431511d138df889b4df317a357",
  );
  assert.equal(
    sha256("audio/voices/af-heart/sequences/digits.wav"),
    "07fea37b16f8d904a3918fbdbd7a1a5c64d527bcb1ce985fa8d1102ab143d028",
  );
  assert.equal(
    sha256("audio/voices/af-heart/sequences/koch-start.wav"),
    "cbfc5cfce1f18282bdef1c00aff43d16d36c42a45cc2137e49d97f66155821f5",
  );
  assert.equal(
    sha256("audio/voices/af-heart/sequences/koch-six.wav"),
    "fa154166f42e1a9215e210f49cb7c28705f9b10094f96cee1ccfc24ab2f840f6",
  );
  assert.equal(
    sha256("audio/voices/am-michael/speech/H.wav"),
    "32a3a32fa034bdfe8049f9a6c80cc7eef180b970b38ff8a40f79526d1ae7ed74",
  );
  assert.equal(
    sha256("audio/voices/am-michael/speech/6.wav"),
    "9bebb8cbd1714ff984eef2134dc11a261526f845aa7ade40780804c239f344c5",
  );
  assert.equal(
    sha256("audio/voices/am-michael/speech/9.wav"),
    "1fd4bc3883b3a3b5aae45019a5272f9fe0870e0add6bf82b3ac1be62b10e899d",
  );
  assert.equal(
    sha256("audio/voices/espeak-ng/speech/H.wav"),
    "7eb7949a797674255bfc1a4d19ab6688aac7fd3c28e552452958016c003826ba",
  );
  assert.equal(
    sha256("audio/voices/espeak-ng/speech/6.wav"),
    "44b128051ed5a504f3e2d70cf7cbff8f1241f7fc7a9627eb6cd63e2c8256ecf9",
  );
  assert.equal(
    sha256("audio/voices/espeak-ng/speech/9.wav"),
    "f419f03ead70d9357083cf48abd7482ebfeb2f665c718b7fc10f753bf5dcb6a9",
  );
});

test("af_heart E is the approved vowel from B, and the other E recordings stay", () => {
  assert.equal(
    sha256("audio/voices/af-heart/speech/E.wav"),
    "8aa01d80308de22d975a18602690f5e9cbeee7fbdb447e28253e4ba5ecbacc61",
  );
  assert.equal(
    sha256("audio/voices/af-heart/characters/E.wav"),
    "fd15386300029bfae1d845f8eefacde69f501f6dc98bbb363945329fc0ca44a5",
  );
  assert.equal(
    sha256("audio/voices/af-heart/speech/B.wav"),
    "7f7eb209269c6b8ee4fec055f4d162ed1c673b5780eb6e88532cca5aaa551751",
  );
  assert.equal(
    sha256("audio/voices/af-heart/speech/A.wav"),
    "30d67b1e32bf4546115928718c7d5da8504cdb1db788b0ddef49e4012503e491",
  );
  assert.equal(
    sha256("audio/voices/af-heart/speech/I.wav"),
    "ece957761c0e9b3bacbc563cbe539daa5dfae52f109804b142469af125ad228e",
  );
  assert.equal(
    sha256("audio/voices/af-heart/speech/K.wav"),
    "7c899a1fd8924651f1fefb6d9b97ed648aafa7477fb111ad1dac521abe7450bc",
  );
  assert.equal(
    sha256("audio/voices/af-heart/sequences/koch-start.wav"),
    "cbfc5cfce1f18282bdef1c00aff43d16d36c42a45cc2137e49d97f66155821f5",
  );
  assert.equal(
    sha256("audio/voices/af-heart/sequences/koch-six.wav"),
    "fa154166f42e1a9215e210f49cb7c28705f9b10094f96cee1ccfc24ab2f840f6",
  );
  assert.equal(
    sha256("audio/voices/am-michael/speech/E.wav"),
    "b05f1ddea133d3f0a76a6f7baf50a75140d2bd86140124fc285050e415cc54c9",
  );
  assert.equal(
    sha256("audio/voices/am-michael/speech/A.wav"),
    "009db017f30c163b3279e5e4fa6a3f40f9537bce4bddffbcf285844ce9cde3af",
  );
  assert.equal(
    sha256("audio/voices/espeak-ng/speech/E.wav"),
    "f37a9cdc29b7b1bf797cca603ef42dc7c9a230301970fba1096fa7109ad61a0e",
  );
  assert.equal(
    sha256("audio/voices/espeak-ng/speech/A.wav"),
    "f3d883c87862787e78e44b6d125f036358067d6d86dfe6d7e61e4e30fb6df546",
  );
  const bee = readWav("audio/voices/af-heart/speech/B.wav").samples;
  const approved = readWav("audio/voices/af-heart/speech/E.wav").samples;
  const built = afHeartSpokenE(bee, SAMPLE_RATE);
  assert.equal(built.length, approved.length);
  let pcmDelta = 0;
  let peak = 0;
  for (let i = 0; i < built.length; i += 1) {
    peak = Math.max(peak, Math.abs(built[i]));
    pcmDelta = Math.max(
      pcmDelta,
      Math.abs(Math.round(built[i] * 32768) - Math.round(approved[i] * 32768)),
    );
  }
  assert.ok(pcmDelta <= 5);
  assert.ok(peak < 0.95);
  assert.ok(Math.abs(activeLoudnessLufs(built, SAMPLE_RATE) - -20.29) < 0.02);
});

test("af_heart A is the approved stressed eɪ pronunciation, and the other A and I recordings stay", () => {
  assert.equal(
    sha256("audio/voices/af-heart/speech/A.wav"),
    "30d67b1e32bf4546115928718c7d5da8504cdb1db788b0ddef49e4012503e491",
  );
  assert.equal(
    sha256("audio/voices/af-heart/characters/A.wav"),
    "4aa783ccea2d5048c4b6d88e115c826a48e4eac32a9fb31ef16c6672d1ad643e",
  );
  assert.equal(
    sha256("audio/voices/af-heart/speech/I.wav"),
    "ece957761c0e9b3bacbc563cbe539daa5dfae52f109804b142469af125ad228e",
  );
  assert.equal(
    sha256("audio/voices/af-heart/speech/K.wav"),
    "7c899a1fd8924651f1fefb6d9b97ed648aafa7477fb111ad1dac521abe7450bc",
  );
  assert.equal(
    sha256("audio/voices/espeak-ng/speech/I.wav"),
    "c99a909edd377021aaa6bce37af1059d7d5e4e2157869854f832e4fb16c7ff04",
  );
  assert.equal(
    sha256("audio/voices/am-michael/speech/I.wav"),
    "45051fba1f0d5226b8890e6f708a09c70d7687638f2c8062cb5dd205452bc799",
  );
  assert.equal(
    sha256("audio/voices/am-michael/speech/R.wav"),
    "45cf1aecaa9d38c7af40b5fb29017b13bbe14bed30f99db62cf5a7357b50066c",
  );
  assert.equal(
    sha256("audio/voices/af-heart/sequences/koch-start.wav"),
    "cbfc5cfce1f18282bdef1c00aff43d16d36c42a45cc2137e49d97f66155821f5",
  );
});

test("af_heart K is the approved keɪ pronunciation, and the other K recordings stay", () => {
  assert.equal(
    sha256("audio/voices/af-heart/speech/K.wav"),
    "7c899a1fd8924651f1fefb6d9b97ed648aafa7477fb111ad1dac521abe7450bc",
  );
  assert.equal(
    sha256("audio/voices/espeak-ng/speech/K.wav"),
    "a8e7aa131c6e1184895fccdb1980fcd78ff2c647aad42423cc9991d5e2f9f9b1",
  );
  assert.equal(
    sha256("audio/voices/am-michael/speech/K.wav"),
    "d871207a84f374244ed9b53e17fa850c7ae0fb1c63c284f2789a9fbdcb848d61",
  );
  assert.equal(
    sha256("audio/voices/af-heart/sequences/koch-start.wav"),
    "cbfc5cfce1f18282bdef1c00aff43d16d36c42a45cc2137e49d97f66155821f5",
  );
  assert.equal(
    sha256("audio/voices/am-michael/speech/R.wav"),
    "45cf1aecaa9d38c7af40b5fb29017b13bbe14bed30f99db62cf5a7357b50066c",
  );
});

test("am_michael E, H, I, O, and 6 are the approved recordings", () => {
  const files = {
    "audio/voices/am-michael/speech/E.wav": "b05f1ddea133d3f0a76a6f7baf50a75140d2bd86140124fc285050e415cc54c9",
    "audio/voices/am-michael/characters/E.wav": "73583620400ab79713e406efecda56960bd29761c29edd5ceff25d9cc755140c",
    "audio/voices/am-michael/speech/H.wav": "32a3a32fa034bdfe8049f9a6c80cc7eef180b970b38ff8a40f79526d1ae7ed74",
    "audio/voices/am-michael/characters/H.wav": "d80cf824c2622d2e2ed2dea7deee5fad2fa6139dd899afadefea0c51fe460231",
    "audio/voices/am-michael/speech/I.wav": "45051fba1f0d5226b8890e6f708a09c70d7687638f2c8062cb5dd205452bc799",
    "audio/voices/am-michael/characters/I.wav": "5858c4df46ecedb0703cec5809ff156765885b4fb657142b42b7c973553a1adb",
    "audio/voices/am-michael/speech/O.wav": "9304e91bca3d5a5d07035d1e159ca2da98c1809f9a5537682fc064c9a4265d7d",
    "audio/voices/am-michael/characters/O.wav": "5bc412e506f4955f884cba6efc09bbe4b41fadd9e739cd60e6b67a6e470b8b81",
    "audio/voices/am-michael/speech/6.wav": "9bebb8cbd1714ff984eef2134dc11a261526f845aa7ade40780804c239f344c5",
    "audio/voices/am-michael/characters/6.wav": "8fe067404a7c58de82886e996724b7f1a821904f30a82eecaad04b43de6c18a1",
    "audio/voices/am-michael/sequences/letters.wav": "2c8638c676729e1e0573c87ba045e4d5b11d15c8541252ffda3f3a0abd0cd9e2",
    "audio/voices/am-michael/sequences/digits.wav": "40f21e74de3af0346ca517fdbfedacd09586ee396b95a3e63bcffc90a6d44e69",
    "audio/voices/am-michael/speech/A.wav": "009db017f30c163b3279e5e4fa6a3f40f9537bce4bddffbcf285844ce9cde3af",
    "audio/voices/am-michael/speech/R.wav": "45cf1aecaa9d38c7af40b5fb29017b13bbe14bed30f99db62cf5a7357b50066c",
    "audio/voices/af-heart/speech/E.wav": "8aa01d80308de22d975a18602690f5e9cbeee7fbdb447e28253e4ba5ecbacc61",
    "audio/voices/espeak-ng/speech/E.wav": "f37a9cdc29b7b1bf797cca603ef42dc7c9a230301970fba1096fa7109ad61a0e",
  };
  for (const [file, hash] of Object.entries(files)) assert.equal(sha256(file), hash);
});

test("am_michael A is the approved stressed eɪ pronunciation, and am_michael R stays", () => {
  assert.equal(
    sha256("audio/voices/am-michael/speech/A.wav"),
    "009db017f30c163b3279e5e4fa6a3f40f9537bce4bddffbcf285844ce9cde3af",
  );
  assert.equal(
    sha256("audio/voices/am-michael/characters/A.wav"),
    "4f64760a682e036ddf36087367d4113f23893e60653c9a02b1da881bb6e9ea10",
  );
  assert.equal(
    sha256("audio/voices/am-michael/speech/I.wav"),
    "45051fba1f0d5226b8890e6f708a09c70d7687638f2c8062cb5dd205452bc799",
  );
  assert.equal(
    sha256("audio/voices/am-michael/speech/R.wav"),
    "45cf1aecaa9d38c7af40b5fb29017b13bbe14bed30f99db62cf5a7357b50066c",
  );
  assert.equal(
    sha256("audio/voices/am-michael/sequences/koch-start.wav"),
    "7ad4cdce5d10808a281bab498d78fd348b855d579e49b126b8ddc1c42b04bef6",
  );
  assert.equal(
    sha256("audio/voices/am-michael/sequences/digits.wav"),
    "40f21e74de3af0346ca517fdbfedacd09586ee396b95a3e63bcffc90a6d44e69",
  );
});

test("am_michael @ is the approved Candidate 4 recording", () => {
  assert.equal(
    sha256("audio/voices/am-michael/speech/at.wav"),
    "75e993ec0d0bcd6a483627be55fd0dbcb5f9fe47fc5d6eaee11b29547723e60a",
  );
  assert.equal(
    sha256("audio/voices/am-michael/characters/at.wav"),
    "94c605db76268c797742293065ea47b9322609ab108c52a942afdc73f4ae9e20",
  );
});

test("am_michael R is the approved stressed pronunciation, and the other R recordings stay", () => {
  assert.equal(
    sha256("audio/voices/am-michael/speech/R.wav"),
    "45cf1aecaa9d38c7af40b5fb29017b13bbe14bed30f99db62cf5a7357b50066c",
  );
  assert.equal(
    sha256("audio/voices/espeak-ng/speech/R.wav"),
    "e2a85ab33a2dabc45b3969109a58d9f441e3d1f2b89c6249d8308dc77ddeb27d",
  );
  assert.equal(
    sha256("audio/voices/af-heart/speech/R.wav"),
    "40f44d641cc386c231e26f16be0ec465d7a9859a9581776b4dedcb50a462b31c",
  );
  assert.equal(
    sha256("audio/voices/am-michael/speech/K.wav"),
    "d871207a84f374244ed9b53e17fa850c7ae0fb1c63c284f2789a9fbdcb848d61",
  );
  assert.equal(
    sha256("audio/voices/am-michael/sequences/koch-start.wav"),
    "7ad4cdce5d10808a281bab498d78fd348b855d579e49b126b8ddc1c42b04bef6",
  );
  assert.equal(
    sha256("audio/voices/am-michael/sequences/digits.wav"),
    "40f21e74de3af0346ca517fdbfedacd09586ee396b95a3e63bcffc90a6d44e69",
  );
});

test("shipped audio matches the manifest, every voice, and Morse timing", () => {
  const manifest = JSON.parse(readFileSync(path.join(root, "audio", "manifest.json"), "utf8"));
  assert.equal(manifest.license, "CC-BY-4.0");
  assert.equal(manifest.defaultVoice, "espeak-ng");
  assert.deepEqual(
    manifest.voices.map((voice) => voice.id),
    VOICES.map((voice) => voice.id),
  );
  assert.equal(JSON.stringify(manifest).includes("bella"), false);
  assert.equal(manifest.defaults.wpm, DEFAULT_WPM);
  assert.equal(manifest.defaults.gapSeconds, DEFAULT_GAP_SECONDS);
  assert.equal(manifest.defaults.sampleRate, SAMPLE_RATE);
  assert.equal(manifest.sequences.length, 5);
  assert.equal(manifest.sequences.at(-1).id, "punctuation");

  const espeak = manifest.voices.find((voice) => voice.id === "espeak-ng");
  assert.equal(espeak.engine, "eSpeak NG");
  assert.equal(espeak.engineVoice, "en-us");
  assert.equal(espeak.license, "GPL-3.0-or-later");
  assert.equal(espeak.outputLicense, "CC-BY-4.0");

  for (const voice of manifest.voices) {
    if (voice.engine === "Kokoro-82M") {
      assert.equal(voice.license, "Apache-2.0");
      assert.equal(voice.outputLicense, "CC-BY-4.0");
      assert.equal(voice.nativeSampleRate, 24000);
    }
    assert.equal(voice.characters.length, CHARACTERS.length);
    const gapSamples = Math.round(DEFAULT_GAP_SECONDS * SAMPLE_RATE);
    for (const entry of voice.characters) {
      assert.equal(entry.spoken, SPOKEN_NAMES[entry.character]);
      assert.equal(entry.speech.endsWith(`/${characterFileStem(entry.character)}.wav`), true);
      assert.equal(entry.mix.endsWith(`/${characterFileStem(entry.character)}.wav`), true);
      if (PUNCTUATION.includes(entry.character)) {
        assert.equal(entry.speech.includes(`${entry.character}.wav`), false);
      }
      const spoken = readWav(entry.speech);
      assert.equal(spoken.sampleRate, SAMPLE_RATE);
      const spokenSeconds = spoken.samples.length / SAMPLE_RATE;
      assert.ok(spokenSeconds > 0.12 && spokenSeconds < 3.5, `${voice.id} ${entry.character} speech length`);
      if (voice.id !== "espeak-ng") {
        const reference = readWav(espeak.characters.find((item) => item.character === entry.character).speech);
        if (PUNCTUATION.includes(entry.character)) {
          const delta = Math.abs(
            activeLoudnessLufs(spoken.samples, SAMPLE_RATE) - activeLoudnessLufs(reference.samples, SAMPLE_RATE),
          );
          assert.ok(delta < 3, `${voice.id} ${entry.character} loudness ${delta}`);
        } else {
          const ratio = rms(spoken.samples) / rms(reference.samples);
          assert.ok(ratio > 0.55 && ratio < 1.25, `${voice.id} ${entry.character} loudness ${ratio}`);
        }
      }

      const mixed = readWav(entry.mix);
      assert.equal(mixed.sampleRate, SAMPLE_RATE);
      const morseSamples = patternUnits(entry.character) * Math.round((SAMPLE_RATE * 1.2) / DEFAULT_WPM);
      assert.ok(mixed.samples.length > morseSamples + gapSamples);
      let morseEnergy = 0;
      for (let i = 0; i < morseSamples; i += 1) morseEnergy += mixed.samples[i] ** 2;
      assert.ok(morseEnergy > 1, `${voice.id} ${entry.character} Morse energy`);
      let gapPeak = 0;
      for (let i = morseSamples; i < morseSamples + gapSamples; i += 1) {
        gapPeak = Math.max(gapPeak, Math.abs(mixed.samples[i]));
      }
      assert.equal(gapPeak, 0, `${voice.id} ${entry.character} gap`);
      let speechPeak = 0;
      for (let i = morseSamples + gapSamples; i < mixed.samples.length; i += 1) {
        speechPeak = Math.max(speechPeak, Math.abs(mixed.samples[i]));
      }
      assert.ok(speechPeak > 0.05, `${voice.id} ${entry.character} spoken name`);
    }

    assert.equal(voice.sequences.length, manifest.sequences.length);
    for (const sequence of manifest.sequences) {
      const generated = generateSequence({
        alphabet: sequence.alphabet,
        length: sequence.length,
        seed: sequence.seed,
        groupSize: sequence.groupSize,
      });
      assert.equal(generated.text, sequence.text);
      assert.equal(generated.groupedText, sequence.groupedText);
      const files = voice.sequences.find((item) => item.id === sequence.id);
      const transcript = readFileSync(path.join(root, files.transcript), "utf8");
      assert.ok(transcript.includes(sequence.groupedText));
      assert.match(transcript, /CC BY 4\.0/);
      const audio = readWav(files.file);
      assert.equal(audio.sampleRate, SAMPLE_RATE);
      assert.ok(audio.samples.length / SAMPLE_RATE > sequence.length * 0.4);
    }
  }
});
