# Lanternvale prototype

A calm first-person village for a young child. Tap the ground to walk. One spot has letter stones (s, a, t, p, i, n). Another has apples and numerals 0–10.

This is the `overworld-v1` branch. `main` only has a short readme. The top-down village is the default. Add `?world=1` for the original first-person game. On a touch screen the d-pad appears; on a desktop add `&pad=1` to force it. Arrow keys, WASD, and tapping the ground all walk. Three stars open the star meadow free-throw round. Target practice and fishing use the same reward plug and do not aim at animals.

## Run

```bash
npm install
npm run build
npm run preview -- --host 0.0.0.0 --port 4173
```

Open `http://<that-computer>:4173/lanternvale/` (the `/lanternvale/` path matches the GitHub Pages project site). On an iPad, same Wi-Fi, for example `http://192.168.1.20:4173/lanternvale/`. The first tap is the grown-up's **I'm here** button. That tap is what unlocks sound on iPadOS.

After this branch is on GitHub and Pages is set to deploy from GitHub Actions, the same build is at `https://swthomas.github.io/lanternvale/`.

Add `?test=1` for a fixed first letter item and two fixed number items.

## Grown-ups

Hold **Grown-ups** to set the session to 5, 10, or 15 minutes, or to reset progress. The child does not see a countdown. When the time is up, the game stops until the next day unless a grown-up allows another session.

## Checks

```bash
npm test
npm run test:e2e
```

The end-to-end check uses desktop Chrome and Playwright WebKit with an iPad Mini landscape viewport and touch. It does not replace trying the page on an iPad. Notes, the voice license, and the measured draw calls are in `docs/PROTOTYPE-REPORT.md`.
