/** Barn Sort. Pure state for word-family stalls and number bonds. */
import { pick, tierFor } from './tiers.ts'

export const BARN_ROUNDS = 5

export type BarnMode = 'rhyme' | 'bond'

export type BarnRound = {
  prompt: string
  answer: string
  left: string
  right: string
  choices: string[]
  shown: number
  total: number
}

export type BarnGame = {
  mode: BarnMode
  rounds: BarnRound[]
  index: number
  caught: number
  shake: number
  wait: number
  done: boolean
  message: '' | 'try' | 'yes'
}

const RHYMES: { word: string; family: string; other: string }[] = [
  { word: 'cat', family: 'at', other: 'op' },
  { word: 'hop', family: 'op', other: 'at' },
  { word: 'man', family: 'an', other: 'ug' },
  { word: 'hug', family: 'ug', other: 'an' },
  { word: 'pin', family: 'in', other: 'ed' },
  { word: 'red', family: 'ed', other: 'in' },
  { word: 'pot', family: 'ot', other: 'un' },
  { word: 'sun', family: 'un', other: 'ot' },
]

const BONDS: { total: number; shown: number }[] = [
  { total: 5, shown: 3 },
  { total: 5, shown: 2 },
  { total: 10, shown: 6 },
  { total: 10, shown: 4 },
  { total: 5, shown: 1 },
  { total: 10, shown: 7 },
  { total: 10, shown: 3 },
  { total: 5, shown: 4 },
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

export function barnIsMath(level: number): boolean {
  return level === 9 || level === 10 || level === 12 || level === 15
}

export function startBarn(level: number, rng: () => number = Math.random): BarnGame {
  const tier = tierFor(level)
  if (tier === 1 && !barnIsMath(level)) {
    const rounds: BarnRound[] = Array.from({ length: BARN_ROUNDS }, () => {
      const word = pick(['sun', 'map', 'pig', 'top', 'hen', 'dog'], rng)
      const answer = word[0]!.toUpperCase()
      const other = pick(['B', 'C', 'D', 'F', 'L', 'R'].filter((letter) => letter !== answer), rng)
      return { prompt: word, answer, left: answer, right: other, choices: [], shown: 0, total: 0 }
    })
    return { mode: 'rhyme', rounds, index: 0, caught: 0, shake: 0, wait: 0, done: false, message: '' }
  }
  if (tier >= 3) {
    const rounds: BarnRound[] = Array.from({ length: BARN_ROUNDS }, (_, index) => {
      const leftPool = tier === 3 ? ['frog', 'cake', 'stop', 'bike'] : ['rain', 'star', 'boat', 'farm']
      const rightPool = tier === 3 ? ['ship', 'map', 'chin', 'sun'] : ['cake', 'home', 'bike', 'kite']
      const useLeft = index % 2 === 0
      const prompt = pick(useLeft ? leftPool : rightPool, rng)
      return { prompt, answer: useLeft ? leftPool[0]! : rightPool[0]!, left: leftPool[0]!, right: rightPool[0]!, choices: [], shown: 0, total: 0 }
    })
    // Answer must be the crate that matches the prompt's group.
    for (const round of rounds) {
      const leftPool = tier === 3 ? ['frog', 'cake', 'stop', 'bike'] : ['rain', 'star', 'boat', 'farm']
      round.answer = leftPool.includes(round.prompt) ? round.left : round.right
    }
    return { mode: 'rhyme', rounds, index: 0, caught: 0, shake: 0, wait: 0, done: false, message: '' }
  }
  const mode: BarnMode = barnIsMath(level) ? 'bond' : 'rhyme'
  const rounds: BarnRound[] =
    mode === 'bond'
      ? shuffle(BONDS, rng)
          .slice(0, BARN_ROUNDS)
          .map((bond) => {
            const answer = String(bond.total - bond.shown)
            const choices = new Set<string>([answer])
            let n = 1
            while (choices.size < 4) {
              const guess = String(((bond.total - bond.shown + n) % bond.total) || bond.total)
              if (guess !== answer) choices.add(guess)
              n += 1
            }
            return {
              prompt: String(bond.total),
              answer,
              left: String(bond.shown),
              right: '?',
              choices: shuffle([...choices], rng),
              shown: bond.shown,
              total: bond.total,
            }
          })
      : shuffle(RHYMES, rng)
          .slice(0, BARN_ROUNDS)
          .map((item, index) => ({
            prompt: item.word,
            answer: item.family,
            left: index % 2 === 0 ? item.family : item.other,
            right: index % 2 === 0 ? item.other : item.family,
            choices: [],
            shown: 0,
            total: 0,
          }))
  return { mode, rounds, index: 0, caught: 0, shake: 0, wait: 0, done: false, message: '' }
}

export function currentBarn(game: BarnGame): BarnRound | null {
  return game.rounds[game.index] ?? null
}

export function tapBarn(game: BarnGame, choice: string): { game: BarnGame; event: 'wrong' | 'right' | null } {
  if (game.done || game.wait > 0) return { game, event: null }
  const round = currentBarn(game)
  if (!round) return { game, event: null }
  if (choice !== round.answer) return { game: { ...game, shake: 0.4, message: 'try' }, event: 'wrong' }
  return { game: { ...game, caught: game.caught + 1, wait: 0.7, message: 'yes', shake: 0 }, event: 'right' }
}

export function tickBarn(game: BarnGame, dt: number): BarnGame {
  let next = { ...game, shake: Math.max(0, game.shake - dt) }
  if (next.wait <= 0) return next
  next = { ...next, wait: next.wait - dt }
  if (next.wait > 0) return next
  const index = next.index + 1
  if (index >= next.rounds.length) return { ...next, index, done: true, wait: 0, message: '' }
  return { ...next, index, wait: 0, message: '' }
}

export type BarnBox = { id: string; label: string; x: number; y: number; w: number; h: number }

export function barnBoxes(game: BarnGame, width: number, height: number): BarnBox[] {
  const round = currentBarn(game)
  if (!round || game.done) return []
  if (game.mode === 'rhyme') {
    const w = Math.min(width * 0.32, 280)
    const h = Math.min(height * 0.28, 180)
    const y = height * 0.42
    return [
      { id: round.left, label: round.left.length === 1 || round.left.length > 2 ? round.left : `-${round.left}`, x: width * 0.5 - w - 16, y, w, h },
      { id: round.right, label: round.right.length === 1 || round.right.length > 2 ? round.right : `-${round.right}`, x: width * 0.5 + 16, y, w, h },
    ]
  }
  const count = round.choices.length
  const gap = 14
  const w = Math.min(width * 0.16, (width * 0.78 - gap * (count - 1)) / count)
  const h = Math.min(w * 0.9, height * 0.14)
  const total = count * w + (count - 1) * gap
  const x0 = (width - total) / 2
  const buttonTop = height - Math.max(64, height * 0.075) - 22
  const y = buttonTop - h - 18
  return round.choices.map((label) => ({ id: label, label, x: x0, y, w, h })).map((box, index) => ({ ...box, x: x0 + index * (w + gap) }))
}

export function hitBarn(game: BarnGame, sx: number, sy: number, width: number, height: number): string | null {
  for (const box of barnBoxes(game, width, height)) {
    if (sx >= box.x && sx <= box.x + box.w && sy >= box.y && sy <= box.y + box.h) return box.id
  }
  return null
}
