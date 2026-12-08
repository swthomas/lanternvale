# Voice lines

Spoken lines are files. The game does not use the browser's speechSynthesis.

## What shipped

Engine used to generate the files: [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) with the Kokoro-82M v1.0 int8 model. The model is not in the game.

Model: Kokoro-82M v1.0, by hexgrad. https://huggingface.co/hexgrad/Kokoro-82M
Voice: `af_heart`, American English, female. It is the voice the model card features.
Weights license: Apache License 2.0. Commercial use is allowed. Checked 8 December 2026.
Training data, from that model card: permissive and non-copyrighted audio, plus two CC BY sets that need credit:

- Koniwa `tnc`, under 1 hour, CC BY 3.0
- SIWIS, under 11 hours, CC BY 4.0

Generated at speed 0.9, trimmed, loudness-normalized to about -16 LUFS, and saved as mp3 and ogg. Safari plays the mp3. Other browsers play ogg when they can.

Letter names, "A! You found A!", "That's A.", and "We need A." exist for all 26 letters. The wrong-letter line is those last two clips played in a row, so "That's G. We need C." does not need 676 files.

The older sentence files (`say-hello.m4a` and the rest of the lesson prompts) were regenerated with the same voice so the village and the lessons match.

## Letter sounds

The pure letter sounds are Phonicademy clips, one per letter, played when the badge, a hint, or a match asks for the sound. Kokoro still says the names inside sentences ("You found A", "That's G. We need C.", "Pick up capital A."). They play one after another, not at the same time. The phoneme is a short sound and the sentence is a different voice, so a listener can tell them apart.

The pack has `qu.mp3` and no separate `q.mp3`. The Q sound in the game is that qu clip, saved as a normal letter sound. `b` was two repetitions and is trimmed to the first.

Credit, on the Grown-ups screen: Phonics sounds: Phonicademy (phonicademy.com).

## Phonemes Kokoro could not make

Isolated sounds such as /t/ did not come out of Kokoro as phonemes.

Kokoro says the letter name. "T." is a full syllable, about 0.62 seconds, and it is clearly "tee", not a stop burst. Probes that were not shipped:

- `tuh` — 0.55s, centroid about 1850 Hz. A vowel is still in it.
- `puh` — 0.53s, centroid about 1830 Hz. Same problem.
- `sss` — 0.86s, centroid about 3000 Hz. A long hiss, not the bright /s/ from the old cut (that one sat near 7200 Hz).
- `tee` — 0.60s. This is the letter name again.

The six phoneme files `ph-s.m4a`, `ph-a.m4a`, `ph-t.m4a`, `ph-p.m4a`, `ph-i.m4a`, and `ph-n.m4a` are still the earlier cuts from Piper and LJ Speech (public domain). They are only used by the old sound lesson. A person should record /t/, /p/, and the other stops if that lesson stays. Kokoro will not do it.

## If a warmer paid voice is wanted later

Nothing was purchased. Prices below are from the vendors' own pages on 8 December 2026.

- ElevenLabs, https://elevenlabs.io/pricing — Free $0. Starter $6 per month (first month $1) with 30,000 credits. Creator $22 per month. Pro $99 per month. Text to speech on the site uses 1 credit per character.
- ElevenLabs API, https://elevenlabs.io/pricing/api — Eleven v4 is $0.08 per 1,000 characters. v4 Turbo is $0.04 per 1,000 characters.
- OpenAI speech, https://developers.openai.com/api/docs/pricing — `tts-1` is $15 per 1 million characters. `tts-1-hd` is $30 per 1 million characters. `gpt-4o-mini-tts` is $0.60 per 1 million text tokens in and $12 per 1 million audio tokens out. The tts-1 page marks `tts-1` deprecated.
