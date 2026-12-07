import { LETTERS, makeLetterItem, type LetterItem, type Rng } from '../content.ts'

export const HUNT_ROUND = 3

/** The next sound-hunt item. Three different letters, and not the same answer twice in a row. */
export function nextHuntItem(rng: Rng, previous: string | null): LetterItem {
  let item = makeLetterItem(rng, 'sound')
  for (let i = 0; i < 8 && item.answer === previous; i++) item = makeLetterItem(rng, 'sound')
  return item
}

export function huntChoicesDistinct(item: LetterItem): boolean {
  const letters = item.choices.map((choice) => choice.letter)
  return letters.length === 3 && new Set(letters).size === 3 && letters.filter((letter) => letter === item.answer).length === 1
}

export function advanceHunt(correct: number, ok: boolean): { correct: number; done: boolean } {
  if (!ok) return { correct, done: false }
  const next = correct + 1
  return { correct: next >= HUNT_ROUND ? 0 : next, done: next >= HUNT_ROUND }
}

export function huntUsesKnownLetters(item: LetterItem): boolean {
  return item.choices.every((choice) => (LETTERS as readonly string[]).includes(choice.letter))
}
