// LaserHam’s Morse Trainer — page behavior. MIT License, see LICENSE.

import {
  CHARACTERS,
  DIGITS,
  KOCH_ORDER,
  LETTERS,
  PRACTICE_SEQUENCES,
  PUNCTUATION,
  characterFileStem,
  characterKindLabel,
  generateSequence,
  kochAlphabet,
  normalizeCharacter,
  patternMarks,
  patternWords,
  SAMPLE_RATE,
  unitMilliseconds,
} from "./morse.js";
import {
  advanceContinuous,
  continuousLimitLabel,
  createContinuousRun,
  formatRemaining,
  startNamePause,
} from "./continuous.js";
import { createPlayer } from "./player.js";
import { recordAttempt, sanitizeState, STORAGE_KEY, textScale } from "./progress.js";
import { TEST_LENGTH, answersMatch, emptyTest, gradeAnswer, pickTestCharacter } from "./scoring.js";
import { encodePcm16Wav, renderNamedCharacter, renderNamedSequence } from "./wav.js";
import { VOICES, voiceById } from "./voices.js";

const player = createPlayer();
const els = Object.fromEntries(
  [
    "mode-listen",
    "mode-practice",
    "mode-test",
    "mode-continuous",
    "mode-letters",
    "mode-help",
    "letter-panel",
    "letter-grid",
    "digit-grid",
    "punctuation-grid",
    "lesson",
    "continuous-panel",
    "continuous-limit",
    "continuous-remaining",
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
    "test-panel",
    "test-score",
    "test-count",
    "test-answer",
    "test-keys",
    "wpm",
    "wpm-value",
    "frequency",
    "frequency-value",
    "gap",
    "gap-value",
    "voice",
    "voice-detail",
    "voice-downloads",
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
    "status",
    "keyboard-help",
  ].map((id) => [id, document.getElementById(id)]),
);

let state = loadState();
let alphabet = kochAlphabet(state.settings.kochCount);
let current = alphabet[0];
let revealed = showsCharacter(state.settings.mode);
let playing = false;
let playId = 0;
let sequenceLabel = "";
let clearArmed = false;
let lastSequence = null;
let testPhase = "idle";
let testPrompt = "";
let continuousRun = null;
let continuousTicker = null;
let continuousPause = null;
let continuousNote = "";
let continuousLimitAnnounced = false;

init();

function init() {
  buildPicker();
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
  els["mode-test"].addEventListener("click", () => setMode("test"));
  els["mode-continuous"].addEventListener("click", () => setMode("continuous"));
  els["mode-letters"].addEventListener("click", () => setMode("letters"));
  els["koch-count"].addEventListener("input", () => setKoch(Number(els["koch-count"].value)));
  els["koch-dec"].addEventListener("click", () => setKoch(state.settings.kochCount - 1));
  els["koch-inc"].addEventListener("click", () => setKoch(state.settings.kochCount + 1));
  els["play-button"].addEventListener("click", onPlayButton);
  els["next-button"].addEventListener("click", () => void playNext());
  els["test-answer"].addEventListener("input", onTestInput);
  els["knew-button"].addEventListener("click", () => mark(true));
  els["missed-button"].addEventListener("click", () => mark(false));
  els.wpm.addEventListener("input", () => updateSound("wpm", Number(els.wpm.value)));
  els.frequency.addEventListener("input", () => updateSound("frequency", Number(els.frequency.value)));
  els.gap.addEventListener("input", () => updateSound("gap", Number(els.gap.value)));
  els["continuous-limit"].addEventListener("change", () => {
    state.settings.continuousMinutes = Number(els["continuous-limit"].value);
    state.settings = sanitizeState(state).settings;
    continuousNote = "";
    persist();
    applySettings();
    render();
  });
  els.voice.addEventListener("change", () => {
    state.settings.voice = els.voice.value;
    state.settings = sanitizeState(state).settings;
    persist();
    applySettings();
    populateDownloads();
  });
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
  window.addEventListener("pagehide", () => {
    const wasContinuous = Boolean(continuousRun?.running) || (playing && state.settings.mode === "continuous");
    haltAudio();
    render();
    if (wasContinuous) setStatus("Continuous Play stopped.");
  });
}

