/** Word Builder. Pure state for the lighthouse blending game. */

export const BUILDER_ROUNDS = 5

export const BUILDER_WORDS: { word: string; letters: [string, string, string] }[] = [
  { word: 'map', letters: ['M', 'A', 'P'] },
  { word: 'sun', letters: ['S', 'U', 'N'] },
  { word: 'pot', letters: ['P', 'O', 'T'] },
  { word: 'bed', letters: ['B', 'E', 'D'] },
  { word: 'cup', letters: ['C', 'U', 'P'] },
  { word: 'hat', letters: ['H', 'A', 'T'] },
  { word: 'ten', letters: ['T', 'E', 'N'] },
  { word: 'red', letters: ['R', 'E', 'D'] },
]

const EXTRA = ['S', 'A', 'T', 'P', 'I', 'N', 'M', 'D', 'O', 'C', 'E', 'U', 'R', 'H', 'B']

export type BuilderEvent =
  | { kind: 'tap'; letter: string }
  | { kind: 'wrong'; letter: string }
  | { kind: 'word'; word: string }
  | { kind: 'reward' }

export type BuilderGame = {
  words: { word: string; letters: [string, string, string] }[]
  index: number
  step: number
  tiles: string[]
  shake: number
  shakeTile: string | null
  glow: number
  wait: number
  done: boolean
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const copy = items.slice()
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const swap = copy[i]
    copy[i] = copy[j]
    copy[j] = swap
  }
  return copy
}

function tilesFor(letters: [string, string, string], rng: () => number): string[] {
  const used = new Set(letters)
  const extras = shuffle(
    EXTRA.filter((letter) => !used.has(letter)),
    rng,
  ).slice(0, 3)
  return shuffle([...letters, ...extras], rng)
}

export function startBuilder(rng: () => number = Math.random): BuilderGame {
  const words = shuffle(BUILDER_WORDS, rng).slice(0, BUILDER_ROUNDS)
  return {
    words,
    index: 0,
    step: 0,
    tiles: tilesFor(words[0].letters, rng),
    shake: 0,
    shakeTile: null,
    glow: 0,
    wait: 0,
    done: false,
  }
}

export function currentBuilder(game: BuilderGame): { word: string; letters: [string, string, string] } | null {
  return game.words[game.index] ?? null
}

export function tapBuilder(game: BuilderGame, letter: string): { game: BuilderGame; event: BuilderEvent | null } {
  if (game.done || game.wait > 0) return { game, event: null }
  const word = currentBuilder(game)
  if (!word) return { game, event: null }
  const need = word.letters[game.step]
  if (letter !== need) {
    return { game: { ...game, shake: 0.45, shakeTile: letter }, event: { kind: 'wrong', letter } }
  }
  const step = game.step + 1
  if (step < 3) return { game: { ...game, step, shake: 0, shakeTile: null }, event: { kind: 'tap', letter } }
  return {
    game: { ...game, step: 3, glow: 1.1, wait: 1.15, shake: 0, shakeTile: null },
    event: { kind: 'word', word: word.word },
  }
}

export function tickBuilder(game: BuilderGame, dt: number, rng: () => number = Math.random): { game: BuilderGame; event: BuilderEvent | null } {
  let next = { ...game, shake: Math.max(0, game.shake - dt), glow: Math.max(0, game.glow - dt) }
  if (next.wait <= 0) return { game: next, event: null }
  next = { ...next, wait: next.wait - dt }
  if (next.wait > 0) return { game: next, event: null }
  const index = next.index + 1
  if (index >= next.words.length) return { game: { ...next, index, done: true, wait: 0 }, event: { kind: 'reward' } }
  const word = next.words[index]
  return {
    game: { ...next, index, step: 0, tiles: tilesFor(word.letters, rng), wait: 0, glow: 0 },
    event: null,
  }
}

export type BuilderBox = { id: string; x: number; y: number; w: number; h: number }

export function builderTileBoxes(game: BuilderGame, width: number, height: number): BuilderBox[] {
  const count = game.tiles.length
  const gap = Math.max(10, width * 0.016)
  const w = Math.min(width * 0.14, (width * 0.86 - gap * (count - 1)) / count)
  const h = w * 1.05
  const total = count * w + (count - 1) * gap
  const x0 = (width - total) / 2
  const buttonTop = height - Math.max(64, height * 0.075) - 22
  const y = Math.min(height * 0.62, buttonTop - h - 18)
  return game.tiles.map((letter, index) => ({ id: letter, x: x0 + index * (w + gap), y, w, h }))
}

export function hitBuilderTile(game: BuilderGame, sx: number, sy: number, width: number, height: number): string | null {
  for (const box of builderTileBoxes(game, width, height)) {
    if (sx >= box.x && sx <= box.x + box.w && sy >= box.y && sy <= box.y + box.h) return box.id
  }
  return null
}
