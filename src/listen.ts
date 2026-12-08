/** Level 2: hear a letter, then find it. No alphabet order. Capitals only for now. */

import { LETTERS } from './alphabet.ts'

export const LISTEN_COUNT = 10
export const LISTEN_REPLAY_SECONDS = 15
export const LEVEL1_HINT_AFTER_MISSES = 3

export type LetterCase = 'upper' | 'lower'

export type ListenState = {
  order: string[]
  index: number
  cooldown: number
  search: number
  /** Ready for a lowercase round later. Level 2 ships capitals only. */
  letterCase: LetterCase
}

export function newListen(order: string[], letterCase: LetterCase = 'upper'): ListenState {
  return { order: order.slice(), index: 0, cooldown: 0, search: 0, letterCase }
}

/** Ten different capitals, in a random order. */
export function pickListenRound(rng: () => number, count = LISTEN_COUNT): string[] {
  const pool = LETTERS.slice()
  const out: string[] = []
  const n = Math.max(1, Math.min(count, pool.length))
  while (out.length < n) {
    const index = Math.floor(rng() * pool.length)
    out.push(pool.splice(index, 1)[0])
  }
  return out
}

export function listenTarget(state: ListenState): string | null {
  const letter = state.order[state.index]
  if (!letter) return null
  return state.letterCase === 'lower' ? letter.toLowerCase() : letter.toUpperCase()
}

export function listenDone(state: ListenState): boolean {
  return state.index >= state.order.length
}

export function tickListen(state: ListenState, dt: number): { state: ListenState; replay: boolean } {
  if (listenDone(state)) return { state, replay: false }
  const cooldown = Math.max(0, state.cooldown - dt)
  const search = state.search + Math.max(0, dt)
  const replay = search >= LISTEN_REPLAY_SECONDS
  return {
    state: { ...state, cooldown, search: replay ? 0 : search },
    replay,
  }
}

export type ListenTouch = {
  state: ListenState
  kind: 'correct' | 'wrong' | 'ignore' | 'done'
  letter: string
  need: string
  finished: boolean
}

export function touchListen(state: ListenState, letter: string): ListenTouch {
  const need = listenTarget(state) ?? ''
  const upper = letter.toUpperCase()
  if (!need) return { state, kind: 'done', letter: upper, need: '', finished: true }
  if (upper === need.toUpperCase()) {
    const index = state.index + 1
    const finished = index >= state.order.length
    return {
      state: { ...state, index, cooldown: 0, search: 0 },
      kind: 'correct',
      letter: upper,
      need: need.toUpperCase(),
      finished,
    }
  }
  if (state.cooldown > 0) return { state, kind: 'ignore', letter: upper, need: need.toUpperCase(), finished: false }
  return {
    state: { ...state, cooldown: 1.2 },
    kind: 'wrong',
    letter: upper,
    need: need.toUpperCase(),
    finished: false,
  }
}