function onKeydown(event) {
  if (state.settings.mode === "letters") {
    onLettersKey(event);
    return;
  }
  if (state.settings.mode === "test") {
    if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
    if (event.target === els["test-answer"]) return;
    if (testPhase === "question" && event.key.length === 1 && event.key !== " ") {
      event.preventDefault();
      submitTestAnswer(event.key);
    }
    return;
  }
  const tag = event.target?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON") return;
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key === " " || event.code === "Space") {
    event.preventDefault();
    onPlayButton();
  } else if (event.key === "n" || event.key === "N") {
    event.preventDefault();
    void playNext();
  }
}

function applySettings() {
  const { settings } = state;
  els["mode-listen"].setAttribute("aria-pressed", String(settings.mode === "listen"));
  els["mode-practice"].setAttribute("aria-pressed", String(settings.mode === "practice"));
  els["mode-test"].setAttribute("aria-pressed", String(settings.mode === "test"));
  els["mode-continuous"].setAttribute("aria-pressed", String(settings.mode === "continuous"));
  els["mode-letters"].setAttribute("aria-pressed", String(settings.mode === "letters"));
  els["koch-count"].value = String(settings.kochCount);
  els.wpm.value = String(settings.wpm);
  els.frequency.value = String(settings.frequency);
  els.gap.value = String(settings.gap);
  els["sequence-length"].value = String(settings.sequenceLength);
  els["continuous-limit"].value = String(settings.continuousMinutes);
  els.voice.value = settings.voice;
  const selectedVoice = voiceById(settings.voice);
  els["voice-detail"].textContent = `${selectedVoice.detail} Engine: ${selectedVoice.engine}. Engine license: ${selectedVoice.license}. The recording is CC BY 4.0.`;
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
  if (state.settings.mode !== "letters" && !alphabet.includes(current)) current = alphabet[0];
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
      ? "This lesson includes every letter, digit, and punctuation mark."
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
  els["character-kind"].textContent = show ? characterKindLabel(current) : "";
  els["character-glyph"].textContent = show ? current : "Listen";
  els["character-glyph"].classList.toggle("is-placeholder", !show);
  els["character-pattern"].textContent = show ? patternMarks(current) : "";
  els["session-label"].textContent = sequenceLabel;

  const mode = state.settings.mode;
  const testing = mode === "test";
  const practice = mode === "practice";
  const showFinal = testing && state.test.finished;
  if (showFinal) {
    els["character-card"].dataset.revealed = "true";
    els["character-kind"].textContent = "Final score";
    els["character-glyph"].textContent = String(state.test.score);
    els["character-glyph"].classList.remove("is-placeholder");
    els["character-pattern"].textContent = "";
    els["session-label"].textContent = `out of ${TEST_LENGTH}`;
  } else if (testing && testPhase === "idle") {
    els["character-glyph"].textContent = "Test";
  }
  els["session-label"].classList.toggle("is-correct", testing && testPhase === "feedback" && sequenceLabel === "Correct");
  els["session-label"].classList.toggle("is-miss", testing && testPhase === "feedback" && sequenceLabel === "Not quite");
  const continuous = mode === "continuous";
  const continuousActive = Boolean(continuousRun?.running);
  if (testing) {
    const label = testPlayLabel();
    els["play-button"].textContent = label;
    els["play-button"].disabled = testPhase === "feedback";
    els["play-button"].setAttribute("aria-label", label);
  } else {
    const active = playing || continuousActive;
    els["play-button"].disabled = false;
    els["play-button"].textContent = active ? "Stop" : "Play";
    const letters = mode === "letters";
    const playLabel = continuous
      ? active
        ? "Stop Continuous Play"
        : "Start Continuous Play"
      : letters
        ? active
          ? "Stop"
          : "Play the selected character"
        : active
          ? "Stop audio"
          : "Play Morse, then the spoken name";
    els["play-button"].setAttribute("aria-label", playLabel);
  }
  els["next-button"].hidden = testing || mode === "letters";
  els["next-button"].disabled = continuousActive && continuousRun.limitReached(Date.now());
  els["sequence-play"].disabled = playing || testing || continuousActive;
  els["download-current"].disabled = testing && testPhase === "question";
  els["score-row"].hidden = !practice;
  els["knew-button"].disabled = !practice || !revealed;
  els["missed-button"].disabled = !practice || !revealed;
  els["test-panel"].hidden = !testing;
  els["continuous-panel"].hidden = !continuous;
  els["continuous-limit"].disabled = continuousActive;
  if (continuous && continuousActive) {
    els["continuous-remaining"].textContent = formatRemaining(continuousRun.remainingMs(Date.now()));
  } else if (continuous && continuousNote === "finished") {
    els["continuous-remaining"].textContent = "Continuous Play finished.";
  } else if (continuous) {
    els["continuous-remaining"].textContent = `Time limit: ${continuousLimitLabel(state.settings.continuousMinutes)}.`;
  }
  els["test-score"].textContent = showFinal
    ? `${state.test.score} out of ${TEST_LENGTH}`
    : `Score ${state.test.score}`;
  els["test-count"].textContent = testCountLabel();
  els["test-answer"].disabled = !testing || !state.test.active || state.test.finished;
  const lessonPunctuation = alphabet.filter((character) => PUNCTUATION.includes(character));
  els["test-keys"].hidden = !testing || testPhase !== "question" || lessonPunctuation.length === 0;
  for (const button of els["test-keys"].querySelectorAll("button")) {
    const inLesson = alphabet.includes(button.dataset.character);
    button.hidden = !inLesson;
    button.disabled = testPhase !== "question" || !inLesson;
  }
  els["test-answer"].placeholder = testPhase === "question" ? "Type what you heard" : "Press Start test";
  els["mode-help"].textContent = modeHelp(mode);
  els["keyboard-help"].textContent = testing
    ? "Type a letter, digit, or punctuation mark. Replay hears the Morse again without showing the answer."
    : mode === "letters"
      ? "Choose a letter, digit, or punctuation mark, or type it. Space plays or stops the selected character."
      : continuous
        ? "Keyboard: Space starts or stops Continuous Play. N plays the next character."
        : "Keyboard: Space plays or stops. N plays the next character.";
  markPicker(mode);
  const kind = characterKindLabel(current);
  const cardLabel = showFinal
    ? `Final score ${state.test.score} out of ${TEST_LENGTH}`
    : show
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
  testPhase = "idle";
  state.settings.mode = mode;
  revealed = showsCharacter(mode);
  persist();
  render();
  if (mode === "test" && state.test.finished) {
    setStatus(`Final score ${state.test.score} out of ${TEST_LENGTH}.`);
    return;
  }
  const messages = {
    listen: "Listen mode. The character stays on screen.",
    practice: "Practice mode. The character stays hidden until its name.",
    test: "Test mode. Type the character. The name is spoken after you answer.",
    continuous: "Continuous Play. Press Play. It plays the next character until the time limit.",
    letters: "Letters. Choose a letter, digit, or punctuation mark to hear its Morse sound and spoken name.",
  };
  setStatus(messages[mode]);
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
  revealed = showsCharacter(state.settings.mode);
  if (state.settings.mode === "test") {
    testPhase = "idle";
    revealed = false;
  }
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
  state.test = emptyTest();
  testPhase = "idle";
  testPrompt = "";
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
  if (testPhase === "question" || testPhase === "feedback") testPhase = "idle";
  abandonContinuous();
  continuousNote = "";
}

