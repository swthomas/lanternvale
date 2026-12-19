/** Levels 9 and 10. One number is on the island at a time. */

export type CountRound = { count: number; kind: 'shell' | 'coconut' | 'star' | 'apple' }

export type AddRound = { a: number; b: number; kind: 'shell' | 'coconut' | 'star' | 'apple' }

const KINDS: CountRound['kind'][] = ['shell', 'coconut', 'star', 'apple']

export const COUNT_ROUNDS: CountRound[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((count, index) => ({
  count,
  kind: KINDS[index % KINDS.length],
}))

export const ADD_ROUNDS: AddRound[] = [
  { a: 1, b: 1, kind: 'apple' },
  { a: 2, b: 1, kind: 'star' },
  { a: 3, b: 2, kind: 'apple' },
  { a: 2, b: 3, kind: 'shell' },
  { a: 4, b: 1, kind: 'coconut' },
  { a: 3, b: 3, kind: 'star' },
  { a: 5, b: 2, kind: 'apple' },
  { a: 4, b: 4, kind: 'shell' },
  { a: 6, b: 3, kind: 'coconut' },
  { a: 2, b: 7, kind: 'star' },
]

export type TakeRound = { a: number; b: number; kind: 'shell' | 'coconut' | 'star' | 'apple' }

export const TAKE_ROUNDS: TakeRound[] = [
  { a: 5, b: 2, kind: 'apple' },
  { a: 7, b: 3, kind: 'star' },
  { a: 10, b: 4, kind: 'coconut' },
  { a: 6, b: 1, kind: 'shell' },
  { a: 8, b: 3, kind: 'apple' },
  { a: 9, b: 5, kind: 'star' },
  { a: 4, b: 2, kind: 'shell' },
  { a: 10, b: 6, kind: 'coconut' },
  { a: 7, b: 2, kind: 'apple' },
  { a: 8, b: 5, kind: 'star' },
]

export const DIGRAPH_ROUNDS = ['sh', 'ch', 'th', 'ck', 'sh', 'ch', 'th', 'ck'] as const

export function mathAnswer(level: 9 | 10 | 12, index: number): string | null {
  if (level === 9) {
    const round = COUNT_ROUNDS[index]
    return round ? String(round.count) : null
  }
  if (level === 12) {
    const round = TAKE_ROUNDS[index]
    return round ? String(round.a - round.b) : null
  }
  const round = ADD_ROUNDS[index]
  return round ? String(round.a + round.b) : null
}

export function mathRoundCount(level: 9 | 10 | 12): number {
  if (level === 9) return COUNT_ROUNDS.length
  if (level === 12) return TAKE_ROUNDS.length
  return ADD_ROUNDS.length
}

export function digraphAnswer(index: number): string | null {
  return DIGRAPH_ROUNDS[index] ?? null
}
