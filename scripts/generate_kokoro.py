#!/usr/bin/env python3
"""Synthesize spoken names with Kokoro-82M.

Writes 24 kHz mono WAV files for af_heart and am_michael. The Node generator
resamples them to 22050 Hz and matches their loudness to eSpeak NG.

Kokoro-82M and these voices are Apache 2.0. The recordings we ship are CC BY 4.0.

am_michael's @ is the Candidate 4 reading George chose:
[at](/ˈæt/), [sign](/saɪn/)
"""

from __future__ import annotations

import argparse
import json
import wave
from pathlib import Path

import numpy as np

# George chose this am_michael reading for @. generate-audio.mjs already
# writes the same override into names.json; this table keeps a direct run matching.
CHOSEN_OVERRIDES = {
    "am_michael": {
        "@": "[at](/ˈæt/), [sign](/saɪn/)",
    },
}


def enable_kokoro_import():
    """torch 2.16 in this environment has no torch.jit.script, which spaCy's
    optional transformer extra expects while it is imported. Kokoro's American
    English pipeline does not need that decorator to synthesize speech."""
    import torch

    if hasattr(torch, "jit") and not hasattr(torch.jit, "script"):

        def script(obj=None, *args, **kwargs):
            if obj is None:
                return lambda fn: fn
            return obj

        torch.jit.script = script


def write_wav(path: Path, audio: np.ndarray, sample_rate: int) -> None:
    audio = np.asarray(audio, dtype=np.float32).reshape(-1)
    audio = np.clip(audio, -1, 1)
    pcm = (audio * 32767).astype(np.int16)
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(sample_rate)
        handle.writeframes(pcm.tobytes())


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--names", required=True, help="JSON file of {character: spoken name}")
    parser.add_argument("--out", required=True, help="Directory for raw 24 kHz WAV files")
    parser.add_argument("--meta", required=True, help="Where to write generation metadata JSON")
    args = parser.parse_args()

    enable_kokoro_import()
    import kokoro
    from kokoro import KPipeline

    payload = json.loads(Path(args.names).read_text())
    if isinstance(payload, dict) and "names" in payload:
        names = payload["names"]
        overrides = payload.get("overrides", {})
        stems = payload.get("stems", {})
    else:
        names = payload
        overrides = {}
        stems = {}
    voices = ("af_heart", "am_michael")
    sample_rate = 24000
    speed = 1.0
    out = Path(args.out)
    pipeline = KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M")

    for voice in voices:
        voice_text = {**CHOSEN_OVERRIDES.get(voice, {}), **overrides.get(voice, {})}
        for character, spoken in names.items():
            text = voice_text.get(character, spoken)
            chunks = []
            for result in pipeline(text, voice=voice, speed=speed):
                audio = result.output.audio if result.output is not None else None
                if audio is None:
                    continue
                if hasattr(audio, "detach"):
                    audio = audio.detach().cpu().numpy()
                chunks.append(np.asarray(audio, dtype=np.float32).reshape(-1))
            if not chunks:
                raise SystemExit(f"Kokoro produced no audio for {voice} {character}")
            stem = stems.get(character, character)
            write_wav(out / voice / f"{stem}.wav", np.concatenate(chunks), sample_rate)
        print(f"kokoro {voice} {len(names)} files", flush=True)

    Path(args.meta).write_text(
        json.dumps(
            {
                "engine": "Kokoro-82M",
                "package": f"kokoro {getattr(kokoro, '__version__', '0.9.4')}",
                "repo": "hexgrad/Kokoro-82M",
                "license": "Apache-2.0",
                "sampleRate": sample_rate,
                "speed": speed,
                "voices": list(voices),
                "langCode": "a",
            },
            indent=2,
        )
        + "\n"
    )


if __name__ == "__main__":
    main()