function clearContinuousPause() {
  if (continuousPause) {
    continuousPause.cancel(clearTimeout);
    continuousPause = null;
  }
}

function abandonContinuous() {
  if (continuousRun?.running) continuousRun.stopEarly();
  clearContinuousPause();
  if (continuousTicker !== null) {
    clearInterval(continuousTicker);
    continuousTicker = null;
  }
  continuousRun = null;
  continuousLimitAnnounced = false;
}

function onPlayButton() {
  if (state.settings.mode === "test") {
    void onTestPlay();
    return;
  }
  if (state.settings.mode === "continuous") {
    if (continuousRun?.running || playing) stopContinuousEarly();
    else startContinuous();
    return;
  }
  if (playing) stopPlayback("Stopped.");
  else void playCurrent();
}

function startContinuous() {
  if (state.settings.mode !== "continuous") return;
  disarmClear();
  abandonContinuous();
  continuousNote = "";
  continuousRun = createContinuousRun({
    minutes: state.settings.continuousMinutes,
    startedAt: Date.now(),
  });
  continuousTicker = setInterval(refreshContinuousClock, 250);
  refreshContinuousClock();
  void playCurrent();
}

function stopContinuousEarly() {
  const timed = Boolean(continuousRun?.running);
  stopPlayback(timed ? "Continuous Play stopped." : "Stopped.");
}

