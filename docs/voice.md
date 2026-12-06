# Voice lines

Engine: piper-tts 1.9.0 (GPL-3.0-or-later), used only to generate files. It is not shipped in the game.
Voice: `en_US-ljspeech-medium`, Linda Johnson, US English. Dataset: LJ Speech, public domain.
Checked 5 December 2026. https://keithito.com/LJ-Speech-Dataset/
This model's espeak voice is `en` (not `en-us`). Letter names were checked and are the American names. A person should still listen to the sentences.

## Sentences

- `say-hello.m4a` — Hello. Tap the ground where you want to walk.
  - phonemes: `həlˈəʊ. tˈap ðə ɡɹˈaʊnd wˌeə juː wˈɒnt tə wˈɔːk.`
- `say-yes.m4a` — Yes. That's the one.
  - phonemes: `jˈɛs. ðˈats ðə wˌɒn.`
- `say-done.m4a` — All done for today. See you tomorrow.
  - phonemes: `ˈɔːl dˈʌn fɔː tədˈeɪ. sˈiː juː təmˈɒɹəʊ.`
- `say-find-sound.m4a` — Find the letter that says
  - phonemes: `fˈaɪnd ðə lˈɛtə ðat sˈɛz`
- `say-this-sound.m4a` — This one says
  - phonemes: `ðˈɪswˌɒn sˈɛz`
- `say-how-many.m4a` — How many apples? Tap the number.
  - phonemes: `hˌaʊ mˈɛniʲ ˈapəlz? tˈap ðə nˈʌmbə.`
- `say-find-many.m4a` — Find this many.
  - phonemes: `fˈaɪnd ðɪs mˈɛni.`
- `say-this-many.m4a` — This many.
  - phonemes: `ðɪs mˈɛni.`
- `say-find-S.m4a` — Find the letter S.
  - phonemes: `fˈaɪnd ðə lˈɛtəɹ ˈɛs.`
- `say-find-A.m4a` — Find the letter A.
  - phonemes: `fˈaɪnd ðə lˈɛtəɹ ˈeɪ.`
- `say-find-T.m4a` — Find the letter T.
  - phonemes: `fˈaɪnd ðə lˈɛtə tˈiː.`
- `say-find-P.m4a` — Find the letter P.
  - phonemes: `fˈaɪnd ðə lˈɛtə pˈiː.`
- `say-find-I.m4a` — Find the letter I.
  - phonemes: `fˈaɪnd ðə lˈɛtəɹ ˈaɪ.`
- `say-find-N.m4a` — Find the letter N.
  - phonemes: `fˈaɪnd ðə lˈɛtəɹ ˈɛn.`
- `say-this-is-S.m4a` — This letter is S.
  - phonemes: `ðɪs lˈɛtəɹ ɪz ˈɛs.`
- `say-this-is-A.m4a` — This letter is A.
  - phonemes: `ðɪs lˈɛtəɹ ɪz ˈeɪ.`
- `say-this-is-T.m4a` — This letter is T.
  - phonemes: `ðɪs lˈɛtəɹ ɪz tˈiː.`
- `say-this-is-P.m4a` — This letter is P.
  - phonemes: `ðɪs lˈɛtəɹ ɪz pˈiː.`
- `say-this-is-I.m4a` — This letter is I.
  - phonemes: `ðɪs lˈɛtəɹ ɪz ˈaɪ.`
- `say-this-is-N.m4a` — This letter is N.
  - phonemes: `ðɪs lˈɛtəɹ ɪz ˈɛn.`

## Phonemes

Cut from carrier words with noise scale 0, then faded. Stops are the burst only, before the vowel.

- /s/ from `see` at 0.010s — dur 0.420s, voiced 0.37, centroid 7168 Hz, high-band 0.96
- /a/ from `apple` at 0.030s — dur 0.280s, voiced 0.63, centroid 1683 Hz, high-band 0.08
- /i/ from `igloo` at 0.020s — dur 0.260s, voiced 0.68, centroid 1958 Hz, high-band 0.13
- /t/ from `top` at 0.000s — dur 0.070s, voiced 0.17, centroid 5478 Hz, high-band 0.77
- /p/ from `pea` at 0.020s — dur 0.070s, voiced 0.29, centroid 4620 Hz, high-band 0.52
- /n/ from `sun` at 0.519s — dur 0.400s, voiced 0.62, centroid 652 Hz, high-band 0.03

## Needs a human ear

The checks passed: /s/ is a high-band hiss, /a/ is the bright vowel from apple, /i/ is the high vowel from igloo, /t/ and /p/ are short bursts with little voicing, and /n/ is a low nasal. A person should still listen. Stops are the ones most likely to want a new recording.

