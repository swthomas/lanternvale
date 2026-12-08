#!/usr/bin/env python3
"""Generate Lanternvale speech with Kokoro-82M, voice af_heart.

The model weights are Apache-2.0. This script is a build tool. The game ships
only the audio files, not the model.
"""

from __future__ import annotations

import subprocess
import wave
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

ROOT = Path(__file__).resolve().parents[1]
AUDIO = ROOT / "public" / "audio"
CACHE = Path("/tmp/kokoro")
MODEL = CACHE / "kokoro-v1.0.int8.onnx"
VOICES = CACHE / "voices-v1.0.bin"
VOICE = "af_heart"
LANG = "en-us"
SPEED = 0.9

LETTERS = [chr(ord("A") + i) for i in range(26)]


def lines() -> dict[str, str]:
    out: dict[str, str] = {}
    for letter in LETTERS:
        out[f"letter-{letter}.wav"] = f"{letter}."
        out[f"found-{letter}.wav"] = f"{letter}! You found {letter}!"
        out[f"thats-{letter}.wav"] = f"That's {letter}."
        out[f"need-{letter}.wav"] = f"We need {letter}."
    sentences = {
        "say-hello.wav": "Hello. Find the letters in order.",
        "say-yes.wav": "Yes. That's the one.",
        "say-done.wav": "All done for today. See you tomorrow.",
        "say-find-sound.wav": "Find the letter that says",
        "say-this-sound.wav": "This one says",
        "say-how-many.wav": "How many apples? Tap the number.",
        "say-find-many.wav": "Find this many.",
        "say-this-many.wav": "This many.",
        "say-pop.wav": "Pop the balloon.",
        "say-fish.wav": "Catch the fish.",
        "say-ball.wav": "Throw the ball.",
        "say-game.wav": "You found five letters. Pick a game.",
        "say-all-letters.wav": "You found every letter!",
        "say-watch.wav": "Watch.",
    }
    for letter in "SATPIN":
        sentences[f"say-find-{letter}.wav"] = f"Find the letter {letter}."
        sentences[f"say-this-is-{letter}.wav"] = f"This letter is {letter}."
    out.update(sentences)
    return out


def trim(samples: np.ndarray, rate: int) -> np.ndarray:
    threshold = 0.012
    hot = np.where(np.abs(samples) > threshold)[0]
    if hot.size == 0:
        return samples
    start = max(0, int(hot[0]) - int(0.02 * rate))
    end = min(samples.size, int(hot[-1]) + int(0.1 * rate))
    return samples[start:end]


def encode(wav: Path, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.suffix == ".mp3":
        codec = ["-codec:a", "libmp3lame", "-q:a", "6"]
    elif dest.suffix == ".ogg":
        codec = ["-codec:a", "libvorbis", "-q:a", "4"]
    elif dest.suffix == ".m4a":
        codec = ["-codec:a", "aac", "-b:a", "64k"]
    else:
        raise SystemExit(f"unknown suffix {dest.suffix}")
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(wav),
            "-af",
            "loudnorm=I=-16:TP=-1.5:LRA=7",
            "-ar",
            "24000",
            "-ac",
            "1",
            *codec,
            str(dest),
        ],
        check=True,
    )


def stats(samples: np.ndarray, rate: int) -> str:
    if samples.size == 0:
        return "empty"
    spec = np.abs(np.fft.rfft(samples * np.hanning(samples.size)))
    freqs = np.fft.rfftfreq(samples.size, 1 / rate)
    centroid = float((freqs * spec).sum() / max(1e-9, spec.sum()))
    return f"dur {samples.size / rate:.2f}s centroid {centroid:.0f} Hz"


def main() -> None:
    kokoro = Kokoro(str(MODEL), str(VOICES))
    wav_dir = CACHE / "wav"
    wav_dir.mkdir(parents=True, exist_ok=True)
    made = lines()
    print(f"synthesizing {len(made)} lines with {VOICE}")
    for name, text in made.items():
        samples, rate = kokoro.create(text, voice=VOICE, speed=SPEED, lang=LANG)
        samples = trim(np.asarray(samples, dtype=np.float32), rate)
        path = wav_dir / name
        sf.write(path, samples, rate)
        stem = path.stem
        if stem.startswith(("letter-", "found-", "thats-", "need-", "say-pop", "say-fish", "say-ball", "say-game", "say-all", "say-watch")):
            encode(path, AUDIO / f"{stem}.mp3")
            encode(path, AUDIO / f"{stem}.ogg")
        else:
            encode(path, AUDIO / f"{stem}.m4a")
        print(name, stats(samples, rate))

    print("--- phoneme probes (not shipped as lesson phonemes) ---")
    for label, text in [("letter-T", "T."), ("tuh", "tuh"), ("puh", "puh"), ("sss", "sss"), ("tee", "tee")]:
        samples, rate = kokoro.create(text, voice=VOICE, speed=SPEED, lang=LANG)
        samples = trim(np.asarray(samples, dtype=np.float32), rate)
        sf.write(wav_dir / f"probe-{label}.wav", samples, rate)
        print(label, text, stats(samples, rate))


if __name__ == "__main__":
    main()