function refreshContinuousClock() {
  if (!continuousRun?.running) return;
  const now = Date.now();
  const remaining = continuousRun.remainingMs(now);
  els["continuous-remaining"].textContent = formatRemaining(remaining);
  const timeUp = continuousRun.limitReached(now);
  els["next-button"].disabled = timeUp;
  if (timeUp && continuousPause) {
    finishContinuousAtLimit();
    return;
  }
  if (timeUp && playing && !continuousLimitAnnounced) {
    continuousLimitAnnounced = true;
    setStatus("Time is up. Finishing this character.");
  }
}

function scheduleContinuousPause() {
  playing = false;
  sequenceLabel = "";
  clearContinuousPause();
  render();
  continuousPause = startNamePause(state.settings.gap, (delayMs, run) => setTimeout(run, delayMs), () => {
    continuousPause = null;
    if (!continuousRun?.running || state.settings.mode !== "continuous") return;
    if (continuousRun.limitReached(Date.now())) {
      finishContinuousAtLimit();
      return;
    }
    void playAnotherCharacter();
  });
}

function finishContinuousAtLimit() {
  if (continuousRun?.running) continuousRun.characterFinished(Date.now());
  abandonContinuous();
  continuousNote = "finished";
  playing = false;
  sequenceLabel = "";
  render();
  setStatus("Continuous Play finished.");
}

function stopPlayback(status) {
  disarmClear();
  haltAudio();
  render();
  if (status) setStatus(status);
}

async function playCurrent() {
  if (state.settings.mode === "test") return;
  await playList([current], { single: true, settings: { ...state.settings } });
}

async function playNext() {
  if (state.settings.mode === "test") return;
  if (continuousRun?.running && continuousRun.limitReached(Date.now())) return;
  await playAnotherCharacter();
}

async function playAnotherCharacter() {
  disarmClear();
  const pool = kochAlphabet(state.settings.kochCount);
  const index = Math.floor(Math.random() * pool.length);
  current = pool[index];
  await playList([current], { single: true, settings: { ...state.settings } });
}

async function playSequence() {
  if (state.settings.mode === "test") return;
  if (continuousRun?.running) {
    abandonContinuous();
    continuousNote = "";
  }
  disarmClear();
  const sequence = makeSequence();
  lastSequence = sequence;
  els["sequence-transcript"].textContent = sequence.groupedText;
  await playList(sequence.characters, { single: false, settings: sequence.settings });
}

