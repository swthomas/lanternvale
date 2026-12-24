/** Stop brute-force clicking. Two misses on a short round, or three misses in a game, restart it. */

export const SLOW_DOWN = "Oops! Let's slow down and try again!"

export type GuessGuard = {
  roundMisses: number
  gameMisses: number
}

export function freshGuard(): GuessGuard {
  return { roundMisses: 0, gameMisses: 0 }
}

export function noteHit(guard: GuessGuard): GuessGuard {
  return { roundMisses: 0, gameMisses: guard.gameMisses }
}

export function noteMiss(guard: GuessGuard, choices: number): { guard: GuessGuard; reset: boolean } {
  const roundMisses = guard.roundMisses + 1
  const gameMisses = guard.gameMisses + 1
  const roundLimit = choices <= 3 ? 2 : 3
  const reset = roundMisses >= roundLimit || gameMisses >= 3
  return { guard: reset ? freshGuard() : { roundMisses, gameMisses }, reset }
}
