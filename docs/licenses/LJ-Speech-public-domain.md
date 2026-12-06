# LJ Speech voice used by Lanternvale

The spoken lines in this prototype were generated on 5 December 2026 with
[piper-tts](https://github.com/OHF-Voice/piper1-gpl) 1.9.0 and the Piper voice
`en_US-ljspeech-medium`.

The voice is a model of Linda Johnson's US English LibriVox recordings in the
LJ Speech dataset.

From https://keithito.com/LJ-Speech-Dataset/ (opened 5 December 2026):

> This dataset is in the public domain in the US (and most likely other countries as well). There are no restrictions on its use.
>
> Recordings by Linda Johnson from LibriVox. All text, audio, and annotations are in the public domain. As this work is in the public domain, you may use it without attribution.

Piper's own program license is GPL-3.0-or-later (`piper-tts-GPL-3.0.txt` in this folder). Piper is a build tool here. The game does not ship Piper, the ONNX weights, or espeak-ng. espeak-ng (GPL) is used inside Piper only to turn the sentence text into phonemes.

The letter sounds `/s a t p i n/` are slices of words spoken by this voice, not Piper reading the letter names. See `docs/voice.md`.
