/** Harbor boats. Listen, then tap a boat. Math rounds count crates and hide Hear again. */
import { lessonFor, lighthouseCountNeed } from './curriculum.ts'

export const HARBOR_ROUNDS = 5

export type HarborGame = {
  mode: 'letter' | 'count'
  target: string
  choices: string[]
  need: number
  crates: boolean[]
  caught: number
  message: string
  wait: number
  done: boolean
  shake: number
}

function lettersFor(level: number): string[] {
  const rounds = lessonFor(level).rounds
  const found = rounds.map((round) => round.answer).filter((answer) => /^[A-Za-z]$/.test(answer)).map((answer) => answer.toUpperCase())
  return found.length ? found : ['A', 'B', 'C', 'D']
}

function deal(level: number, caught: number, rng: () => number): Pick<HarborGame, 'mode' | 'target' | 'choices' | 'need' | 'crates'> {
  const countNeed = lighthouseCountNeed(level)
  if (countNeed) {
    const need = Math.max(1, Math.min(8, countNeed - (caught % 2)))
    return { mode: 'count', target: String(need), choices: [], need, crates: Array.from({ length: 8 }, () => false) }
  }
  const pool = lettersFor(level)
  const target = pool[Math.floor(rng() * pool.length)] ?? 'A'
  const extras = pool.filter((letter) => letter !== target)
  while (extras.length < 2) extras.push(String.fromCharCode(65 + extras.length + 4))
  const choices = [target, extras[0]!, extras[1]!]
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const swap = choices[i]!
    choices[i] = choices[j]!
    choices[j] = swap
  }
  return { mode: 'letter', target, choices, need: 0, crates: [] }
}

export function startHarbor(level: number, rng: () => number = Math.random): HarborGame {
  return { ...deal(level, 0, rng), caught: 0, message: '', wait: 0, done: false, shake: 0 }
}

export function tapHarbor(game: HarborGame, choice: string): HarborGame {
  if (game.done || game.wait > 0) return game
  if (game.mode === 'count') {
    const index = Number(choice)
    if (!Number.isInteger(index) || index < 0 || index >= game.crates.length) return game
    const crates = game.crates.slice()
    crates[index] = !crates[index]
    return { ...game, crates, message: '' }
  }
  if (choice === game.target) return { ...game, message: 'Yes!', wait: 0.7, shake: 0 }
  return { ...game, message: 'Almost!', shake: 0.4 }
}

export function finishHarborCount(game: HarborGame): HarborGame {
  if (game.done || game.mode !== 'count') return game
  const count = game.crates.filter(Boolean).length
  if (count === game.need) return { ...game, message: 'Yes!', wait: 0.8 }
  if (count < game.need) return { ...game, message: `You have ${count} — need ${game.need - count} more!` }
  return { ...game, message: `That's ${count} — let's try ${game.need}!` }
}

export function tickHarbor(game: HarborGame, dt: number, level: number, rng: () => number = Math.random): HarborGame {
  let next = { ...game, shake: Math.max(0, game.shake - dt) }
  if (next.wait <= 0) return next
  next = { ...next, wait: next.wait - dt }
  if (next.wait > 0) return next
  if (next.message !== 'Yes!') return { ...next, message: '' }
  const caught = next.caught + 1
  if (caught >= HARBOR_ROUNDS) return { ...next, caught, done: true, wait: 0 }
  return { ...next, ...deal(level, caught, rng), caught, message: '', wait: 0, shake: 0 }
}

export function harborPrompt(game: HarborGame): string {
  if (game.done) return 'The harbor is ready!'
  return game.mode === 'count' ? 'How many crates?' : 'Listen and find the boat!'
}
