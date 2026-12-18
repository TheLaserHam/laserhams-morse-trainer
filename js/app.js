// LaserHam’s Morse Trainer — page behavior. MIT License, see LICENSE.

import {
  CHARACTERS,
  DIGITS,
  KOCH_ORDER,
  PRACTICE_SEQUENCES,
  generateSequence,
  kochAlphabet,
  patternMarks,
  patternWords,
  SAMPLE_RATE,
  unitMilliseconds,
} from "./morse.js";
import { createPlayer } from "./player.js";
import { recordAttempt, sanitizeState, STORAGE_KEY, textScale } from "./progress.js";
import { encodePcm16Wav, renderNamedCharacter, renderNamedSequence } from "./wav.js";

const player = createPlayer();
const els = Object.fromEntries(
  [
    "mode-listen",
    "mode-practice",
    "koch-count",
    "koch-dec",
    "koch-inc",
    "koch-readout",
    "koch-set",
    "koch-next",
    "character-card",
    "character-kind",
    "character-glyph",
    "character-pattern",
    "session-label",
    "play-button",
    "next-button",
    "score-row",
    "knew-button",
    "missed-button",
    "wpm",
    "wpm-value",
    "frequency",
    "frequency-value",
    "gap",
    "gap-value",
    "text-dec",
    "text-inc",
    "text-value",
    "progress-summary",
    "progress-list",
    "clear-progress",
    "cancel-clear",
    "sequence-length",
    "sequence-play",
    "sequence-download",
    "sequence-transcript",
    "download-current",
    "character-files",
    "sequence-files",
    "status",
  ].map((id) => [id, document.getElementById(id)]),
);

let state = loadState();
let alphabet = kochAlphabet(state.settings.kochCount);
let current = alphabet[0];
let revealed = state.settings.mode === "listen";
let playing = false;
let playId = 0;
let sequenceLabel = "";
let clearArmed = false;
let lastSequence = null;

init();

function init() {
  applySettings();
  bind();
  populateDownloads();
  render();
  setStatus("Ready.");
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return sanitizeState(raw ? JSON.parse(raw) : null);
  } catch {
    return sanitizeState(null);
  }
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Private browsing can refuse storage. The lesson still works for this visit.
  }
}

function bind() {
  els["mode-listen"].addEventListener("click", () => setMode("listen"));
  els["mode-practice"].addEventListener("click", () => setMode("practice"));
  els["koch-count"].addEventListener("input", () => setKoch(Number(els["koch-count"].value)));
  els["koch-dec"].addEventListener("click", () => setKoch(state.settings.kochCount - 1));
  els["koch-inc"].addEventListener("click", () => setKoch(state.settings.kochCount + 1));
  els["play-button"].addEventListener("click", () => {
    if (playing) stopPlayback("Stopped.");
    else void playCurrent();
  });
  els["next-button"].addEventListener("click", () => void playNext());
  els["knew-button"].addEventListener("click", () => mark(true));
  els["missed-button"].addEventListener("click", () => mark(false));
  els.wpm.addEventListener("input", () => updateSound("wpm", Number(els.wpm.value)));
  els.frequency.addEventListener("input", () => updateSound("frequency", Number(els.frequency.value)));
  els.gap.addEventListener("input", () => updateSound("gap", Number(els.gap.value)));
  els["text-dec"].addEventListener("click", () => adjustText(-1));
  els["text-inc"].addEventListener("click", () => adjustText(1));
  els["clear-progress"].addEventListener("click", clearProgress);
  els["cancel-clear"].addEventListener("click", () => {
    clearArmed = false;
    render();
  });
  els["sequence-length"].addEventListener("change", () => {
    state.settings.sequenceLength = Number(els["sequence-length"].value);
    state.settings = sanitizeState(state).settings;
    persist();
  });
  els["sequence-play"].addEventListener("click", () => void playSequence());
  els["sequence-download"].addEventListener("click", () => void downloadSequence());
  els["download-current"].addEventListener("click", () => void downloadCurrent());
  document.addEventListener("keydown", onKeydown);
}

function onKeydown(event) {
  const tag = event.target?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON") return;
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key === " " || event.code === "Space") {
    event.preventDefault();
    if (playing) stopPlayback("Stopped.");
    else void playCurrent();
  } else if (event.key === "n" || event.key === "N") {
    event.preventDefault();
    void playNext();
  }
}

