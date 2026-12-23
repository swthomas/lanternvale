/** Systematic phonics. Levels 3 and 5 teach sounds. 4 and 6 blend words. 7 sorts pictures. 8 reviews misses. */

export type GameLevel = number

export const PHONEME_ORDER = [
  'S', 'A', 'T', 'P', 'I', 'N', 'M', 'D',
  'G', 'O', 'C', 'K', 'E', 'U', 'R', 'H',
  'B', 'F', 'L', 'J', 'V', 'W', 'X', 'Y', 'Z', 'Q',
] as const

export const SOUND_COUNT = 8

/** Next sounds after s, a, t, p, i, n, m, d. B is not in the first three, and D is not in this set. */
export const L5_SOUNDS = ['G', 'O', 'C', 'K', 'E', 'U', 'R', 'H', 'B', 'F', 'L'] as const

/** Short-vowel CVC words using only s, a, t, p, i, n, m, d. No animals. */
export const CVC_WORDS: { word: string; letters: [string, string, string] }[] = [
  { word: 'map', letters: ['M', 'A', 'P'] },
  { word: 'pan', letters: ['P', 'A', 'N'] },
  { word: 'pin', letters: ['P', 'I', 'N'] },
  { word: 'mat', letters: ['M', 'A', 'T'] },
]

/** Short o, e, and u words. Objects and actions only. No animals or insects. */
export const L6_WORDS: { word: string; letters: [string, string, string] }[] = [
  { word: 'pot', letters: ['P', 'O', 'T'] },
  { word: 'top', letters: ['T', 'O', 'P'] },
  { word: 'hot', letters: ['H', 'O', 'T'] },
  { word: 'red', letters: ['R', 'E', 'D'] },
  { word: 'ten', letters: ['T', 'E', 'N'] },
  { word: 'bed', letters: ['B', 'E', 'D'] },
  { word: 'sun', letters: ['S', 'U', 'N'] },
  { word: 'cup', letters: ['C', 'U', 'P'] },
  { word: 'mud', letters: ['M', 'U', 'D'] },
  { word: 'hug', letters: ['H', 'U', 'G'] },
]

export type PictureRound = { sound: string; choices: [string, string, string] }

/** The voice plays one sound. The child picks the object that starts with it. */
export const L7_ROUNDS: PictureRound[] = [
  { sound: 'S', choices: ['sun', 'cup', 'pot'] },
  { sound: 'P', choices: ['pot', 'sun', 'mat'] },
  { sound: 'M', choices: ['mud', 'ten', 'cup'] },
  { sound: 'T', choices: ['top', 'bed', 'sun'] },
  { sound: 'H', choices: ['hot', 'cup', 'ten'] },
]

const CONFUSABLE = new Set(['B', 'D', 'P', 'Q'])

export type ReviewItem =
  | { kind: 'sound'; letter: string }
  | { kind: 'word'; word: string; letters: [string, string, string] }

const WORD_BANK = [...CVC_WORDS, ...L6_WORDS]
const FALLBACK_LETTERS = ['S', 'A', 'M', 'O']
const FALLBACK_WORDS = ['map', 'pot', 'sun']

export function soundRound(): string[] {
  return PHONEME_ORDER.slice(0, SOUND_COUNT)
}

export function l5Sounds(): string[] {
  return [...L5_SOUNDS]
}

/** How strong the mnemonic picture is. Early rounds are full. Later rounds fade it out. */
export function mnemonicAlpha(roundIndex: number, roundCount: number): number {
  if (roundCount <= 1) return 1
  const t = roundIndex / (roundCount - 1)
  if (t <= 0.2) return 1
  if (t >= 0.72) return 0
  return 1 - (t - 0.2) / 0.52
}

export function levelOpen(
  level: GameLevel,
  done: {
    level1: boolean
    level2: boolean
    level3: boolean
    level4?: boolean
    level5?: boolean
    level6?: boolean
    level7?: boolean
    level8?: boolean
    level9?: boolean
    level10?: boolean
    level11?: boolean
    level12?: boolean
    level13?: boolean
    level14?: boolean
    level15?: boolean
    level16?: boolean
    level17?: boolean
    level18?: boolean
    level19?: boolean
    level20?: boolean
    level21?: boolean
    level22?: boolean
    level23?: boolean
    levelsDone?: number[]
  },
): boolean {
  if (level === 1) return true
  if (level === 2) return done.level1
  if (level === 3) return done.level2
  if (level === 4) return done.level3
  if (level === 5) return done.level4 === true
  if (level === 6) return done.level5 === true
  if (level === 7) return done.level6 === true
  if (level === 8) return done.level7 === true
  if (level === 9) return done.level8 === true
  if (level === 10) return done.level9 === true
  if (level === 11) return done.level10 === true
  if (level === 12) return done.level11 === true
  if (level === 13) return done.level12 === true
  if (level === 14) return done.level13 === true
  if (level === 15) return done.level14 === true
  if (level === 16) return done.level15 === true
  if (level === 17) return done.level16 === true
  if (level === 18) return done.level17 === true
  if (level === 19) return done.level18 === true
  if (level === 20) return done.level19 === true
  if (level === 21) return done.level20 === true
  if (level === 22) return done.level21 === true
  if (level === 23) return done.level22 === true
  if (level >= 2 && level <= 50) {
    if (done.levelsDone?.includes(level - 1)) return true
    const flags = done as unknown as Record<string, boolean | undefined>
    return flags[`level${level - 1}`] === true
  }
  return false
}

export function initialSound(word: string): string {
  return word[0]?.toUpperCase() ?? ''
}

/** b, d, p, and q are not choices in the same picture round until the child has a streak. */
export function roundKeepsConfusable(choices: string[], streak: number): boolean {
  const hits = choices.map(initialSound).filter((letter) => CONFUSABLE.has(letter))
  if (streak < 3 && hits.length > 1) return false
  return true
}

function unique(values: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const value of values) {
    const key = value.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(value)
  }
  return out
}

/** Missed letters and words first, then a short mix of earlier work so the review is never empty. */
export function buildReview(missedLetters: string[], missedWords: string[]): ReviewItem[] {
  const items: ReviewItem[] = []
  const letters = unique(missedLetters.map((letter) => letter.toUpperCase())).filter((letter) => /^[A-Z]$/.test(letter))
  const words = unique(missedWords.map((word) => word.toLowerCase()))
    .map((word) => WORD_BANK.find((item) => item.word === word))
    .filter((item): item is (typeof WORD_BANK)[number] => !!item)
  const count = Math.max(letters.length, words.length, 1)
  for (let i = 0; i < count; i++) {
    if (letters[i]) items.push({ kind: 'sound', letter: letters[i] })
    if (words[i]) items.push({ kind: 'word', word: words[i].word, letters: words[i].letters })
  }
  for (const letter of FALLBACK_LETTERS) {
    if (items.length >= 6) break
    if (!items.some((item) => item.kind === 'sound' && item.letter === letter)) items.push({ kind: 'sound', letter })
  }
  for (const word of FALLBACK_WORDS) {
    if (items.length >= 6) break
    const found = WORD_BANK.find((item) => item.word === word)
    if (found && !items.some((item) => item.kind === 'word' && item.word === word)) {
      items.push({ kind: 'word', word: found.word, letters: found.letters })
    }
  }
  return items.slice(0, 8)
}
