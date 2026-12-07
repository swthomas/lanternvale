# Lanternvale prototype report

Test build of the first village scene: tap-to-walk, letter sounds for s a t p i n, and numerals 0–10 matched to apples. Nothing beyond that prototype is included. `main` stays a short readme. This work is on `prototype-v0`.

## What was built

A browser game in TypeScript. The production bundle is made with esbuild aimed at Safari 15 / iOS 15. three.js r187 (WebGL 2 only) draws one low-poly village green in first person. The ground, cottages, trees, letter stones, and apple cart are simple procedural shapes with flat colors. Letters and numerals sit on one 1024×512 canvas texture. There are no shadows, no post-processing, and the pixel ratio is capped at 1 with the drawing buffer height capped at 720.

- Tap or click the ground to walk there at about 1.2 m/s. Eye height stays at 1 m. There is no head bob, camera shake, or tilt.
- The letter stones and the apple cart are the two task spots. At a task the camera stops.
- Task A: three big letter stones. The voice says “Find the letter that says” and then a pure sound, or “Find the letter S” for the name. Letters are s, a, t, p, i, n, mixed upper and lower case. A wrong tap gets a gentle model and the same item again. A right tap gets “Yes. That’s the one.” and the next item.
- Task B: “How many apples? Tap the number.” and the reverse, “Find this many,” for 0–10.
- Five correct answers in a row marks that task mastered. The record is only in `localStorage` (`lanternvale.v1`). There is no account, no network call, and no analytics.
- The session stops after the parent’s timer (5, 10, or 15 minutes, default 10). The stop screen says “All done for today. See you tomorrow.” Hold **Grown-ups** to change the timer, reset progress, or allow another session today.

If the browser cannot create a WebGL 2 context, the page shows a short note that the tablet needs WebGL 2 (iPadOS 15+ or Android 10+ with Chrome) and that an iPad mini 4 may not be able to run it. There is no 2D fallback.

## How Seth can open it on the iPad

This environment cannot publish a free preview without a sign-up, and it is not signed in to GitHub, so there is no public link. On a computer that has the `prototype-v0` branch:

```bash
npm install
npm run build
npm run preview -- --host 0.0.0.0 --port 4173
```

On the iPad, same Wi-Fi, open `http://<that-computer-ip>:4173/lanternvale/`. The `/lanternvale/` path is the same shape as the GitHub Pages project site. The first tap has to be **I’m here**. That tap is what unlocks sound on iPadOS. Guided Access (Settings → Accessibility → Guided Access) keeps an accidental swipe from leaving the page.

Pushing `prototype-v0` runs `.github/workflows/pages.yml`, which publishes the build. After Pages is set to GitHub Actions, the site is `https://swthomas.github.io/lanternvale/`.

`npm run dev` is only a desktop convenience. The build Seth should open is `npm run build`.

## Performance (measured here)

Playwright, after a production build:

| Check | Budget | Measured |
|---|---|---|
| Draw calls | ≤ 40 | **33** |
| Triangles | ≤ 40,000 | **1,824** |
| Pixel ratio | ≤ 1 on this device class | **1** |
| Drawing height | ≤ 720 | **720** |
| First load, all files | ≤ 8 MB | **1.05 MB** raw, **460 KB** gzip |
| three.js r187 file | part of that load | 749 KB raw, 189 KB gzip |
| Game script | | 23 KB raw, 8 KB gzip |
| Voice files | | 269 KB |

Same counts in desktop Chrome and in WebKit with an iPad Mini landscape viewport (1024×768, touch on). These are not frame-time numbers from an iPad mini 4. That tablet still needs a real pass. WebGL 2 on the A8 chip has failed in the field before, and the not-supported screen is what should appear if this build cannot start a context there.

## Voice

- Engine: **piper-tts 1.9.0** (GPL-3.0-or-later). Used only to generate files. It is not in the page.
- Voice: **en_US-ljspeech-medium**, Linda Johnson, US English.
- Dataset: **LJ Speech, public domain** (keithito.com/LJ-Speech-Dataset/, checked 5 December 2026). License note: `docs/licenses/LJ-Speech-public-domain.md`.
- Files: AAC in `.m4a`, 64 kbps mono.

Letter **names** were checked in the phoneme string Piper produced: S “ess”, A “ay”, T “tee”, P “pee”, I “eye”, N “en”.

Isolated **sounds** are not Piper reading the letter. A bare “s” becomes “ess”. Each sound is a slice of a word, then faded. /s/ and /n/ are looped so they last long enough to hear. /t/ and /p/ are only the burst, cut off before the vowel.

| Sound | Cut from | Length | What the check saw |
|---|---|---|---|
| /s/ | see | 0.42 s | high hiss, centroid about 7200 Hz |
| /a/ as in apple | apple | 0.28 s | voiced vowel, centroid about 1700 Hz |
| /i/ as in igloo | igloo | 0.26 s | brighter vowel, centroid about 2000 Hz |
| /t/ | top | 0.07 s | short burst, little voicing |
| /p/ | pea | 0.07 s | short burst, little voicing |
| /n/ | the end of sun | 0.40 s | low nasal, centroid about 650 Hz |

Please listen before a child does. The two stops, /t/ and /p/, are the ones most likely to need a new recording. /a/ is a loop of a very short piece of “apple”, so it can sound a bit dull. The model’s text frontend is espeak’s generic `en` voice, not `en-us`, so a few sentences (hello, want, walk, tomorrow) may not be pure General American even though the speaker is.

## Checks

`npm test` and `npm run test:e2e` passed: 7 unit tests, then 10 browser tests (desktop Chrome and WebKit iPad Mini landscape, touch on). The browser tests walk to both tasks, miss once and then answer, match a set to a numeral and a numeral to a set, show the not-supported screen when WebGL 2 is missing, stop when the timer ends, and open the grown-up panel with a hold.

Screenshots from that run are in `docs/screenshots/`.

Playwright’s WebKit on this Linux machine crashes if a real audio file starts while WebGL is open. The automated test therefore replaces the media element’s address and `play()` so it can still check which lines would have played. That stub is not in the game. On a real iPad the files play, and the first tap is what starts them.

## Known gaps

- One clearing, not the 250-level map. No review boxes, placement, or regions.
- Mastery here is five correct in a row, not 9 of 10 on two days.
- No still-camera mode, third person, or field-of-view control.
- Geometry is procedural, not a Kenney or Quaternius pack. That stays inside the art rule and keeps the download small.
- Frame rate on the iPad mini 4 was not measured. Draw calls and triangles are under the budget; time per frame is still an open question, especially on the A8.
- GitHub Pages publishes from `prototype-v0` once the repo exists and Pages is set to GitHub Actions. The address is `https://swthomas.github.io/lanternvale/`.
- This machine has no GitHub write login, so the branch was not pushed from here. `main` is only the short readme.