function applySettings() {
  const { settings } = state;
  els["mode-listen"].setAttribute("aria-pressed", String(settings.mode === "listen"));
  els["mode-practice"].setAttribute("aria-pressed", String(settings.mode === "practice"));
  els["koch-count"].value = String(settings.kochCount);
  els.wpm.value = String(settings.wpm);
  els.frequency.value = String(settings.frequency);
  els.gap.value = String(settings.gap);
  els["sequence-length"].value = String(settings.sequenceLength);
  document.documentElement.dataset.text = String(settings.textSizeIndex);
  const dit = Math.round(unitMilliseconds(settings.wpm));
  els["wpm-value"].textContent = `${settings.wpm} WPM · ${dit} ms dit`;
  els.wpm.setAttribute("aria-valuetext", `${settings.wpm} words per minute, ${dit} millisecond dit`);
  els["frequency-value"].textContent = `${settings.frequency} Hz`;
  els.frequency.setAttribute("aria-valuetext", `${settings.frequency} hertz`);
  els["gap-value"].textContent = formatGap(settings.gap);
  els.gap.setAttribute("aria-valuetext", formatGap(settings.gap));
  const percent = Math.round(textScale(settings.textSizeIndex) * 1000) / 10;
  els["text-value"].textContent = Number.isInteger(percent) ? `${percent}%` : `${percent.toFixed(1)}%`;
}

function render() {
  alphabet = kochAlphabet(state.settings.kochCount);
  if (!alphabet.includes(current)) current = alphabet[0];
  applySettings();
  const count = state.settings.kochCount;
  els["koch-readout"].textContent = `${count} of ${KOCH_ORDER.length}`;
  const names = alphabet.join(" ");
  els["koch-count"].setAttribute(
    "aria-valuetext",
    count <= 8 ? `${count} of ${KOCH_ORDER.length}: ${names}` : `${count} of ${KOCH_ORDER.length} characters`,
  );
  els["koch-dec"].disabled = count <= 1;
  els["koch-inc"].disabled = count >= KOCH_ORDER.length;
  els["koch-next"].textContent =
    count >= KOCH_ORDER.length
      ? "This lesson includes every letter and digit."
      : `Next new character: ${KOCH_ORDER[count]}.`;

  els["koch-set"].replaceChildren(
    ...alphabet.map((character) => {
      const item = document.createElement("li");
      item.textContent = character;
      if (revealed && character === current) item.setAttribute("aria-current", "true");
      return item;
    }),
  );

  const show = revealed;
  els["character-card"].classList.toggle("is-playing", playing);
  els["character-card"].dataset.revealed = show ? "true" : "false";
  els["character-kind"].textContent = show ? (DIGITS.includes(current) ? "Digit" : "Letter") : "";
  els["character-glyph"].textContent = show ? current : "Listen";
  els["character-glyph"].classList.toggle("is-placeholder", !show);
  els["character-pattern"].textContent = show ? patternMarks(current) : "";
  els["session-label"].textContent = sequenceLabel;

  els["play-button"].textContent = playing ? "Stop" : "Play";
  els["play-button"].setAttribute("aria-label", playing ? "Stop audio" : "Play Morse, then the spoken name");
  els["sequence-play"].disabled = playing;
  const practice = state.settings.mode === "practice";
  els["score-row"].hidden = !practice;
  els["knew-button"].disabled = !practice || !revealed;
  els["missed-button"].disabled = !practice || !revealed;
  const kind = DIGITS.includes(current) ? "Digit" : "Letter";
  const cardLabel = show
    ? `${sequenceLabel ? `${sequenceLabel}. ` : ""}${kind} ${current}. ${patternWords(current)}`
    : sequenceLabel
      ? `${sequenceLabel}. Listen`
      : "Listen";
  els["character-card"].setAttribute("aria-label", cardLabel);

  renderProgress();
  els["clear-progress"].textContent = clearArmed ? "Confirm clear" : "Clear progress";
  els["cancel-clear"].hidden = !clearArmed;
  els["text-dec"].disabled = state.settings.textSizeIndex <= 0;
  els["text-inc"].disabled = state.settings.textSizeIndex >= 6;
}

