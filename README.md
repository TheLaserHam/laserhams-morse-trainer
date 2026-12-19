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

The lesson order is the traditional Koch order, including the five classic Koch punctuation marks, then the remaining ten ITU-R M.1677 punctuation characters:

```
K M R S U A P T L O W I . N J E F 0 Y , V G 5 / Q 9 Z H 3 8 B ? 4 2 7 C 1 D 6 X = + - ( ) : ; ' " @ !
```

The app starts on K and M. The “+” button adds the next character in that list. The lesson can grow from 1 to 51 characters.

There are five modes:

- **Listen** leaves the letter, digit, or punctuation mark on screen while you hear it.
- **Practice** hides it until the spoken name starts. You can then mark “I knew it” or “Not yet.”
- **Test** hides it until you type a character. The spoken name plays only after you answer, so it does not give the answer away. A test is 50 characters from the current lesson. The score starts at zero, and a correct answer adds one. A wrong answer leaves the score unchanged. At the end you see the score out of 50. Uppercase and lowercase letters count as the same answer. Punctuation must match exactly. Space does not submit an answer. On a phone, the text field and the punctuation keys both accept an answer.
- **Continuous Play** keeps the character on screen, like Listen. Press Play to start. After each character — the Morse sound, the gap, then the spoken name — it waits, then plays another character from the lesson. That wait is the gap plus 0.75 seconds, so it stays longer than the gap before the name no matter where you set the gap. The name stays grouped with the Morse that came before it. It continues until the time limit you choose: 1, 2, 5, or 10 minutes. The choice starts at 2 minutes and is saved with the other settings. When the limit is reached, the character already playing is allowed to finish, including its spoken name, and then playback stops. Press Stop to end sooner, including during the pause. Switching modes or leaving the page stops it as well.
- **Letters** shows A–Z, separately 0–9, and separately the 15 punctuation marks. Choose one. You hear its Morse sound, the gap, then its spoken name, using the voice, speed, and tone you have set. The character and its pattern stay on screen. Choosing another character stops the one that is playing. Stop, or leaving Letters, stops the sound.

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
| Voice | eSpeak NG, af_heart, or am_michael | eSpeak NG |
| Text size | 87.5%–200% | 100% |
| Lesson size | 1–51 characters | 2 (K and M) |
| Continuous Play | 1, 2, 5, or 10 minutes | 2 minutes |

Keyboard: Space plays or stops. In Continuous Play, Space starts the timed run or stops it early. N plays another character from the lesson. In Test, type the character, including punctuation. Space does not count as an answer. In Letters, type a letter, digit, or punctuation mark to choose it.

You can also download the character you just heard, or a practice sequence, at the speed, tone, and gap you have set. The browser builds that file on your machine.

## Download the ready-made audio

The files under `audio/voices/` were made at **20 WPM**, **600 Hz**, and a **0.3 second** gap. Each voice has the same set:

- `speech/` — the spoken name only, one file per character. The app plays these after the Morse sound.
- `characters/` — Morse, the 0.3 second gap, then the name. One file each for A–Z, 0–9, and the 15 punctuation marks. Letter and digit files keep the names `A.wav`–`Z.wav` and `0.wav`–`9.wav`. Punctuation files use lowercase slugs such as `period.wav`, `question.wav`, and `open-paren.wav`.
- `sequences/` — practice sequences in the same shape, plus a text transcript of each one.

`audio/manifest.json` lists the voices, the settings, and the exact characters in each sequence.

| Folder | Voice |
| --- | --- |
| `audio/voices/espeak-ng/` | eSpeak NG, en-us |
| `audio/voices/af-heart/` | Kokoro-82M, af_heart |
| `audio/voices/am-michael/` | Kokoro-82M, am_michael |

| Sequence | What it is |
| --- | --- |
| `koch-start` | 20 characters using only K and M |
| `koch-six` | 30 characters from K, M, R, S, U, and A |
| `letters` | 30 characters from A–Z |
| `digits` | 20 characters from 0–9 |
| `punctuation` | 20 characters from the 15 ITU punctuation marks |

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

