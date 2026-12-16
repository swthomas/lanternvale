/** Systematic phonics order. Level 3 starts with the first eight, then the rest. */
export const PHONEME_ORDER = [
  'S', 'A', 'T', 'P', 'I', 'N', 'M', 'D',
  'G', 'O', 'C', 'K', 'E', 'U', 'R', 'H',
  'B', 'F', 'L', 'J', 'V', 'W', 'X', 'Y', 'Z', 'Q',
] as const

export const SOUND_COUNT = 8

/** Short-vowel CVC words using only s, a, t, p, i, n, m, d. No animals. */
export const CVC_WORDS: { word: string; letters: [string, string, string] }[] = [
  { word: 'map', letters: ['M', 'A', 'P'] },
  { word: 'pan', letters: ['P', 'A', 'N'] },
  { word: 'pin', letters: ['P', 'I', 'N'] },
  { word: 'mat', letters: ['M', 'A', 'T'] },
]

export function soundRound(): string[] {
  return PHONEME_ORDER.slice(0, SOUND_COUNT)
}

export function levelOpen(level: 1 | 2 | 3 | 4, done: { level1: boolean; level2: boolean; level3: boolean }): boolean {
  if (level === 1) return true
  if (level === 2) return done.level1
  if (level === 3) return done.level2
  if (level === 4) return done.level3
  return false
}