function renderProgress() {
  const totals = alphabet.reduce(
    (sum, character) => {
      const entry = state.progress[character] || { known: 0, missed: 0 };
      sum.known += entry.known;
      sum.missed += entry.missed;
      return sum;
    },
    { known: 0, missed: 0 },
  );
  els["progress-summary"].textContent =
    totals.known + totals.missed === 0
      ? "Nothing stored yet. Scores stay in this browser."
      : `This lesson: knew it ${totals.known}, not yet ${totals.missed}.`;
  els["progress-list"].replaceChildren(
    ...alphabet.map((character) => {
      const entry = state.progress[character] || { known: 0, missed: 0 };
      const item = document.createElement("li");
      const name = document.createElement("span");
      name.className = "progress-char";
      name.textContent = character;
      const counts = document.createElement("span");
      counts.textContent = `${entry.known} knew`;
      const missed = document.createElement("span");
      missed.textContent = `${entry.missed} not yet`;
      item.append(name, counts, missed);
      return item;
    }),
  );
}

function setMode(mode) {
  disarmClear();
  haltAudio();
  state.settings.mode = mode;
  revealed = mode === "listen";
  persist();
  render();
  setStatus(mode === "listen" ? "Listen mode. The character stays on screen." : "Practice mode. The character stays hidden until its name.");
}

function setKoch(count) {
  const next = Math.min(KOCH_ORDER.length, Math.max(1, Math.round(count)));
  if (next === state.settings.kochCount) return;
  disarmClear();
  haltAudio();
  const grew = next > state.settings.kochCount;
  state.settings.kochCount = next;
  alphabet = kochAlphabet(next);
  if (grew || !alphabet.includes(current)) current = alphabet[alphabet.length - 1];
  revealed = state.settings.mode === "listen";
  persist();
  render();
  setStatus(
    grew
      ? `Lesson now has ${next} characters.`
      : `Lesson now has ${next} ${next === 1 ? "character" : "characters"}.`,
  );
}

function updateSound(key, value) {
  state.settings[key] = value;
  state.settings = sanitizeState(state).settings;
  persist();
  applySettings();
}

function adjustText(direction) {
  disarmClear();
  const next = state.settings.textSizeIndex + direction;
  state.settings.textSizeIndex = Math.min(6, Math.max(0, next));
  persist();
  render();
}

function mark(knew) {
  if (!revealed || state.settings.mode !== "practice") return;
  disarmClear();
  state.progress = recordAttempt(state.progress, current, knew);
  persist();
  render();
  setStatus(knew ? `Marked ${current} as knew it.` : `Marked ${current} as not yet.`);
}

function clearProgress() {
  if (!clearArmed) {
    clearArmed = true;
    render();
    setStatus("Press confirm if you want to erase the scores in this browser.");
    return;
  }
  state.progress = {};
  clearArmed = false;
  persist();
  render();
  setStatus("Progress cleared from this browser.");
}

function disarmClear() {
  clearArmed = false;
}

function haltAudio() {
  playId += 1;
  player.stop();
  playing = false;
  sequenceLabel = "";
}

function stopPlayback(status) {
  disarmClear();
  haltAudio();
  render();
  if (status) setStatus(status);
}

async function playCurrent() {
  await playList([current], { single: true, settings: { ...state.settings } });
}

async function playNext() {
  disarmClear();
  const pool = kochAlphabet(state.settings.kochCount);
  const index = Math.floor(Math.random() * pool.length);
  current = pool[index];
  await playList([current], { single: true, settings: { ...state.settings } });
}

async function playSequence() {
  disarmClear();
  const sequence = makeSequence();
  lastSequence = sequence;
  els["sequence-transcript"].textContent = sequence.groupedText;
  await playList(sequence.characters, { single: false, settings: sequence.settings });
}

async function playList(characters, { single, settings }) {
  const id = ++playId;
  player.stop();
  playing = true;
  sequenceLabel = "";
  if (settings.mode === "listen") current = characters[0];
  revealed = settings.mode === "listen";
  render();
  setStatus(settings.mode === "listen" ? `Playing ${current}.` : "Listen.");
  try {
    await player.playCharacters(characters, settings, {
      onMorse(character, index) {
        if (id !== playId) return;
        sequenceLabel = single ? "" : `${index + 1} of ${characters.length}`;
        if (settings.mode === "listen") {
          current = character;
          revealed = true;
          setStatus(single ? `Playing ${character}.` : `${sequenceLabel}, playing ${character}.`);
        } else {
          revealed = false;
          setStatus(single ? "Listen." : `${sequenceLabel}. Listen.`);
        }
        render();
      },
      onSpeech(character, index) {
        if (id !== playId) return;
        current = character;
        revealed = true;
        sequenceLabel = single ? "" : `${index + 1} of ${characters.length}`;
        render();
        setStatus(single ? character : `${index + 1} of ${characters.length}, ${character}`);
      },
      onEnd() {
        if (id !== playId) return;
        playing = false;
        sequenceLabel = "";
        render();
        if (!single) setStatus("Sequence finished.");
      },
    });
  } catch (error) {
    if (id !== playId) return;
    playing = false;
    sequenceLabel = "";
    render();
    setStatus(error instanceof Error ? error.message : "Audio could not play.");
  }
}

