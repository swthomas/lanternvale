export const LETTERS = ['s', 'a', 't', 'p', 'i', 'n'] as const
export type LetterId = (typeof LETTERS)[number]

export type LetterChoice = { letter: LetterId; upper: boolean }

export type LetterItem = {
  prompt: 'sound' | 'name'
  answer: LetterId
  choices: LetterChoice[]
}

export type NumberItem =
  | { kind: 'set'; count: number; choices: number[] }
  | { kind: 'group'; count: number; choices: number[] }

export type Rng = () => number

export function mulberry32(seed: number): Rng {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)]
}

function shuffle<T>(rng: Rng, items: T[]): T[] {
  const copy = items.slice()
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = copy[i]
    copy[i] = copy[j]
    copy[j] = tmp
  }
  return copy
}

export function glyphFor(choice: LetterChoice): string {
  return choice.upper ? choice.letter.toUpperCase() : choice.letter
}

export function makeLetterItem(rng: Rng, prompt: 'sound' | 'name'): LetterItem {
  const answer = pick(rng, LETTERS)
  const others = shuffle(
    rng,
    LETTERS.filter((letter) => letter !== answer),
  ).slice(0, 2)
  let choices: LetterChoice[] = shuffle(rng, [answer, ...others]).map((letter) => ({
    letter,
    upper: rng() < 0.5,
  }))
  const allUpper = choices.every((choice) => choice.upper)
  const allLower = choices.every((choice) => !choice.upper)
  if (allUpper || allLower) {
    choices = choices.map((choice, index) => (index === 0 ? { ...choice, upper: !choice.upper } : choice))
  }
  return { prompt, answer, choices }
}

function distractors(count: number): number[] {
  const near: number[] = []
  for (let step = 1; step <= 3; step++) {
    if (count - step >= 0) near.push(count - step)
    if (count + step <= 10) near.push(count + step)
  }
  return near
}

export function makeNumberItem(rng: Rng, kind: 'set' | 'group'): NumberItem {
  const count = Math.floor(rng() * 11)
  const choices = shuffle(rng, distractors(count)).slice(0, 2)
  return { kind, count, choices: shuffle(rng, [count, ...choices]) }
}

export const TEST_LETTER_ITEMS: LetterItem[] = [
  {
    prompt: 'sound',
    answer: 's',
    choices: [
      { letter: 's', upper: true },
      { letter: 'a', upper: false },
      { letter: 't', upper: true },
    ],
  },
]

export const TEST_NUMBER_ITEMS: NumberItem[] = [
  { kind: 'set', count: 3, choices: [2, 3, 5] },
  { kind: 'group', count: 4, choices: [1, 4, 7] },
]
