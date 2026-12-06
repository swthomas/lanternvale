# Lanternvale prototype

A calm first-person village for a young child. Tap the ground to walk. One spot has letter stones (s, a, t, p, i, n). Another has apples and numerals 0–10.

This is the `prototype-v0` branch. `main` only has a short readme.

## Run

```bash
npm install
npm run build
npm run preview -- --host 0.0.0.0 --port 4173
```

Open the printed address on a computer. On an iPad, use the computer's address on the same Wi-Fi, for example `http://192.168.1.20:4173`. The first tap is the grown-up's **I'm here** button. That tap is what unlocks sound on iPadOS.

Add `?test=1` for a fixed first letter item and two fixed number items.

## Grown-ups

Hold **Grown-ups** to set the session to 5, 10, or 15 minutes, or to reset progress. The child does not see a countdown. When the time is up, the game stops until the next day unless a grown-up allows another session.

## Checks

```bash
npm test
npm run test:e2e
```

The end-to-end check uses desktop Chrome and Playwright WebKit with an iPad Mini landscape viewport and touch. It does not replace trying the page on an iPad. Notes, the voice license, and the measured draw calls are in `docs/PROTOTYPE-REPORT.md`.