function sameSettings(sequence) {
  if (!sequence) return false;
  const current = state.settings;
  const saved = sequence.settings;
  return (
    saved.wpm === current.wpm &&
    saved.frequency === current.frequency &&
    saved.gap === current.gap &&
    saved.sequenceLength === current.sequenceLength &&
    saved.kochCount === current.kochCount
  );
}

function makeSequence() {
  const settings = { ...state.settings };
  const generated = generateSequence({
    alphabet: kochAlphabet(settings.kochCount),
    length: settings.sequenceLength,
    seed: `live-${Date.now()}-${Math.floor(Math.random() * 1e9)}`,
    groupSize: 5,
  });
  return { ...generated, settings };
}

async function downloadCurrent() {
  try {
    const settings = state.settings;
    const samples = await player.speechSamples(current);
    const audio = renderNamedCharacter({
      character: current,
      wpm: settings.wpm,
      frequency: settings.frequency,
      gapSeconds: settings.gap,
      speechSamples: samples,
      tailSeconds: 0,
      sampleRate: SAMPLE_RATE,
    });
    const visible = state.settings.mode === "listen" || revealed;
    const name = visible ? current : "practice";
    downloadBlob(`${downloadStem(name, settings)}.wav`, new Blob([encodePcm16Wav(audio)], { type: "audio/wav" }));
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Could not build the audio file.");
  }
}

async function downloadSequence() {
  try {
    if (!sameSettings(lastSequence)) {
      lastSequence = makeSequence();
      els["sequence-transcript"].textContent = lastSequence.groupedText;
    }
    const sequence = lastSequence;
    const cache = new Map();
    for (const character of new Set(sequence.characters)) {
      cache.set(character, await player.speechSamples(character));
    }
    const audio = renderNamedSequence({
      characters: sequence.characters,
      wpm: sequence.settings.wpm,
      frequency: sequence.settings.frequency,
      gapSeconds: sequence.settings.gap,
      speechFor: (character) => cache.get(character),
    });
    downloadBlob(
      `${downloadStem("sequence", sequence.settings)}.wav`,
      new Blob([encodePcm16Wav(audio)], { type: "audio/wav" }),
    );
    setStatus("Sequence file downloaded. The transcript is under the sequence buttons.");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Could not build the sequence.");
  }
}

function downloadStem(name, settings) {
  return `laserham-${name}-${settings.wpm}wpm-${settings.frequency}hz-${settings.gap.toFixed(1)}s`;
}

function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function populateDownloads() {
  els["character-files"].replaceChildren(
    ...CHARACTERS.map((character) => {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = `audio/characters/${character}.wav`;
      link.download = `laserham-${character}.wav`;
      link.textContent = character;
      item.append(link);
      return item;
    }),
  );
  els["sequence-files"].replaceChildren(
    ...PRACTICE_SEQUENCES.map((sequence) => {
      const item = document.createElement("li");
      const title = document.createElement("h3");
      title.textContent = sequence.title;
      const description = document.createElement("p");
      description.textContent = `${sequence.description} ${sequence.length} characters.`;
      const audio = document.createElement("a");
      audio.href = `audio/sequences/${sequence.id}.wav`;
      audio.download = "";
      audio.textContent = "Audio";
      const transcript = document.createElement("a");
      transcript.href = `audio/sequences/${sequence.id}.txt`;
      transcript.download = "";
      transcript.textContent = "Transcript";
      const links = document.createElement("p");
      links.className = "link-row";
      links.append(audio, transcript);
      item.append(title, description, links);
      return item;
    }),
  );
}

function formatGap(gap) {
  if (gap === 0) return "0 seconds";
  if (gap === 1) return "1.0 second";
  return `${gap.toFixed(1)} seconds`;
}

function setStatus(message) {
  els.status.textContent = message;
}
