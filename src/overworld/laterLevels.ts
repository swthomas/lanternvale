/** Levels 13 to 16. Remaining sounds, blends, teen numbers, and first sentences. */

export const L13_SOUNDS = ['J', 'V', 'W', 'X', 'Y', 'Z', 'Q'] as const

export const L13_WORDS: { word: string; letters: string[] }[] = [
  { word: 'jam', letters: ['J', 'A', 'M'] },
  { word: 'van', letters: ['V', 'A', 'N'] },
  { word: 'web', letters: ['W', 'E', 'B'] },
  { word: 'box', letters: ['B', 'O', 'X'] },
  { word: 'fox', letters: ['F', 'O', 'X'] },
  { word: 'zip', letters: ['Z', 'I', 'P'] },
  { word: 'yam', letters: ['Y', 'A', 'M'] },
  { word: 'wig', letters: ['W', 'I', 'G'] },
  { word: 'jet', letters: ['J', 'E', 'T'] },
  { word: 'vet', letters: ['V', 'E', 'T'] },
]

export const L14_BLENDS = ['st', 'sp', 'tr', 'fl', 'gr', 'nd', 'mp', 'nt'] as const

export const L14_WORDS: { word: string; blend: string }[] = [
  { word: 'stop', blend: 'st' },
  { word: 'spot', blend: 'sp' },
  { word: 'trip', blend: 'tr' },
  { word: 'flag', blend: 'fl' },
  { word: 'frog', blend: 'gr' },
  { word: 'hand', blend: 'nd' },
  { word: 'lamp', blend: 'mp' },
  { word: 'tent', blend: 'nt' },
  { word: 'drum', blend: 'dr' },
  { word: 'crab', blend: 'cr' },
]

export const L15_ROUNDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((ones) => ({
  tens: 10,
  ones,
  answer: 10 + ones,
}))

export type SentenceRound = { sentence: string; target: string; words: string[] }

export const L16_ROUNDS: SentenceRound[] = [
  { sentence: 'The red dog ran.', target: 'dog', words: ['the', 'red', 'dog', 'ran'] },
  { sentence: 'A big cat sat.', target: 'cat', words: ['a', 'big', 'cat', 'sat'] },
  { sentence: 'Sam had a cup.', target: 'cup', words: ['sam', 'had', 'a', 'cup'] },
  { sentence: 'The frog can hop.', target: 'frog', words: ['the', 'frog', 'can', 'hop'] },
  { sentence: 'The sun is hot.', target: 'sun', words: ['the', 'sun', 'is', 'hot'] },
  { sentence: 'A pig is in mud.', target: 'pig', words: ['a', 'pig', 'is', 'in', 'mud'] },
]

export function l13Sound(index: number): string | null {
  return L13_SOUNDS[index] ?? null
}

export function l13Word(index: number): { word: string; letters: string[] } | null {
  return L13_WORDS[index] ?? null
}

export function l14Round(index: number): { word: string; blend: string } | null {
  return L14_WORDS[index] ?? null
}

export function l15Round(index: number): { tens: number; ones: number; answer: number } | null {
  return L15_ROUNDS[index] ?? null
}

export function l16Round(index: number): SentenceRound | null {
  return L16_ROUNDS[index] ?? null
}

export function laterRoundCount(level: 13 | 14 | 15 | 16): number {
  if (level === 13) return L13_SOUNDS.length + L13_WORDS.length
  if (level === 14) return L14_WORDS.length
  if (level === 15) return L15_ROUNDS.length
  return L16_ROUNDS.length
}
