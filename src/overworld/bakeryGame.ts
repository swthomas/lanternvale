/** Bakery Orders. Pure state for digraph cookies and take-away trays. */
import { tierFor } from './tiers.ts'

export const BAKERY_ROUNDS = 5

export const DIGRAPHS = ['sh', 'ch', 'th', 'ck'] as const

export type BakeryMode = 'digraph' | 'subtract'

export type BakeryRound = {
  word: string
  clue: string
  answer: string
  choices: string[]
  start: number
  take: number
}

export type BakeryGame = {
  mode: BakeryMode
  rounds: BakeryRound[]
  index: number
  caught: number
  shake: number
  wait: number
  done: boolean
}

const WORDS: { word: string; digraph: string; clue: string }[] = [
  { word: 'ship', digraph: 'sh', clue: '__ip' },
  { word: 'fish', digraph: 'sh', clue: 'fi__' },
  { word: 'chin', digraph: 'ch', clue: '__in' },
  { word: 'duck', digraph: 'ck', clue: 'du__' },
  { word: 'shop', digraph: 'sh', clue: '__op' },
  { word: 'sock', digraph: 'ck', clue: 'so__' },
  { word: 'thin', digraph: 'th', clue: '__in' },
  { word: 'chip', digraph: 'ch', clue: '__ip' },
]

const TAKES: { start: number; take: number }[] = [
  { start: 6, take: 2 },
  { start: 5, take: 1 },
  { start: 8, take: 3 },
  { start: 7, take: 2 },
  { start: 9, take: 4 },
  { start: 10, take: 3 },
  { start: 4, take: 2 },
  { start: 7, take: 5 },
]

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

export function bakeryIsMath(level: number): boolean {
  return level === 9 || level === 10 || level === 12 || level === 15
}

function mathChoices(answer: number, rng: () => number): string[] {
  const choices = new Set<string>([String(answer)])
  let n = 1
  while (choices.size < 4) {
    choices.add(String(Math.max(0, answer + (n % 2 === 0 ? n : -n))))
    n += 1
  }
  return shuffle([...choices], rng)
}

export function startBakery(level: number, rng: () => number = Math.random): BakeryGame {
  const tier = tierFor(level)
  if (tier === 1 && !bakeryIsMath(level)) {
    const rounds: BakeryRound[] = Array.from({ length: BAKERY_ROUNDS }, (_, index) => {
      const count = (index % 6) + 2
      return { word: 'How many?', clue: String(count), answer: String(count), choices: mathChoices(count, rng), start: count, take: 0 }
    })
    return { mode: 'subtract', rounds, index: 0, caught: 0, shake: 0, wait: 0, done: false }
  }
  if (tier >= 2) {
    const rounds: BakeryRound[] = Array.from({ length: BAKERY_ROUNDS }, (_, index) => {
      if (tier === 2) {
        const a = 3 + (index % 4)
        const b = 1 + (index % 3)
        const answer = a + b
        return { word: `${a} + ${b}`, clue: String(answer), answer: String(answer), choices: mathChoices(answer, rng), start: a, take: b }
      }
      if (tier === 3) {
        const a = 12 + (index % 5)
        const b = 3 + (index % 3)
        const answer = index % 2 === 0 ? a + b : a - b
        const word = index % 2 === 0 ? `${a} + ${b}` : `${a} - ${b}`
        return { word, clue: String(answer), answer: String(answer), choices: mathChoices(answer, rng), start: a, take: b }
      }
      const skips = [8, 7, 20, 9, 40]
      const prompts = ['2, 4, 6, ?', '? + 4 = 11', '5, 10, 15, ?', '? + 3 = 12', '10, 20, 30, ?']
      const answer = skips[index % skips.length]!
      return { word: prompts[index % prompts.length]!, clue: String(answer), answer: String(answer), choices: mathChoices(answer, rng), start: answer, take: 0 }
    })
    return { mode: 'subtract', rounds, index: 0, caught: 0, shake: 0, wait: 0, done: false }
  }
  const mode: BakeryMode = bakeryIsMath(level) ? 'subtract' : 'digraph'
  const rounds: BakeryRound[] =
    mode === 'subtract'
      ? shuffle(TAKES, rng)
          .slice(0, BAKERY_ROUNDS)
          .map((item) => {
            const answer = String(item.start - item.take)
            const choices = new Set<string>([answer])
            let n = 1
            while (choices.size < 4) {
              const guess = String((item.start - item.take + n) % 10)
              choices.add(guess)
              n += 1
            }
            return { word: `${item.start} - ${item.take}`, clue: answer, answer, choices: shuffle([...choices], rng), start: item.start, take: item.take }
          })
      : shuffle(WORDS, rng)
          .slice(0, BAKERY_ROUNDS)
          .map((item) => ({
            word: item.word,
            clue: item.clue,
            answer: item.digraph,
            choices: shuffle([...DIGRAPHS], rng),
            start: 0,
            take: 0,
          }))
  return { mode, rounds, index: 0, caught: 0, shake: 0, wait: 0, done: false }
}

export function currentBakery(game: BakeryGame): BakeryRound | null {
  return game.rounds[game.index] ?? null
}

export function tapBakery(game: BakeryGame, choice: string): { game: BakeryGame; event: 'wrong' | 'right' | null } {
  if (game.done || game.wait > 0) return { game, event: null }
  const round = currentBakery(game)
  if (!round) return { game, event: null }
  if (choice !== round.answer) return { game: { ...game, shake: 0.4 }, event: 'wrong' }
  return { game: { ...game, caught: game.caught + 1, wait: 0.7, shake: 0 }, event: 'right' }
}

export function tickBakery(game: BakeryGame, dt: number): BakeryGame {
  let next = { ...game, shake: Math.max(0, game.shake - dt) }
  if (next.wait <= 0) return next
  next = { ...next, wait: next.wait - dt }
  if (next.wait > 0) return next
  const index = next.index + 1
  if (index >= next.rounds.length) return { ...next, index, done: true, wait: 0 }
  return { ...next, index, wait: 0 }
}

export type BakeryBox = { id: string; label: string; x: number; y: number; w: number; h: number }

export function bakeryBoxes(game: BakeryGame, width: number, height: number): BakeryBox[] {
  const round = currentBakery(game)
  if (!round || game.done) return []
  const count = round.choices.length
  const gap = 14
  const w = Math.min(width * 0.16, (width * 0.82 - gap * (count - 1)) / count)
  const h = Math.min(w * 0.86, height * 0.14)
  const total = count * w + (count - 1) * gap
  const x0 = (width - total) / 2
  const buttonTop = height - Math.max(64, height * 0.075) - 22
  const y = buttonTop - h - 18
  return round.choices.map((label, index) => ({ id: label, label, x: x0 + index * (w + gap), y, w, h }))
}

export function hitBakery(game: BakeryGame, sx: number, sy: number, width: number, height: number): string | null {
  for (const box of bakeryBoxes(game, width, height)) {
    if (sx >= box.x && sx <= box.x + box.w && sy >= box.y && sy <= box.y + box.h) return box.id
  }
  return null
}
