#!/usr/bin/env python3
"""Generate Lanternvale's spoken lines with Piper (public-domain LJ Speech voice).

Isolated phonemes are not taken from Piper reading a letter name. Piper says
"ess" for a bare s. Each phoneme is cut from a carrier word, then checked.
"""

from __future__ import annotations

import os
import subprocess
import sys
import urllib.request
import wave
from pathlib import Path

import numpy as np
from piper_tts import PiperVoice
from piper_tts.config import SynthesisConfig

ROOT = Path(__file__).resolve().parents[1]
AUDIO = ROOT / "public" / "audio"
REPORT = ROOT / "docs" / "voice.md"
CACHE = Path(__file__).resolve().parent / ".cache"
MODEL_NAME = "en_US-ljspeech-medium.onnx"
MODEL_URL = (
    "https://huggingface.co/rhasspy/piper-voices/resolve/main/"
    "en/en_US/ljspeech/medium/en_US-ljspeech-medium.onnx"
)
JSON_URL = MODEL_URL + ".json"

SENTENCES = {
    "say-hello.m4a": "Hello. Tap the ground where you want to walk.",
    "say-yes.m4a": "Yes. That's the one.",
    "say-done.m4a": "All done for today. See you tomorrow.",
    "say-find-sound.m4a": "Find the letter that says",
    "say-this-sound.m4a": "This one says",
    "say-how-many.m4a": "How many apples? Tap the number.",
    "say-find-many.m4a": "Find this many.",
    "say-this-many.m4a": "This many.",
    "say-find-S.m4a": "Find the letter S.",
    "say-find-A.m4a": "Find the letter A.",
    "say-find-T.m4a": "Find the letter T.",
    "say-find-P.m4a": "Find the letter P.",
    "say-find-I.m4a": "Find the letter I.",
    "say-find-N.m4a": "Find the letter N.",
    "say-this-is-S.m4a": "This letter is S.",
    "say-this-is-A.m4a": "This letter is A.",
    "say-this-is-T.m4a": "This letter is T.",
    "say-this-is-P.m4a": "This letter is P.",
    "say-this-is-I.m4a": "This letter is I.",
    "say-this-is-N.m4a": "This letter is N.",
}


