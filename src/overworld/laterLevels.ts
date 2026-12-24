/** Levels 13 to 16. Remaining sounds, blends, teen numbers, and first sentences. */
import { lessonFor } from './curriculum.ts'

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

export type QuestLevel = 17 | 18 | 19 | 20 | 21 | 22 | 23 | 24

export type QuestRound = {
  text: string
  answer: string
  find: string
  speak: string
  kind: 'word' | 'add' | 'take' | 'missing' | 'skip' | 'array' | 'story' | 'pop' | 'howmany'
  a: number
  b: number
  story: string
}

function wordRound(word: string, kind: QuestRound['kind'] = 'word', story = ''): QuestRound {
  return { text: word, answer: word, find: word, speak: story || word, kind, a: 0, b: 0, story }
}

export const L17_ROUNDS: QuestRound[] = ['cake', 'lake', 'bike', 'kite', 'home', 'bone', 'cube', 'tube'].map((word) => wordRound(word))

export const L18_ROUNDS: QuestRound[] = [
  { text: '8 + 5 = ?', answer: '13', find: '13', speak: '8 plus 5. How many altogether?', kind: 'add', a: 8, b: 5, story: '' },
  { text: '9 + 4 = ?', answer: '13', find: '13', speak: '9 plus 4. How many altogether?', kind: 'add', a: 9, b: 4, story: '' },
  { text: '7 + 6 = ?', answer: '13', find: '13', speak: '7 plus 6. How many altogether?', kind: 'add', a: 7, b: 6, story: '' },
  { text: '8 + 6 = ?', answer: '14', find: '14', speak: '8 plus 6. How many altogether?', kind: 'add', a: 8, b: 6, story: '' },
  { text: '9 + 8 = ?', answer: '17', find: '17', speak: '9 plus 8. How many altogether?', kind: 'add', a: 9, b: 8, story: '' },
  { text: '14 - 6 = ?', answer: '8', find: '8', speak: '14 take away 6. How many are left?', kind: 'take', a: 14, b: 6, story: '' },
  { text: '15 - 7 = ?', answer: '8', find: '8', speak: '15 take away 7. How many are left?', kind: 'take', a: 15, b: 7, story: '' },
  { text: '16 - 9 = ?', answer: '7', find: '7', speak: '16 take away 9. How many are left?', kind: 'take', a: 16, b: 9, story: '' },
  { text: '18 - 6 = ?', answer: '12', find: '12', speak: '18 take away 6. How many are left?', kind: 'take', a: 18, b: 6, story: '' },
  { text: '12 - 5 = ?', answer: '7', find: '7', speak: '12 take away 5. How many are left?', kind: 'take', a: 12, b: 5, story: '' },
]

export const L19_ROUNDS: QuestRound[] = ['cats', 'dogs', 'boxes', 'fishes', 'jumped', 'played', 'running', 'hopping'].map((word) => wordRound(word))

export const L20_ROUNDS: QuestRound[] = [
  { text: '3 + ? = 8', answer: '5', find: '5', speak: '3 plus what equals 8?', kind: 'missing', a: 3, b: 8, story: '' },
  { text: '5 + ? = 10', answer: '5', find: '5', speak: '5 plus what equals 10?', kind: 'missing', a: 5, b: 10, story: '' },
  { text: '9 - ? = 4', answer: '5', find: '5', speak: '9 take away what equals 4?', kind: 'missing', a: 9, b: 4, story: '' },
  { text: '10 - ? = 7', answer: '3', find: '3', speak: '10 take away what equals 7?', kind: 'missing', a: 10, b: 7, story: '' },
  { text: '4 + ? = 9', answer: '5', find: '5', speak: '4 plus what equals 9?', kind: 'missing', a: 4, b: 9, story: '' },
  { text: '6 + ? = 10', answer: '4', find: '4', speak: '6 plus what equals 10?', kind: 'missing', a: 6, b: 10, story: '' },
  { text: 'Sam has 3 shells. He finds 2 more. How many now?', answer: '5', find: '5', speak: 'Sam has 3 shells. He finds 2 more. How many now?', kind: 'missing', a: 3, b: 2, story: '' },
  { text: 'Mia has 8 apples. She gives 3 away. How many are left?', answer: '5', find: '5', speak: 'Mia has 8 apples. She gives 3 away. How many are left?', kind: 'missing', a: 8, b: 3, story: '' },
]

export const L21_ROUNDS: QuestRound[] = ['car', 'star', 'farm', 'fork', 'corn', 'fern', 'bird', 'turn', 'surf'].map((word) => wordRound(word))

export const L22_ROUNDS: QuestRound[] = ['rain', 'play', 'tree', 'leaf', 'boat', 'snow', 'night', 'pie'].map((word) => wordRound(word))

export const L23_ROUNDS: QuestRound[] = [
  { text: '3 rows of 2 = ?', answer: '6', find: '6', speak: '3 rows of 2. How many?', kind: 'array', a: 3, b: 2, story: '' },
  { text: '2, 4, 6, ?', answer: '8', find: '8', speak: '2, 4, 6, what comes next?', kind: 'skip', a: 2, b: 6, story: '' },
  { text: '5, 10, 15, ?', answer: '20', find: '20', speak: '5, 10, 15, what comes next?', kind: 'skip', a: 5, b: 15, story: '' },
  { text: '10, 20, 30, ?', answer: '40', find: '40', speak: '10, 20, 30, what comes next?', kind: 'skip', a: 10, b: 30, story: '' },
  { text: '2 rows of 5 = ?', answer: '10', find: '10', speak: '2 rows of 5. How many?', kind: 'array', a: 2, b: 5, story: '' },
  { text: '4 rows of 2 = ?', answer: '8', find: '8', speak: '4 rows of 2. How many?', kind: 'array', a: 4, b: 2, story: '' },
  { text: '2, 4, 6, 8, ?', answer: '10', find: '10', speak: '2, 4, 6, 8, what comes next?', kind: 'skip', a: 2, b: 8, story: '' },
  { text: '5 rows of 2 = ?', answer: '10', find: '10', speak: '5 rows of 2. How many?', kind: 'array', a: 5, b: 2, story: '' },
]

export const L24_ROUNDS: QuestRound[] = [
  wordRound('boat', 'story', 'The red boat can sail. Sam rode the boat home.'),
  wordRound('cake', 'story', 'The cake is on the plate. Mom made the cake.'),
  wordRound('rain', 'story', 'The rain can fall. The dog ran in the rain.'),
  wordRound('star', 'story', 'A star is in the sky. The star is bright.'),
  wordRound('bike', 'story', 'Sam has a bike. He rode the bike home.'),
  wordRound('leaf', 'story', 'A green leaf fell. The leaf is on the path.'),
]

const QUESTS: Record<QuestLevel, QuestRound[]> = {
  17: L17_ROUNDS,
  18: L18_ROUNDS,
  19: L19_ROUNDS,
  20: L20_ROUNDS,
  21: L21_ROUNDS,
  22: L22_ROUNDS,
  23: L23_ROUNDS,
  24: L24_ROUNDS,
}

export function isQuestLevel(level: number): boolean {
  return level >= 2 && level <= 65
}

export function questRounds(level: number): QuestRound[] {
  if (level >= 2 && level <= 65) return lessonFor(level).rounds
  return QUESTS[level as QuestLevel] ?? []
}

export function questRound(level: number, index: number): QuestRound | null {
  return questRounds(level)[index] ?? null
}

export function questFindLabels(level: number): string[] {
  return [...new Set(questRounds(level).map((round) => round.find))]
}
