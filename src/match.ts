/** Capital and lowercase matching. Five correct matches bank three basketball shots. */

import { LETTERS } from './alphabet.ts'

export const MATCHES_FOR_SHOTS = 5
export const SHOTS_EARNED = 3

export type CaseKind = 'upper' | 'lower'

export type MatchItem = {
  shown: string
  shownCase: CaseKind
  choices: string[]
  answer: string
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const out = items.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const swap = out[i]
    out[i] = out[j]
    out[j] = swap
  }
  return out
}

function poolOf(known: string[]): string[] {
  const upper = known.map((item) => item.toUpperCase()).filter((item) => LETTERS.includes(item))
  return [...new Set(upper)]
}

/** Show a capital and offer lowercase choices, or the reverse. Only letters already found. */
export function makeMatch(known: string[], rng: () => number): MatchItem {
  const pool = poolOf(known)
  if (pool.length === 0) pool.push('A')
  const target = pool[Math.floor(rng() * pool.length)] ?? 'A'
  const shownCase: CaseKind = rng() < 0.5 ? 'upper' : 'lower'
  const others = pool.filter((item) => item !== target)
  const want = Math.min(pool.length >= 4 ? 4 : Math.max(2, pool.length), 4)
  const picked = [target]
  const rest = others.slice()
  while (picked.length < want && rest.length > 0) {
    picked.push(rest.splice(Math.floor(rng() * rest.length), 1)[0])
  }
  const face = (letter: string) => (shownCase === 'upper' ? letter.toLowerCase() : letter)
  const choices = shuffle(picked, rng).map(face)
  return {
    shown: shownCase === 'upper' ? target : target.toLowerCase(),
    shownCase,
    choices,
    answer: face(target),
  }
}

export function matchOk(item: MatchItem, pick: string): boolean {
  return pick === item.answer
}

/** Total shots earned for a number of correct matches. Each fifth correct adds three. */
export function shotsBanked(correct: number): number {
  const n = Number.isFinite(correct) ? Math.max(0, Math.floor(correct)) : 0
  return Math.floor(n / MATCHES_FOR_SHOTS) * SHOTS_EARNED
}

/** An open match screen must not be rebuilt. `hidden === false` means it is showing. */
export function shouldOpenMatch(hidden: unknown): boolean {
  return hidden !== false
}

export function noteMatchCorrect(correctBefore: number): { correct: number; shotsGained: number } {
  const before = Math.max(0, Math.floor(correctBefore))
  const correct = before + 1
  return { correct, shotsGained: shotsBanked(correct) - shotsBanked(before) }
}
