// LaserHam’s Morse Trainer — browser playback. MIT License, see LICENSE.

import {
  morseEvents,
  normalizeCharacter,
  practiceTimeline,
  SAMPLE_RATE,
  SEQUENCE_END_SECONDS,
  SEQUENCE_TAIL_SECONDS,
  unitSeconds,
} from "./morse.js";
import { decodePcm16Wav, TONE_AMPLITUDE, TONE_FADE_SECONDS } from "./wav.js";
import { DEFAULT_VOICE_ID, speechFile, voiceById } from "./voices.js";

export function createPlayer({ fetchImpl = globalThis.fetch.bind(globalThis) } = {}) {
  let context = null;
  let resumePromise = null;
  let token = 0;
  const nodes = [];
  const samplesCache = new Map();
  const bufferCache = new Map();
  const bytesCache = new Map();

  function stopNodes() {
    while (nodes.length) {
      const node = nodes.pop();
      try {
        node.stop();
      } catch {
        // The node already stopped with its scheduled end time.
      }
    }
  }

  function stop() {
    token += 1;
    stopNodes();
    return token;
  }

  function audioContext() {
    const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Ctx) throw new Error("This browser cannot play Morse audio.");
    if (!context) context = new Ctx();
    if (context.state === "suspended") {
      // Start resume during the Play click, before any other await.
      resumePromise = context.resume();
    }
    return context;
  }

  function cacheKey(character, voiceId) {
    return `${voiceById(voiceId).id}:${normalizeCharacter(character)}`;
  }

  async function speechSamples(character, voiceId = DEFAULT_VOICE_ID) {
    const key = cacheKey(character, voiceId);
    if (samplesCache.has(key)) return samplesCache.get(key);
    const voice = voiceById(voiceId);
    const letter = normalizeCharacter(character);
    const response = await fetchImpl(speechFile(voice.id, letter));
    if (!response.ok) {
      throw new Error(`The spoken name for ${letter} (${voice.label}) could not be loaded.`);
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    const decoded = decodePcm16Wav(bytes);
    if (decoded.sampleRate !== SAMPLE_RATE) {
      throw new Error(`Spoken audio for ${letter} is not ${SAMPLE_RATE} Hz.`);
    }
    samplesCache.set(key, decoded.samples);
    bytesCache.set(key, bytes);
    return decoded.samples;
  }

  async function speechBuffer(character, ctx, voiceId = DEFAULT_VOICE_ID) {
    const key = cacheKey(character, voiceId);
    if (bufferCache.has(key)) return bufferCache.get(key);
    await speechSamples(character, voiceId);
    const bytes = bytesCache.get(key);
    const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    const buffer = await ctx.decodeAudioData(copy);
    bufferCache.set(key, buffer);
    return buffer;
  }

  function scheduleTone(ctx, when, duration, frequency) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(frequency, when);
    const fade = Math.min(TONE_FADE_SECONDS, duration / 2);
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(TONE_AMPLITUDE, when + fade);
    if (duration > fade * 2) {
      gain.gain.setValueAtTime(TONE_AMPLITUDE, when + duration - fade);
    }
    gain.gain.linearRampToValueAtTime(0, when + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(when);
    osc.stop(when + duration + 0.02);
    nodes.push(osc);
  }

  /**
   * Play each character as Morse, a gap, then the spoken name.
   * Resolves once the audio is scheduled, not when it finishes.
   * hooks.onSpeech(character, index) fires as the name starts.
   * hooks.onEnd() fires when the sequence finishes.
   */
  async function playCharacters(characters, settings, hooks = {}) {
    if (!Array.isArray(characters) || characters.length === 0) {
      throw new Error("Nothing to play.");
    }
    const myToken = stop();
    const ctx = audioContext();
    const keys = characters.map((character) => normalizeCharacter(character));
    const voiceId = settings.voice;
    const buffers = [];
    for (const key of keys) {
      buffers.push(await speechBuffer(key, ctx, voiceId));
      if (myToken !== token) return;
    }
    const single = keys.length === 1;
    const timeline = practiceTimeline(keys, {
      wpm: settings.wpm,
      gapSeconds: settings.gap,
      speechSeconds: buffers.map((buffer) => buffer.duration),
      tailSeconds: single ? 0 : SEQUENCE_TAIL_SECONDS,
      endSeconds: single ? 0 : SEQUENCE_END_SECONDS,
    });
    if (myToken !== token) return;
    if (resumePromise) await resumePromise;
    if (ctx.state === "suspended") await ctx.resume();
    if (myToken !== token) return;

    const base = ctx.currentTime + 0.06;
    timeline.items.forEach((item, index) => {
      let cursor = base + item.start;
      for (const morseEvent of morseEvents(item.character)) {
        const duration = morseEvent.units * unitSeconds(settings.wpm);
        if (morseEvent.kind === "dit" || morseEvent.kind === "dah") {
          scheduleTone(ctx, cursor, duration, settings.frequency);
        }
        cursor += duration;
      }
      const source = ctx.createBufferSource();
      source.buffer = buffers[index];
      source.connect(ctx.destination);
      source.start(base + item.speechStart);
      nodes.push(source);
    });

    const points = [];
    for (const item of timeline.items) {
      points.push({
        at: base + item.start,
        run: () => hooks.onMorse?.(item.character, item.index),
      });
      points.push({
        at: base + item.speechStart,
        run: () => hooks.onSpeech?.(item.character, item.index),
      });
    }
    points.push({
      at: base + timeline.duration,
      run: () => hooks.onEnd?.(),
    });
    const step = () => {
      if (myToken !== token) return;
      const now = ctx.currentTime;
      while (points.length && points[0].at <= now + 0.03) points.shift().run();
      if (points.length) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    hooks.onStart?.(timeline);
  }

  async function playMorse(character, settings, hooks = {}) {
    const myToken = stop();
    const ctx = audioContext();
    const key = normalizeCharacter(character);
    if (resumePromise) await resumePromise;
    if (ctx.state === "suspended") await ctx.resume();
    if (myToken !== token) return;
    const base = ctx.currentTime + 0.06;
    let cursor = base;
    for (const morseEvent of morseEvents(key)) {
      const duration = morseEvent.units * unitSeconds(settings.wpm);
      if (morseEvent.kind === "dit" || morseEvent.kind === "dah") {
        scheduleTone(ctx, cursor, duration, settings.frequency);
      }
      cursor += duration;
    }
    hooks.onStart?.();
    watch(myToken, ctx, cursor, () => hooks.onEnd?.());
  }

  async function playSpeech(character, voiceId = DEFAULT_VOICE_ID, hooks = {}) {
    const myToken = stop();
    const ctx = audioContext();
    const buffer = await speechBuffer(character, ctx, voiceId);
    if (myToken !== token) return;
    if (resumePromise) await resumePromise;
    if (ctx.state === "suspended") await ctx.resume();
    if (myToken !== token) return;
    const startAt = ctx.currentTime + 0.08;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(startAt);
    nodes.push(source);
    watch(myToken, ctx, startAt + buffer.duration, () => hooks.onEnd?.());
  }

  function watch(myToken, ctx, endAt, done) {
    const step = () => {
      if (myToken !== token) return;
      if (ctx.currentTime + 0.03 >= endAt) {
        done();
        return;
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  return { playCharacters, playMorse, playSpeech, stop, speechSamples };
}
