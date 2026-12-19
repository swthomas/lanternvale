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

export function mathAnswer(level: 9 | 10, index: number): string | null {
  if (level === 9) {
    const round = COUNT_ROUNDS[index]
    return round ? String(round.count) : null
  }
  const round = ADD_ROUNDS[index]
  return round ? String(round.a + round.b) : null
}

export function mathRoundCount(level: 9 | 10): number {
  return level === 9 ? COUNT_ROUNDS.length : ADD_ROUNDS.length
}