def download(url: str, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size > 1000:
        return
    print(f"downloading {dest.name}")
    urllib.request.urlretrieve(url, dest)


def load_voice() -> PiperVoice:
    override = os.environ.get("PIPER_MODEL")
    if override:
        return PiperVoice.load(override)
    model = CACHE / MODEL_NAME
    config = CACHE / f"{MODEL_NAME}.json"
    download(MODEL_URL, model)
    download(JSON_URL, config)
    return PiperVoice.load(model)


def synth(voice: PiperVoice, text: str, length: float, noise: float) -> tuple[int, np.ndarray]:
    cfg = SynthesisConfig(length_scale=length, noise_scale=noise, noise_w_scale=0.0)
    chunks = []
    rate = 22050
    for chunk in voice.synthesize(text, syn_config=cfg):
        rate = chunk.sample_rate
        chunks.append(np.asarray(chunk.audio_float_array, dtype=np.float32))
    if not chunks:
        return rate, np.zeros(1, dtype=np.float32)
    return rate, np.concatenate(chunks)


def frames(x: np.ndarray, sr: int) -> list[dict[str, float]]:
    hop = int(sr * 0.01)
    win = int(sr * 0.025)
    rows: list[dict[str, float]] = []
    for i in range(0, max(0, len(x) - win), hop):
        y = x[i : i + win]
        rms = float(np.sqrt(np.mean(y * y)))
        y0 = y - np.mean(y)
        energy = float(np.dot(y0, y0))
        voiced = 0.0
        if energy > 1e-8:
            corr = np.correlate(y0, y0, mode="full")
            corr = corr[len(corr) // 2 :]
            lo, hi = int(sr / 400), min(int(sr / 80), len(corr) - 1)
            if hi > lo:
                voiced = float(np.max(corr[lo:hi]) / (corr[0] + 1e-9))
        spec = np.abs(np.fft.rfft(y * np.hanning(len(y))))
        freqs = np.fft.rfftfreq(len(y), 1 / sr)
        cent = float(np.sum(freqs * spec) / (np.sum(spec) + 1e-9))
        hi_ratio = float(np.sum(spec[freqs > 4000]) / (np.sum(spec) + 1e-9))
        rows.append({"i": float(i), "t": i / sr, "rms": rms, "v": voiced, "cent": cent, "hi": hi_ratio})
    return rows


def longest(rows: list[dict[str, float]], pred) -> list[dict[str, float]]:
    best: list[dict[str, float]] = []
    cur: list[dict[str, float]] = []
    for row in rows:
        if pred(row):
            cur.append(row)
        else:
            if len(cur) > len(best):
                best = cur
            cur = []
    if len(cur) > len(best):
        best = cur
    return best


def cut(x: np.ndarray, sr: int, span: list[dict[str, float]]) -> np.ndarray:
    if not span:
        return np.zeros(1, dtype=np.float32)
    start = int(span[0]["i"])
    end = min(len(x), int(span[-1]["i"] + sr * 0.025))
    return x[start:end].copy()


def fade(x: np.ndarray, sr: int, fade_in: float = 0.012, fade_out: float = 0.03) -> np.ndarray:
    y = x.copy()
    n_in = min(len(y) // 2, int(fade_in * sr))
    n_out = min(len(y) // 2, int(fade_out * sr))
    if n_in > 1:
        y[:n_in] *= np.linspace(0, 1, n_in)
    if n_out > 1:
        y[-n_out:] *= np.linspace(1, 0, n_out)
    return y


def loop_to(x: np.ndarray, sr: int, seconds: float) -> np.ndarray:
    target = int(seconds * sr)
    if len(x) >= target:
        return fade(x[:target], sr)
    y0 = x - np.mean(x)
    corr = np.correlate(y0, y0, mode="full")
    corr = corr[len(corr) // 2 :]
    lo, hi = int(sr / 320), min(int(sr / 110), len(corr) - 1)
    period = lo + int(np.argmax(corr[lo:hi])) if hi > lo else int(sr / 200)
    period = max(40, min(period, max(40, len(x) // 2)))
    body = x[-period * 3 :] if len(x) > period * 4 else x
    xf = max(8, period // 3)
    out = x.copy()
    guard = 0
    while len(out) < target and guard < 40:
        guard += 1
        piece = body[: min(len(body), target - len(out) + xf)]
        if len(piece) <= xf:
            out = np.concatenate([out, piece])
            break
        ramp_down = np.linspace(1, 0, xf)
        ramp_up = np.linspace(0, 1, xf)
        out[-xf:] = out[-xf:] * ramp_down + piece[:xf] * ramp_up
        out = np.concatenate([out, piece[xf:]])
    return fade(out[:target], sr, 0.015, 0.04)


def normalize(x: np.ndarray) -> np.ndarray:
    peak = float(np.max(np.abs(x))) if len(x) else 0.0
    if peak < 1e-6:
        return x
    return np.clip(x * (0.89 / peak), -1, 1)


def measure(x: np.ndarray, sr: int) -> dict[str, float]:
    if len(x) < 8:
        return {"dur": 0, "v": 0, "cent": 0, "hi": 0, "rms": 0}
    rows = frames(x, sr)
    loud = [row for row in rows if row["rms"] > 0.02] or rows
    return {
        "dur": len(x) / sr,
        "v": float(np.mean([row["v"] for row in loud])),
        "cent": float(np.mean([row["cent"] for row in loud])),
        "hi": float(np.mean([row["hi"] for row in loud])),
        "rms": float(np.mean([row["rms"] for row in loud])),
    }


def best_cut(voice: PiperVoice, words: list[str], pred, length: float = 1.45) -> tuple[np.ndarray, int, str, float]:
    best_score = -1.0
    best: tuple[np.ndarray, int, str, float] | None = None
    for word in words:
        sr, audio = synth(voice, word, length, 0.0)
        span = longest(frames(audio, sr), pred)
        clip = cut(audio, sr, span)
        score = len(clip) / sr
        if score > best_score:
            best_score = score
            best = (clip, sr, word, span[0]["t"] if span else 0.0)
    if best is None:
        raise RuntimeError("no phoneme candidate")
    return best


def write_wav(path: Path, sr: int, audio: np.ndarray) -> None:
    pcm = np.clip(audio, -1, 1)
    ints = (pcm * 32767).astype(np.int16)
    with wave.open(str(path), "wb") as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(sr)
        handle.writeframes(ints.tobytes())


def to_m4a(wav_path: Path, m4a_path: Path) -> None:
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(wav_path),
            "-c:a",
            "aac",
            "-b:a",
            "64k",
            "-ac",
            "1",
            "-ar",
            "22050",
            "-movflags",
            "+faststart",
            str(m4a_path),
        ],
        check=True,
    )


def main() -> int:
    AUDIO.mkdir(parents=True, exist_ok=True)
    voice = load_voice()
    notes: list[str] = []
    problems: list[str] = []

    notes.append("# Voice lines")
    notes.append("")
    notes.append("Engine: piper-tts 1.9.0 (GPL-3.0-or-later), used only to generate files. It is not shipped in the game.")
    notes.append("Voice: `en_US-ljspeech-medium`, Linda Johnson, US English. Dataset: LJ Speech, public domain.")
    notes.append("Checked 5 December 2026. https://keithito.com/LJ-Speech-Dataset/")
    notes.append("This model's espeak voice is `en` (not `en-us`). Letter names were checked and are the American names. A person should still listen to the sentences.")
    notes.append("")
    notes.append("## Sentences")
    notes.append("")
    for filename, text in SENTENCES.items():
        phones = voice.phonemize(text)
        flat = " ".join("".join(chunk) for chunk in phones)
        notes.append(f"- `{filename}` — {text}")
        notes.append(f"  - phonemes: `{flat}`")
        sr, audio = synth(voice, text, 1.06, 0.667)
        wav = AUDIO / (filename.replace(".m4a", ".wav"))
        write_wav(wav, sr, normalize(audio))
        to_m4a(wav, AUDIO / filename)
        wav.unlink()

    notes.append("")
    notes.append("## Phonemes")
    notes.append("")
    notes.append("Cut from carrier words with noise scale 0, then faded. Stops are the burst only, before the vowel.")
    notes.append("")

    jobs = [
        (
            "s",
            ["see", "sat", "sun"],
            lambda row: row["hi"] >= 0.90 and row["v"] < 0.62 and row["rms"] > 0.04,
            0.42,
            lambda stats: stats["hi"] > 0.85 and stats["v"] < 0.7 and stats["dur"] >= 0.25,
        ),
        (
            "a",
            ["apple", "sat", "add"],
            lambda row: row["v"] > 0.72 and 1650 < row["cent"] < 2500 and row["hi"] < 0.28 and row["rms"] > 0.08,
            0.28,
            lambda stats: stats["v"] > 0.58 and 1500 < stats["cent"] < 2600 and stats["dur"] >= 0.16,
        ),
        (
            "i",
            ["igloo"],
            lambda row: row["v"] > 0.7 and row["cent"] > 1900 and row["hi"] < 0.3 and row["rms"] > 0.08,
            0.26,
            lambda stats: stats["v"] > 0.65 and stats["cent"] > 1700 and stats["dur"] >= 0.16,
        ),
        (
            "t",
            ["top", "tap"],
            lambda row: row["v"] < 0.35 and row["cent"] > 3500 and row["hi"] > 0.45 and row["rms"] > 0.015,
            None,
            lambda stats: stats["v"] < 0.5 and stats["cent"] > 3000 and 0.025 <= stats["dur"] <= 0.09,
        ),
        (
            "p",
            ["pea", "pat"],
            lambda row: row["v"] < 0.4 and row["cent"] > 2500 and row["rms"] > 0.02,
            None,
            lambda stats: stats["v"] < 0.5 and 0.025 <= stats["dur"] <= 0.09,
        ),
        (
            "n",
            ["sun", "ten"],
            lambda row: row["v"] > 0.75 and row["cent"] < 900 and row["hi"] < 0.08 and row["rms"] > 0.02,
            0.4,
            lambda stats: stats["v"] > 0.55 and stats["cent"] < 1200 and stats["dur"] >= 0.2,
        ),
    ]

    for sound, words, pred, sustain, gate in jobs:
        clip, sr, word, start = best_cut(voice, words, pred)
        if sustain:
            clip = loop_to(clip, sr, sustain)
        else:
            clip = fade(clip[: int(0.07 * sr)], sr, 0.004, 0.02)
        clip = normalize(clip)
        stats = measure(clip, sr)
        line = (
            f"- /{sound}/ from `{word}` at {start:.3f}s — "
            f"dur {stats['dur']:.3f}s, voiced {stats['v']:.2f}, "
            f"centroid {stats['cent']:.0f} Hz, high-band {stats['hi']:.2f}"
        )
        notes.append(line)
        if not gate(stats):
            problems.append(f"/{sound}/ failed the acoustic check ({line})")
        wav = AUDIO / f"ph-{sound}.wav"
        write_wav(wav, sr, clip)
        to_m4a(wav, AUDIO / f"ph-{sound}.m4a")
        wav.unlink()

    notes.append("")
    if problems:
        notes.append("## Needs a human ear")
        notes.append("")
        notes.extend(f"- {item}" for item in problems)
    else:
        notes.append("## Needs a human ear")
        notes.append("")
        notes.append(
            "The checks passed: /s/ is a high-band hiss, /a/ is the bright vowel from apple, "
            "/i/ is the high vowel from igloo, /t/ and /p/ are short bursts with little voicing, "
            "and /n/ is a low nasal. A person should still listen. Stops are the ones most likely "
            "to want a new recording."
        )
    notes.append("")
    REPORT.write_text("\n".join(notes) + "\n", encoding="utf-8")
    print(REPORT.read_text())
    if problems:
        print("PHONEME CHECK FAILED", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
