/** Big and Little Twins. Match a capital to its lowercase twin. */
import { pick, tierFor, TIER_WORDS, wordChoices } from './tiers.ts'

const CONFUSABLE = new Set(['B', 'D', 'P', 'Q'])
const LOOKALIKE = ['C', 'O', 'S']
const LATER = ['X', 'K', 'W', 'V', 'Z', 'A', 'T', 'M', 'E', 'U', 'H', 'N', 'G', 'F', 'L', 'R', 'I', 'P', 'B', 'D', 'Q', 'J', 'Y']
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

export type TwinsRound = { target: string; cards: string[] }

export type TwinsVisit = {
  rounds: TwinsRound[]
  index: number
  cursor: number
  faded: number | null
  streak: number
  message: '' | 'try' | 'yes' | 'reward'
  wait: number
  done: boolean
  level?: number
}

export const TWINS_ROUNDS = 5

function shuffle(cards: string[], rng: () => number): string[] {
  const next = cards.slice()
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const swap = next[i]
    next[i] = next[j]
    next[j] = swap
  }
  return next
}

/** Four lowercase cards. The first three targets are C, O, and S. b, d, p, q stay apart until a streak of 3. */
export function makeTwinsRound(rng: () => number, streak: number, seen: number): TwinsRound {
  const target = seen < LOOKALIKE.length ? LOOKALIKE[seen] : LATER[Math.floor(rng() * LATER.length)] || 'C'
  const extras: string[] = []
  const pool = LETTERS.split('').filter((letter) => letter !== target)
  let spins = 0
  while (extras.length < 3 && spins < 80) {
    spins++
    const letter = pool[Math.floor(rng() * pool.length)]
    if (!letter || extras.includes(letter)) continue
    if (seen < 3 && CONFUSABLE.has(letter)) continue
    const crowded = CONFUSABLE.has(letter) && (CONFUSABLE.has(target) || extras.some((other) => CONFUSABLE.has(other)))
    if (streak < 3 && crowded) continue
    extras.push(letter)
  }
  return { target, cards: shuffle([target, ...extras], rng).map((letter) => letter.toLowerCase()) }
}

function scaledTwin(level: number, rng: () => number): TwinsRound {
  const pool = TIER_WORDS[tierFor(level)]
  const target = pick(pool, rng)
  return { target, cards: wordChoices(pool, target, 4, rng) }
}

export function startTwins(rng: () => number = Math.random, level = 1): TwinsVisit {
  const rounds: TwinsRound[] = []
  for (let i = 0; i < TWINS_ROUNDS; i++) rounds.push(tierFor(level) >= 2 ? scaledTwin(level, rng) : makeTwinsRound(rng, 0, i))
  return { rounds, index: 0, cursor: 0, faded: null, streak: 0, message: '', wait: 0, done: false, level }
}

export function currentTwins(visit: TwinsVisit): TwinsRound | null {
  if (visit.done) return null
  return visit.rounds[visit.index] ?? null
}

export function chooseTwin(visit: TwinsVisit, card: number, rng: () => number = Math.random): TwinsVisit {
  if (visit.done || visit.wait > 0) return visit
  const round = currentTwins(visit)
  if (!round || card < 0 || card >= round.cards.length || card === visit.faded) return visit
  const need = round.target.length === 1 ? round.target.toLowerCase() : round.target
  if (round.cards[card] === need) {
    const index = visit.index + 1
    const done = index >= TWINS_ROUNDS
    const streak = visit.streak + 1
    const rounds = visit.rounds.slice()
    if (!done) rounds[index] = tierFor(visit.level ?? 1) >= 2 ? scaledTwin(visit.level ?? 1, rng) : makeTwinsRound(rng, streak, index)
    return { ...visit, rounds, index: done ? visit.index : index, cursor: 0, faded: null, streak, message: done ? 'reward' : 'yes', wait: done ? 0 : 0.45, done }
  }
  return { ...visit, faded: card, message: 'try', wait: 0.35, streak: 0 }
}

export function tickTwins(visit: TwinsVisit, dt: number): TwinsVisit {
  if (visit.wait <= 0) return visit
  const wait = Math.max(0, visit.wait - dt)
  const message = wait === 0 && (visit.message === 'yes' || visit.message === 'try') ? '' : visit.message
  return { ...visit, wait, message }
}