async function playList(characters, { single, settings }) {
  clearContinuousPause();
  const id = ++playId;
  player.stop();
  playing = true;
  sequenceLabel = "";
  if (!continuousRun?.running) continuousNote = "";
  const visible = showsCharacter(settings.mode);
  if (visible) current = characters[0];
  revealed = visible;
  render();
  setStatus(statusForCharacter(settings, single, current, ""));
  try {
    await player.playCharacters(characters, settings, {
      onMorse(character, index) {
        if (id !== playId) return;
        sequenceLabel = single ? "" : `${index + 1} of ${characters.length}`;
        if (showsCharacter(settings.mode)) {
          current = character;
          revealed = true;
        } else {
          revealed = false;
        }
        render();
        if (continuousRun?.running && continuousRun.limitReached(Date.now())) {
          continuousLimitAnnounced = true;
          setStatus("Time is up. Finishing this character.");
        } else {
          setStatus(statusForCharacter(settings, single, character, sequenceLabel));
        }
      },
      onSpeech(character, index) {
        if (id !== playId) return;
        current = character;
        revealed = true;
        sequenceLabel = single ? "" : `${index + 1} of ${characters.length}`;
        render();
        if (continuousRun?.running && continuousRun.limitReached(Date.now())) {
          continuousLimitAnnounced = true;
          setStatus("Time is up. Finishing this character.");
        } else {
          setStatus(single ? character : `${index + 1} of ${characters.length}, ${character}`);
        }
      },
      onEnd() {
        if (id !== playId) return;
        if (single && state.settings.mode === "continuous" && continuousRun?.running) {
          const decision = advanceContinuous(continuousRun, Date.now(), () => {
            scheduleContinuousPause();
          });
          if (decision.advance) return;
          finishContinuousAtLimit();
          return;
        }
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
    abandonContinuous();
    continuousNote = "";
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
    saved.kochCount === current.kochCount &&
    saved.voice === current.voice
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
    const samples = await player.speechSamples(current, settings.voice);
    const audio = renderNamedCharacter({
      character: current,
      wpm: settings.wpm,
      frequency: settings.frequency,
      gapSeconds: settings.gap,
      speechSamples: samples,
      tailSeconds: 0,
      sampleRate: SAMPLE_RATE,
    });
    const visible = showsCharacter(state.settings.mode) || (revealed && state.settings.mode !== "test");
    const name = visible ? characterFileStem(current) : "practice";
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
      cache.set(character, await player.speechSamples(character, sequence.settings.voice));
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
  return `laserham-${settings.voice}-${name}-${settings.wpm}wpm-${settings.frequency}hz-${settings.gap.toFixed(1)}s`;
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
  const root = els["voice-downloads"];
  root.replaceChildren();
  for (const voice of VOICES) {
    const section = document.createElement("section");
    section.className = "voice-pack";
    const title = document.createElement("h3");
    title.textContent = voice.label;
    const detail = document.createElement("p");
    detail.textContent = `${voice.detail} These files use this voice.`;
    const charactersHeading = document.createElement("h4");
    charactersHeading.textContent = "Characters";
    const files = document.createElement("ul");
    files.className = "files";
    for (const character of CHARACTERS) {
      const item = document.createElement("li");
      const link = document.createElement("a");
      const stem = characterFileStem(character);
      link.href = `${voice.directory}/characters/${stem}.wav`;
      link.download = `laserham-${voice.id}-${stem}.wav`;
      link.textContent = character;
      link.setAttribute("aria-label", `${characterKindLabel(character)} ${character}`);
      item.append(link);
      files.append(item);
    }
    const sequencesHeading = document.createElement("h4");
    sequencesHeading.textContent = "Practice sequences";
    const sequences = document.createElement("ul");
    sequences.className = "sequences";
    for (const sequence of PRACTICE_SEQUENCES) {
      const item = document.createElement("li");
      const heading = document.createElement("h3");
      heading.textContent = sequence.title;
      const description = document.createElement("p");
      description.textContent = `${sequence.description} ${sequence.length} characters.`;
      const audio = document.createElement("a");
      audio.href = `${voice.directory}/sequences/${sequence.id}.wav`;
      audio.download = "";
      audio.textContent = "Audio";
      const transcript = document.createElement("a");
      transcript.href = `${voice.directory}/sequences/${sequence.id}.txt`;
      transcript.download = "";
      transcript.textContent = "Transcript";
      const links = document.createElement("p");
      links.className = "link-row";
      links.append(audio, transcript);
      item.append(heading, description, links);
      sequences.append(item);
    }
    section.append(title, detail, charactersHeading, files, sequencesHeading, sequences);
    root.append(section);
  }
}

function formatGap(gap) {
  if (gap === 0) return "0 seconds";
  if (gap === 1) return "1.0 second";
  return `${gap.toFixed(1)} seconds`;
}

function setStatus(message) {
  els.status.textContent = message;
}

function showsCharacter(mode) {
  return mode === "listen" || mode === "continuous" || mode === "letters";
}

function buildPicker() {
  fillPicker(els["letter-grid"], LETTERS, "Letter");
  fillPicker(els["digit-grid"], DIGITS, "Digit");
  fillPicker(els["punctuation-grid"], PUNCTUATION, "Punctuation");
  fillPicker(els["test-keys"], PUNCTUATION, "Punctuation");
}

function fillPicker(root, characters, kind) {
  root.replaceChildren(
    ...characters.map((character) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "picker-key";
      button.dataset.character = character;
      button.textContent = character;
      button.setAttribute("aria-pressed", "false");
      button.setAttribute("aria-label", `${kind} ${character}`);
      button.addEventListener("click", () => {
        if (root === els["test-keys"]) submitTestAnswer(character);
        else playChosen(character);
      });
      return button;
    }),
  );
}

function markPicker(mode) {
  const picking = mode === "letters";
  els["letter-panel"].hidden = !picking;
  els.lesson.hidden = picking;
  if (!picking) return;
  for (const button of els["letter-panel"].querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(button.dataset.character === current));
  }
}

function playChosen(character) {
  if (state.settings.mode !== "letters") return;
  disarmClear();
  current = normalizeCharacter(character);
  revealed = true;
  void playList([current], { single: true, settings: { ...state.settings } });
}

function onLettersKey(event) {
  if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
  const tag = event.target?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON") return;
  if (event.key === " " || event.code === "Space") {
    event.preventDefault();
    onPlayButton();
    return;
  }
  if (event.key.length !== 1) return;
  let character;
  try {
    character = normalizeCharacter(event.key);
  } catch {
    return;
  }
  event.preventDefault();
  playChosen(character);
}

function statusForCharacter(settings, single, character, label) {
  if (!showsCharacter(settings.mode)) {
    if (single || !label) return "Listen.";
    return `${label}. Listen.`;
  }
  if (single || !label) return `Playing ${character}.`;
  return `${label}, playing ${character}.`;
}

function modeHelp(mode) {
  if (mode === "practice") return "Practice hides the character until the name is spoken.";
  if (mode === "test") {
    return `Test hides the character until you type it. Each test is ${TEST_LENGTH} attempts from this lesson. A correct answer adds one. The name plays after you answer.`;
  }
  if (mode === "continuous") {
    return "Continuous Play keeps the character on screen. After each spoken name, a pause longer than the gap comes before the next Morse sound, so the name stays with the Morse you just heard. It plays until the time limit. A character already playing finishes when time is up. Press Stop to end sooner.";
  }
  if (mode === "letters") {
    return "Letters shows every letter, digit, and punctuation mark. Choose one to hear its Morse sound, the gap, then its spoken name.";
  }
  return "Listen keeps the character on screen. The spoken name follows the Morse.";
}

function testPlayLabel() {
  if (testPhase === "question") return "Replay";
  if (state.test.active && !state.test.finished && state.test.attempts > 0) return "Continue test";
  return "Start test";
}

function testCountLabel() {
  if (state.test.finished || testPhase === "done") return `${TEST_LENGTH} attempts`;
  if (testPhase === "feedback") return `${state.test.attempts} of ${TEST_LENGTH}`;
  if (!state.test.active && state.test.attempts === 0) return `${TEST_LENGTH} attempts`;
  return `${Math.min(TEST_LENGTH, state.test.attempts + 1)} of ${TEST_LENGTH}`;
}

function onTestPlay() {
  if (testPhase === "feedback") return;
  disarmClear();
  if (testPhase === "question") {
    void playTestMorse();
    return;
  }
  if (!state.test.active || state.test.finished) {
    state.test = { score: 0, attempts: 0, active: true, finished: false };
    testPrompt = "";
    persist();
  }
  void beginQuestion();
}

function onTestInput() {
  const value = els["test-answer"].value;
  els["test-answer"].value = "";
  if (testPhase !== "question") return;
  const typed = [...value].find((character) => {
    try {
      normalizeCharacter(character);
      return true;
    } catch {
      return false;
    }
  });
  if (typed) submitTestAnswer(typed);
}

function submitTestAnswer(typed) {
  if (testPhase !== "question" || !testPrompt) return;
  const result = gradeAnswer(state.test, testPrompt, typed);
  if (!result.accepted) return;
  state.test = {
    score: result.score,
    attempts: result.attempts,
    active: result.active,
    finished: result.finished,
  };
  current = testPrompt;
  revealed = true;
  testPhase = "feedback";
  sequenceLabel = result.correct ? "Correct" : "Not quite";
  persist();
  render();
  setStatus(result.correct ? `Correct. ${testPrompt}.` : `Not quite. It was ${testPrompt}.`);
  void playTestSpeech();
}

async function beginQuestion() {
  if (state.settings.mode !== "test") return;
  if (state.test.finished || state.test.attempts >= TEST_LENGTH) {
    testPhase = "done";
    revealed = false;
    sequenceLabel = "";
    render();
    setStatus(`Final score ${state.test.score} out of ${TEST_LENGTH}.`);
    return;
  }
  testPrompt = pickTestCharacter(kochAlphabet(state.settings.kochCount), Math.random);
  revealed = false;
  sequenceLabel = "";
  testPhase = "question";
  render();
  els["test-answer"].focus();
  setStatus(`Attempt ${state.test.attempts + 1} of ${TEST_LENGTH}. Listen, then type.`);
  await playTestMorse();
}

async function playTestMorse() {
  const id = ++playId;
  const prompt = testPrompt;
  playing = true;
  render();
  try {
    await player.playMorse(prompt, state.settings, {
      onEnd() {
        if (id !== playId) return;
        playing = false;
        if (testPhase === "question") render();
      },
    });
  } catch (error) {
    if (id !== playId) return;
    playing = false;
    render();
    setStatus(error instanceof Error ? error.message : "Audio could not play.");
  }
}

async function playTestSpeech() {
  const id = ++playId;
  const prompt = testPrompt;
  playing = true;
  render();
  const advance = () => {
    if (id !== playId) return;
    playing = false;
    if (state.test.finished) {
      testPhase = "done";
      revealed = false;
      sequenceLabel = "";
      render();
      setStatus(`Final score ${state.test.score} out of ${TEST_LENGTH}.`);
      return;
    }
    void beginQuestion();
  };
  try {
    await player.playSpeech(prompt, state.settings.voice, { onEnd: advance });
  } catch (error) {
    if (id !== playId) return;
    playing = false;
    setStatus(error instanceof Error ? error.message : "The spoken name could not play.");
    advance();
  }
}
