/** Word Builder. Pure state for the lighthouse blending game. */
import { shuffle as shuffleTier, tierFor, TIER_BUILD } from './tiers.ts'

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
  words: { word: string; letters: string[] }[]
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

function tilesFor(letters: string[], rng: () => number): string[] {
  const used = new Set(letters)
  const extras = shuffle(
    EXTRA.filter((letter) => !used.has(letter)),
    rng,
  ).slice(0, 3)
  return shuffle([...letters, ...extras], rng)
}

export function startBuilder(rng: () => number = Math.random, level = 1): BuilderGame {
  const bank = tierFor(level) >= 2 ? TIER_BUILD[tierFor(level)].map((word) => ({ word, letters: word.toUpperCase().split('') })) : BUILDER_WORDS
  const words = (tierFor(level) >= 2 ? shuffleTier(bank, rng) : shuffle(bank, rng)).slice(0, BUILDER_ROUNDS)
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

export function currentBuilder(game: BuilderGame): { word: string; letters: string[] } | null {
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
  if (step < word.letters.length) return { game: { ...game, step, shake: 0, shakeTile: null }, event: { kind: 'tap', letter } }
  return {
    game: { ...game, step: word.letters.length, glow: 1.1, wait: 1.15, shake: 0, shakeTile: null },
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
  const w = Math.min(width * 0.118, (width * 0.9 - gap * (count - 1)) / count)
  const h = Math.min(w * 0.98, height * 0.145, 118)
  const total = count * w + (count - 1) * gap
  const x0 = (width - total) / 2
  const buttonTop = height - Math.max(64, height * 0.075) - 22
  const y = buttonTop - h - 16
  return game.tiles.map((letter, index) => ({ id: letter, x: x0 + index * (w + gap), y, w, h }))
}

/** Answer slots sit above the letter tiles, with a clear gap between the two rows. */
export function builderSlotLayout(width: number, height: number, count = 3): { x: number; y: number; size: number; gap: number; tileTop: number } {
  const tiles = builderTileBoxes({ tiles: ['A', 'B', 'C', 'D', 'E', 'F'] } as BuilderGame, width, height)
  const tileTop = tiles[0]?.y ?? height * 0.7
  const size = Math.min(width * 0.078, height * 0.078, 72)
  const gap = size * 0.22
  const y = tileTop - Math.max(28, height * 0.035) - size
  const x = width * 0.5 - (size * count + gap * (count - 1)) / 2
  return { x, y, size, gap, tileTop }
}

export function hitBuilderTile(game: BuilderGame, sx: number, sy: number, width: number, height: number): string | null {
  for (const box of builderTileBoxes(game, width, height)) {
    if (sx >= box.x && sx <= box.x + box.w && sy >= box.y && sy <= box.y + box.h) return box.id
  }
  return null
}
