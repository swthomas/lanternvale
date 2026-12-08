/** Alphabet Search. Pure rules: order, wrong letters, hints, rewards, and saves. */

export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')
export const HINT_SECONDS = 20
export const WRONG_COOLDOWN = 1.5
export const LETTERS_PER_REWARD = 5
export const REWARD_GROUPS = 5

export type Alpha = {
  found: number
  cooldown: number
  search: number
  hint: boolean
}

export type TouchKind = 'correct' | 'wrong' | 'ignore' | 'done'

export type TouchOutcome = {
  state: Alpha
  kind: TouchKind
  letter: string
  need: string
  finished: boolean
  reward: boolean
}

export function newAlpha(found = 0): Alpha {
  return { found: clampFound(found), cooldown: 0, search: 0, hint: false }
}

export function clampFound(found: number): number {
  if (!Number.isFinite(found)) return 0
  return Math.max(0, Math.min(LETTERS.length, Math.floor(found)))
}

export function letterOf(found: number): string | null {
  const n = clampFound(found)
  return n < LETTERS.length ? LETTERS[n] : null
}

export function letterIndex(letter: string): number {
  return LETTERS.indexOf(letter.toUpperCase())
}

/** Letters the child has already collected, in order. Reward games may use only these. */
export function knownLetters(found: number): string[] {
  return LETTERS.slice(0, clampFound(found))
}

export function rewardsEarned(found: number): number {
  return Math.min(REWARD_GROUPS, Math.floor(clampFound(found) / LETTERS_PER_REWARD))
}

/** A reward is waiting when a group of five has been found and not yet played. */
export function meadowOpen(found: number, claimed: number): boolean {
  const earned = rewardsEarned(found)
  const used = Number.isFinite(claimed) ? Math.max(0, Math.floor(claimed)) : 0
  return earned > used
}

export function tickAlpha(state: Alpha, dt: number): { state: Alpha; hintStarted: boolean } {
  if (state.found >= LETTERS.length) return { state, hintStarted: false }
  const cooldown = Math.max(0, state.cooldown - dt)
  const search = state.search + Math.max(0, dt)
  const hintStarted = !state.hint && search >= HINT_SECONDS
  return {
    state: { ...state, cooldown, search, hint: state.hint || hintStarted },
    hintStarted,
  }
}

/**
 * Touching the next letter collects it. Any other letter stays put.
 * A short cooldown swallows extra wrong touches so a brush does not spam.
 * The correct letter still counts during that cooldown.
 */
export function touchAlpha(state: Alpha, letter: string): TouchOutcome {
  const need = letterOf(state.found)
  const upper = letter.toUpperCase()
  if (!need) {
    return { state, kind: 'done', letter: upper, need: '', finished: true, reward: false }
  }
  if (upper === need) {
    const found = state.found + 1
    const finished = found >= LETTERS.length
    const reward = !finished && found % LETTERS_PER_REWARD === 0
    return {
      state: { found, cooldown: 0, search: 0, hint: false },
      kind: 'correct',
      letter: upper,
      need,
      finished,
      reward,
    }
  }
  if (state.cooldown > 0) {
    return { state, kind: 'ignore', letter: upper, need, finished: false, reward: false }
  }
  return {
    state: { ...state, cooldown: WRONG_COOLDOWN },
    kind: 'wrong',
    letter: upper,
    need,
    finished: false,
    reward: false,
  }
}

export type LetterChoice = { target: string; options: string[] }

/** Three different letters, all from the ones already found. The target is one of them. */
export function letterChoices(known: string[], rng: () => number): LetterChoice {
  const pool = known.map((item) => item.toUpperCase()).filter((item) => LETTERS.includes(item))
  const unique = [...new Set(pool)]
  if (unique.length === 0) unique.push('A')
  const target = unique[Math.floor(rng() * unique.length)] ?? 'A'
  const options = [target]
  const rest = unique.filter((item) => item !== target)
  while (options.length < 3 && rest.length > 0) {
    const index = Math.floor(rng() * rest.length)
    options.push(rest.splice(index, 1)[0])
  }
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const swap = options[i]
    options[i] = options[j]
    options[j] = swap
  }
  return { target, options }
}

export type PlacedLetter = { letter: string; x: number; y: number }

/** The closest still-waiting letter under the hero, if they are standing on it. */
export function letterUnderfoot(letters: PlacedLetter[], x: number, y: number, found: number, radius = 0.62): PlacedLetter | null {
  let best: PlacedLetter | null = null
  let bestD = radius
  for (const cell of letters) {
    if (letterIndex(cell.letter) < found) continue
    const d = Math.hypot(cell.x + 0.5 - x, cell.y + 0.5 - y)
    if (d < bestD) {
      bestD = d
      best = cell
    }
  }
  return best
}