Every spoken name was synthesized once and saved. Playback does not use the browser’s speech synthesizer, because that voice changes from phone to phone. The voice menu chooses which saved recording to play. eSpeak NG is the default.

The names are General American letter, digit, and punctuation names, written out so a synthesizer cannot misread a single letter. Z is “zee”. Zero is “zero”, not “oh”. Period is “period”. Question mark is “question mark”. All three voices say that same list. It is `SPOKEN_NAMES` in `js/morse.js` and `audio/manifest.json`.

### eSpeak NG

| | |
| --- | --- |
| Engine | [eSpeak NG](https://github.com/espeak-ng/espeak-ng) 1.51 |
| Package that produced these files | `espeak-ng 1.51+dfsg-12build1` |
| Voice | `en-us`, English (America), male, voice file `gmw/en-US` |
| Command | `espeak-ng -v en-us -s 145 -p 42 -a 110 -w out.wav "<name>"` |
| Engine license | GNU GPL version 3 or later |
| Audio license | CC BY 4.0 |

eSpeak NG builds the sound with formant synthesis from phonetic rules. It does not play a recording of a person, and these files do not contain the program’s source. This repository does not include eSpeak NG. The copyright in the recordings belongs to TheLaserHam, who licenses them under CC BY 4.0. The GPL covers the synthesizer. It does not claim output that is made from text you supply and that does not copy the program. That is the boundary described in the [Free Software Foundation’s GPL FAQ](https://www.gnu.org/licenses/gpl-faq.html#GPLOutput).

### Kokoro-82M

| | |
| --- | --- |
| Engine | [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) |
| Package that produced these files | `kokoro` 0.9.4, model repo `hexgrad/Kokoro-82M` |
| Voices | `af_heart` (American English, female) and `am_michael` (American English, male) |
| Not included | `af_bella` |
| Command | Kokoro American English pipeline, `speed=1.0`, 24000 Hz, then resampled to 22050 Hz |
| Engine and voice license | Apache 2.0 |
| Audio license | CC BY 4.0 |

Kokoro-82M is a neural speech model. Apache 2.0 covers the model and the published voices. It does not take the recordings we made from our word list. Those recordings are TheLaserHam’s and are under CC BY 4.0, the same as the eSpeak recordings and the Morse tones.

Kokoro’s native sample rate is 24000 Hz. These files are stored at 22050 Hz so they mix with the Morse tones on the same clock. A few words use a different input from the shared spelling. am_michael’s R is the text “ar”, which that voice says as a stressed “ar”; “are” made it start with a dark sound. am_michael’s A is `[ay](/ˈeɪ/)`, the phonemes ˈeɪ, the same input as af_heart’s A; “ay” made that voice use the same sound as “eye”. am_michael’s H is `[aitch](/ˈeɪʧ/)`, I is `[eye](/ˈaɪ/)`, and O is `[oh](/oʊ/)`. am_michael’s E is “letter E”, kept from the rising zero crossing nearest 450 ms with a 7 ms fade-in. am_michael’s 6 is “number six”, kept from the rising zero crossing nearest 432 ms with a 5 ms fade-in. am_michael’s @ is `[at](/ˈæt/), [sign](/saɪn/)`, the Candidate 4 reading George chose. Each of those cuts adds 20 ms of silence before the word and 50 ms after. af_heart’s E is not the word “ee”. It is the vowel from that voice’s own B, after the b, lengthened by repeating 24 pitch cycles from the steady middle, with a short fade at each end. af_heart’s H is the text “aitch, okay”, cut at 326 ms. af_heart’s 6 is the text “6.”, cut at 397 ms. af_heart’s 9 is the text “9.”. Each of those cuts keeps the start, fades out, and adds 20 ms of silence before the word and 50 ms after. af_heart’s K is `[kay](/keɪ/)`, the phonemes keɪ with no stress mark; “kay” made that voice sound like “tay”. af_heart’s A is `[ay](/ˈeɪ/)`, the phonemes ˈeɪ; “ay” made that voice use the same sound as “eye”. eSpeak NG’s A is the spelling “eigh”, which that voice says as ˈeɪ; “ay” made it say ˈaɪ, the same sound as “eye”. Each other word uses the shared spelling. The Morse tone and the three voices are then set to the same loudness. Loudness is K-weighted, the curve in ITU-R BS.1770, and it is measured on the sounding audio only, so the silent gaps do not count. One gain is used for a whole voice, which keeps the shape of each word. The tone is lowered to that level. Raising the voices up to the old tone would have clipped them. A gain that would push a peak above 0.95 stops there.

To regenerate every voice, install eSpeak NG, Python 3, and `kokoro` 0.9.4, then run:

```bash
node scripts/generate-audio.mjs --espeak
```

Without `--espeak`, the command keeps the eSpeak files already in the tree and rebuilds the two Kokoro voices. A different build of either synthesizer can change the recordings. The files in this repository are the ones to ship.

To add or rebuild only the punctuation recordings, without rewriting the approved A–Z and 0–9 files:

```bash
node scripts/generate-audio.mjs --punctuation
```

That command matches each new punctuation set to the median K-weighted loudness of that voice’s existing letter and digit recordings.

## Privacy

The app makes no network requests except loading its own files from the same origin. There is no analytics, no telemetry, and no third-party script, font, or image. A Content-Security-Policy on the page blocks anything else.

Scores and settings, including the Continuous Play time limit, are stored in `localStorage` under the key `laserham-morse-trainer.v1`. Clearing progress, or clearing site data in the browser, removes them. Nothing is sent to a server because there isn’t one.

## Tests

```bash
node --test
```

Node.js 20 or newer. No packages are installed. The tests check:

- dit, dah, and intra-character timing for every letter, digit, and ITU punctuation mark
- character gaps of 3 units and word gaps of 7, including the 50-unit PARIS word
- words-per-minute math, including a 3.000 second PARIS at 20 WPM and 22050 Hz
- Koch lesson order, including punctuation, and seeded practice sequences
- voice choice: eSpeak NG is the default, af_heart and am_michael are offered, and af_bella is not
- Continuous Play time limits of 1, 2, 5, and 10 minutes, automatic advance after each character, a pause after each spoken name that stays longer than the gap, stopping at the limit, and stopping early
- Letters mode: A–Z, 0–9, and punctuation are offered separately, and the choice is stored
- Test mode accepts punctuation, and a stored lesson can grow to 51 characters
- that each shipped voice has speech, character mixes, and sequences, with a silent gap, including slug-named punctuation files
- K-weighted loudness: the Morse tone and the median of each voice match, within 1 LU

GitHub Actions runs the same command on push and on pull requests. It does not deploy anything.

## Licenses

Two licenses, for two different parts of the project:

- **Code** — HTML, CSS, JavaScript, and the audio-generation script are under the [MIT License](LICENSE). Copyright (c) 2026 TheLaserHam.
- **Audio** — everything in `audio/` is under [CC BY 4.0](LICENSE-AUDIO). Copyright (c) 2026 TheLaserHam. Credit “LaserHam’s Morse Trainer” by TheLaserHam, spoken with eSpeak NG and Kokoro-82M.

MIT does not apply to the audio. CC BY 4.0 does not replace the MIT license on the code.

## Layout

```
index.html              the trainer
css/styles.css          layout, including text size and dark mode
js/morse.js             Morse timing, Koch order, punctuation, sequence generator
js/voices.js            eSpeak NG, af_heart, and am_michael
js/wav.js               tones and WAV encoding
js/loudness.js          K-weighted loudness of the tone and the voices
js/player.js            browser playback
js/continuous.js        Continuous Play time limits
js/app.js               the page
js/progress.js          settings and local scores
audio/voices/           spoken names, mixes, and sequences for each voice
scripts/generate-audio.mjs
scripts/generate_kokoro.py
tests/                  node:test
```
