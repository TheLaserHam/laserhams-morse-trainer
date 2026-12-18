# LaserHam’s Morse Trainer

A free, open-source way to learn International Morse code. You hear the Morse sound of one character, and then its spoken name. Repeating that pair is how the sound and the character become the same thing in your ear.

This repository is two things:

- a static web app that runs in a modern browser, with no server and no account
- a set of audio files you can download and play anywhere

The code is [MIT](LICENSE). The audio is [Creative Commons Attribution 4.0](LICENSE-AUDIO).

## The learning method

1. Hear the Morse sound of a single character, sent at a steady speed.
2. Hear that character’s name almost immediately afterward.
3. When the name comes too quickly, lengthen the gap and try to say the character before the name does.
4. Start with two characters. Add another only when you know the ones you already have.

That last step is Koch’s approach: every new character is practiced at full speed, mixed in with the characters you already know, instead of starting from a slow alphabet and speeding up later.

The lesson order is the traditional Koch order with punctuation left out, because this version teaches A–Z and 0–9 only:

```
K M R S U A P T L O W I N J E F 0 Y V G 5 Q 9 Z H 3 8 B 4 2 7 C 1 D 6 X
```

The app starts on K and M. The “+” button adds the next character in that list.

There are three modes:

- **Listen** leaves the letter or digit on screen while you hear it.
- **Practice** hides it until the spoken name starts. You can then mark “I knew it” or “Not yet.”
- **Test** hides it until you type a character. The spoken name plays only after you answer, so it does not give the answer away. A test is 50 characters from the current lesson. The score starts at zero, and a correct answer adds one. A wrong answer leaves the score unchanged. At the end you see the score out of 50. Uppercase and lowercase letters count as the same answer.

## Run the app locally

The page is static. Any small web server will do. From this directory:

```bash
python3 -m http.server 8000
```

Open <http://localhost:8000>.

Opening `index.html` directly (`file://`) will not work. Browsers refuse to load the scripts and the audio that way.

There is no build step and no package install. The app does not phone home.

### What you can change

| Control | Range | Starts at |
| --- | --- | --- |
| Character speed | 5–40 words per minute | 20 WPM (a dit is 60 ms) |
| Tone | 400–1000 Hz | 600 Hz |
| Gap before the name | 0–5 seconds | 0.3 seconds |
| Text size | 87.5%–200% | 100% |
| Lesson size | 1–36 characters | 2 (K and M) |

Keyboard: Space plays or stops. N plays another character from the lesson.

You can also download the character you just heard, or a practice sequence, at the speed, tone, and gap you have set. The browser builds that file on your machine.

## Download the ready-made audio

The files under `audio/` were made at **20 WPM**, **600 Hz**, and a **0.3 second** gap, with the same voice the app uses.

- `audio/speech/` — the spoken name only, one file per character. The app plays these after the Morse sound.
- `audio/characters/` — Morse, the 0.3 second gap, then the name. One file each for A–Z and 0–9.
- `audio/sequences/` — practice sequences in the same shape, plus a text transcript of each one.
- `audio/manifest.json` — the voice, the settings, and the exact characters in each sequence.

| Sequence | What it is |
| --- | --- |
| `koch-start` | 20 characters using only K and M |
| `koch-six` | 30 characters from K, M, R, S, U, and A |
| `letters` | 30 characters from A–Z |
| `digits` | 20 characters from 0–9 |

Groups in the transcripts are for reading. The audio uses the same pause after every name.

## Morse timing

International Morse, the timing in ITU-R M.1677:

- dit: 1 unit
- dah: 3 units
- gap inside a character: 1 unit
- gap between characters: 3 units
- gap between words: 7 units

Speed uses the reference word PARIS, which is 50 units including the word space. One unit is `1.2 / WPM` seconds. At 20 WPM a dit is 60 ms, and PARIS takes 3 seconds. The tones are sine waves with a 5 ms fade so they do not click. The fade sits inside the unit, so the unit length does not change.

The gap before the spoken name is a separate control, in seconds. It is the time you get to recall the character. It is not a Morse timing unit.

## How the audio was generated

Every spoken name was synthesized once and saved. Playback does not use the browser’s speech synthesizer, because that voice changes from phone to phone.

| | |
| --- | --- |
| Engine | [eSpeak NG](https://github.com/espeak-ng/espeak-ng) 1.51 |
| Package that produced these files | `espeak-ng 1.51+dfsg-12build1` |
| Voice | `en-us`, English (America), male, voice file `gmw/en-US` |
| Command | `espeak-ng -v en-us -s 145 -p 42 -a 110 -w out.wav "<name>"` |
| Engine license | GNU GPL version 3 or later |
| Audio license | CC BY 4.0 |

The names are General American letter and digit names, written out so the synthesizer cannot misread a single letter. Z is “zee”. Zero is “zero”, not “oh”. The full list is `SPOKEN_NAMES` in `js/morse.js` and `audio/manifest.json`.

eSpeak NG builds the sound with formant synthesis from phonetic rules. It does not play a recording of a person, and these files do not contain the program’s source. This repository does not include eSpeak NG. The copyright in the recordings belongs to TheLaserHam, who licenses them under CC BY 4.0. The GPL covers the synthesizer. It does not claim output that is made from text you supply and that does not copy the program. That is the boundary described in the [Free Software Foundation’s GPL FAQ](https://www.gnu.org/licenses/gpl-faq.html#GPLOutput).

The Morse tones are generated by this project and are under the same CC BY 4.0 license.

To regenerate the files, install eSpeak NG 1.51 and run:

```bash
node scripts/generate-audio.mjs
```

A different build of eSpeak NG can change the recordings. The files in this repository are the ones to ship.

## Privacy

The app makes no network requests except loading its own files from the same origin. There is no analytics, no telemetry, and no third-party script, font, or image. A Content-Security-Policy on the page blocks anything else.

Scores and settings are stored in `localStorage` under the key `laserham-morse-trainer.v1`. Clearing progress, or clearing site data in the browser, removes them. Nothing is sent to a server because there isn’t one.

## Tests

```bash
node --test
```

Node.js 20 or newer. No packages are installed. The tests check:

- dit, dah, and intra-character timing for every letter and digit
- character gaps of 3 units and word gaps of 7, including the 50-unit PARIS word
- words-per-minute math, including a 3.000 second PARIS at 20 WPM and 22050 Hz
- Koch lesson order and seeded practice sequences
- that the shipped audio uses that timing: Morse energy, a silent gap, then the spoken name

GitHub Actions runs the same command on push and on pull requests. It does not deploy anything.

## Licenses

Two licenses, for two different parts of the project:

- **Code** — HTML, CSS, JavaScript, and the audio-generation script are under the [MIT License](LICENSE). Copyright (c) 2026 TheLaserHam.
- **Audio** — everything in `audio/` is under [CC BY 4.0](LICENSE-AUDIO). Copyright (c) 2026 TheLaserHam. Credit “LaserHam’s Morse Trainer” by TheLaserHam, spoken with eSpeak NG.

MIT does not apply to the audio. CC BY 4.0 does not replace the MIT license on the code.

## Layout

```
index.html              the trainer
css/styles.css          layout, including text size and dark mode
js/morse.js             Morse timing, Koch order, sequence generator
js/wav.js               tones and WAV encoding
js/player.js            browser playback
js/app.js               the page
js/progress.js          settings and local scores
audio/                  spoken names, mixes, and sequences
scripts/generate-audio.mjs
tests/                  node:test
```
