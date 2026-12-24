/** Sixty-five K–1 mastery levels in six stages. */
import type { QuestRound } from './laterLevels.ts'
import { popPrompt } from './popBalloons.ts'

export const MAX_LEVEL = 65

export type StageId = 1 | 2 | 3 | 4 | 5 | 6

export type LevelLesson = {
  id: number
  stage: StageId
  title: string
  rounds: QuestRound[]
}

function word(text: string, story = ''): QuestRound {
  return { text: story || text, answer: text, find: text, speak: story || text, kind: story ? 'story' : 'word', a: 0, b: 0, story }
}

function math(text: string, answer: string, kind: QuestRound['kind'], a: number, b: number, speak: string): QuestRound {
  return { text, answer, find: answer, speak, kind, a, b, story: '' }
}

function words(list: string[]): QuestRound[] {
  return list.map((item) => word(item))
}

function letters(list: string[]): QuestRound[] {
  const rounds: QuestRound[] = []
  while (rounds.length < 6) {
    for (const letter of list) {
      if (rounds.length >= 6) break
      rounds.push(word(letter, `Find the letter ${letter}.`))
      rounds[rounds.length - 1] = { ...rounds[rounds.length - 1]!, text: `Find ${letter}`, answer: letter, find: letter, speak: `Find the letter ${letter}.`, kind: 'word', story: '' }
    }
  }
  return rounds
}

function lowers(list: string[]): QuestRound[] {
  const rounds: QuestRound[] = []
  while (rounds.length < 6) {
    for (const upper of list) {
      if (rounds.length >= 6) break
      const lower = upper.toLowerCase()
      rounds.push({ text: upper, answer: lower, find: lower, speak: `Find lowercase ${lower}.`, kind: 'word', a: 0, b: 0, story: '' })
    }
  }
  return rounds
}

function counts(values: number[]): QuestRound[] {
  const rounds: QuestRound[] = []
  let i = 0
  while (rounds.length < 6) {
    const n = values[i % values.length]!
    if (i % 2 === 0) {
      rounds.push({ text: popPrompt(n), answer: String(n), find: String(n), speak: popPrompt(n), kind: 'pop', a: n, b: 0, story: '' })
    } else {
      rounds.push({ text: 'How many?', answer: String(n), find: String(n), speak: 'How many?', kind: 'howmany', a: n, b: 0, story: '' })
    }
    i += 1
  }
  return rounds
}

function sounds(list: string[]): QuestRound[] {
  const rounds: QuestRound[] = []
  while (rounds.length < 6) {
    for (const letter of list) {
      if (rounds.length >= 6) break
      rounds.push({ text: letter, answer: letter, find: letter, speak: letter, kind: 'word', a: 0, b: 0, story: '' })
    }
  }
  return rounds
}

function beginnings(wordsList: string[]): QuestRound[] {
  return wordsList.map((item) => ({ text: item, answer: item[0]!.toUpperCase(), find: item[0]!.toUpperCase(), speak: item, kind: 'word', a: 0, b: 0, story: '' }))
}

export const STAGES: { id: StageId; min: number; max: number; title: string; blurb: string }[] = [
  { id: 1, min: 1, max: 15, title: 'Stage 1 · Letter Recognition & Counting 1–5 (L1–L15)', blurb: 'Letter names, lowercase matches, and counting to 5' },
  { id: 2, min: 16, max: 25, title: 'Stage 2 · Letter Sounds & Counting 1–10 (L16–L25)', blurb: 'Letter sounds, beginning sounds, and counting to 10' },
  { id: 3, min: 26, max: 35, title: 'Stage 3 · CVC Words & Math to 10 (L26–L35)', blurb: 'Short-vowel families and math within 10' },
  { id: 4, min: 36, max: 45, title: 'Stage 4 · Digraphs & Teen Numbers (L36–L45)', blurb: 'Digraphs, endings, teens, and first phrases' },
  { id: 5, min: 46, max: 55, title: 'Stage 5 · Blends, Silent-E & Math to 20 (L46–L55)', blurb: 'Blends, silent e, and math within 20' },
  { id: 6, min: 56, max: 65, title: 'Stage 6 · Vowel Teams & Stories (L56–L65)', blurb: 'Endings, vowel teams, skip counting, and stories' },
]

const LESSONS: Record<number, QuestRound[]> = {

  2: letters(['A', 'B', 'C', 'D']),
  3: letters(['E', 'F', 'G', 'H']),
  4: counts([1, 2, 3]),
  5: letters(['I', 'J', 'K', 'L']),
  6: letters(['M', 'N', 'O', 'P']),
  7: counts([1, 2, 3, 4, 5]),
  8: letters(['Q', 'R', 'S', 'T', 'U']),
  9: letters(['V', 'W', 'X', 'Y', 'Z']),
  10: counts([1, 2, 3, 4, 5]),
  11: letters(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M']),
  12: letters(['N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z']),
  13: lowers(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M']),
  14: lowers(['N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z']),
  15: letters(['A', 'E', 'I', 'M', 'Q', 'Z']),
  16: counts([6, 7, 8, 9, 10]),
  17: sounds(['S', 'A', 'T', 'P']),
  18: sounds(['I', 'N', 'M', 'D']),
  19: counts([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]),
  20: sounds(['G', 'O', 'C', 'K', 'E', 'U']),
  21: sounds(['R', 'H', 'B', 'F', 'L', 'J', 'V', 'W', 'X', 'Y', 'Z']),
  22: beginnings(['apple', 'ball', 'cat', 'dog', 'egg', 'fish']),
  23: beginnings(['nest', 'pig', 'queen', 'sun', 'top', 'van']),
  24: counts([2, 4, 6, 8, 10, 7]),
  25: [
    word('A', 'Find the letter A.'),
    word('m', 'Find lowercase m.'),
    { text: 'How many?', answer: '8', find: '8', speak: 'How many?', kind: 'howmany', a: 8, b: 0, story: '' },
    { text: 'S', answer: 'S', find: 'S', speak: 'S', kind: 'word', a: 0, b: 0, story: '' },
    { text: 'sun', answer: 'S', find: 'S', speak: 'sun', kind: 'word', a: 0, b: 0, story: '' },
    { text: 'Pop 10 balloons!', answer: '10', find: '10', speak: 'Pop 10 balloons!', kind: 'pop', a: 10, b: 0, story: '' },
  ],

  26: words(['at', 'in', 'sat', 'pin', 'cat', 'hat', 'man', 'pan']),
  27: words(['sit', 'pin', 'lip', 'sip', 'tin', 'pit']),
  28: words(['pot', 'hop', 'dog', 'top', 'mop', 'log']),
  29: words(['red', 'hen', 'bed', 'ten', 'pen', 'net']),
  30: words(['sun', 'cup', 'hug', 'bug', 'mud', 'run']),
  31: words(['map', 'sit', 'hot', 'red', 'sun', 'pin']),
  32: [
    math('3 + ? = 5', '2', 'missing', 3, 5, '3 plus what makes 5?'),
    math('4 + ? = 5', '1', 'missing', 4, 5, '4 plus what makes 5?'),
    math('6 + ? = 10', '4', 'missing', 6, 10, '6 plus what makes 10?'),
    math('7 + ? = 10', '3', 'missing', 7, 10, '7 plus what makes 10?'),
    math('2 + ? = 10', '8', 'missing', 2, 10, '2 plus what makes 10?'),
    math('5 + ? = 10', '5', 'missing', 5, 10, '5 plus what makes 10?'),
  ],
  33: [
    math('2 + 3 = ?', '5', 'add', 2, 3, '2 plus 3'),
    math('4 + 1 = ?', '5', 'add', 4, 1, '4 plus 1'),
    math('6 + 2 = ?', '8', 'add', 6, 2, '6 plus 2'),
    math('5 + 4 = ?', '9', 'add', 5, 4, '5 plus 4'),
    math('3 + 6 = ?', '9', 'add', 3, 6, '3 plus 6'),
    math('7 + 3 = ?', '10', 'add', 7, 3, '7 plus 3'),
  ],
  34: [
    math('5 - 2 = ?', '3', 'take', 5, 2, '5 take away 2'),
    math('8 - 3 = ?', '5', 'take', 8, 3, '8 take away 3'),
    math('9 - 4 = ?', '5', 'take', 9, 4, '9 take away 4'),
    math('10 - 6 = ?', '4', 'take', 10, 6, '10 take away 6'),
    math('7 - 1 = ?', '6', 'take', 7, 1, '7 take away 1'),
    math('6 - 2 = ?', '4', 'take', 6, 2, '6 take away 2'),
  ],
  35: [
    math('4 + 5 = ?', '9', 'add', 4, 5, '4 plus 5'),
    math('9 - 3 = ?', '6', 'take', 9, 3, '9 take away 3'),
    math('6 + 3 = ?', '9', 'add', 6, 3, '6 plus 3'),
    math('10 - 4 = ?', '6', 'take', 10, 4, '10 take away 4'),
    math('8 + 2 = ?', '10', 'add', 8, 2, '8 plus 2'),
    math('7 - 5 = ?', '2', 'take', 7, 5, '7 take away 5'),
  ],
  36: words(['ship', 'shop', 'fish', 'shed', 'shut', 'dish']),
  37: words(['chin', 'chip', 'chat', 'chop', 'rich', 'much']),
  38: words(['thin', 'bath', 'math', 'path', 'with', 'this']),
  39: words(['whip', 'when', 'whiz', 'which', 'wham', 'whit']),
  40: words(['duck', 'sock', 'back', 'neck', 'pack', 'kick']),
  41: words(['hill', 'bell', 'moss', 'buzz', 'puff', 'doll']),
  42: words(['ship', 'map', 'chin', 'sun', 'duck', 'fish']),
  43: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((ones) => math(`10 + ${ones} = ?`, String(10 + ones), 'add', 10, ones, `10 plus ${ones}`)),
  44: [
    math('8 + 2 = ?', '10', 'add', 8, 2, '8 plus 2 makes 10'),
    math('7 + 3 = ?', '10', 'add', 7, 3, '7 plus 3 makes 10'),
    math('9 + 4 = ?', '13', 'add', 9, 4, '9 plus 4'),
    math('8 + 6 = ?', '14', 'add', 8, 6, '8 plus 6'),
    math('15 - 3 = ?', '12', 'take', 15, 3, '15 take away 3'),
    math('14 - 5 = ?', '9', 'take', 14, 5, '14 take away 5'),
  ],
  45: [
    word('dog', 'a big red dog'),
    word('swim', 'the fish can swim'),
    word('ship', 'the ship can sail'),
    word('duck', 'a duck can swim'),
    word('bell', 'the bell can ring'),
    word('fish', 'the fish is wet'),
  ],
  46: words(['black', 'clap', 'flag', 'glad', 'plum', 'slip']),
  47: words(['brick', 'crab', 'drum', 'frog', 'grin', 'trip']),
  48: words(['scan', 'skip', 'smell', 'snap', 'spin', 'stop']),
  49: words(['hand', 'tent', 'lamp', 'nest', 'lift', 'gift']),
  50: words(['cake', 'lake', 'bike', 'kite', 'make', 'ride']),
  51: words(['home', 'bone', 'cube', 'tube', 'rope', 'mule']),
  52: words(['cape', 'kite', 'hope', 'cap', 'kit', 'hop']),
  53: [
    math('8 + 5 = ?', '13', 'add', 8, 5, '8 plus 5'),
    math('9 + 6 = ?', '15', 'add', 9, 6, '9 plus 6'),
    math('7 + 8 = ?', '15', 'add', 7, 8, '7 plus 8'),
    math('9 + 9 = ?', '18', 'add', 9, 9, '9 plus 9'),
    math('6 + 8 = ?', '14', 'add', 6, 8, '6 plus 8'),
    math('10 + 7 = ?', '17', 'add', 10, 7, '10 plus 7'),
  ],
  54: [
    math('14 - 6 = ?', '8', 'take', 14, 6, '14 take away 6'),
    math('16 - 7 = ?', '9', 'take', 16, 7, '16 take away 7'),
    math('18 - 9 = ?', '9', 'take', 18, 9, '18 take away 9'),
    math('15 - 8 = ?', '7', 'take', 15, 8, '15 take away 8'),
    math('20 - 6 = ?', '14', 'take', 20, 6, '20 take away 6'),
    math('13 - 5 = ?', '8', 'take', 13, 5, '13 take away 5'),
  ],
  55: [
    math('? + 4 = 11', '7', 'missing', 4, 11, 'What plus 4 equals 11?'),
    math('? + 3 = 12', '9', 'missing', 3, 12, 'What plus 3 equals 12?'),
    math('? + 5 = 13', '8', 'missing', 5, 13, 'What plus 5 equals 13?'),
    math('6 + ? = 14', '8', 'missing', 6, 14, '6 plus what equals 14?'),
    math('? + 7 = 15', '8', 'missing', 7, 15, 'What plus 7 equals 15?'),
    math('9 + ? = 16', '7', 'missing', 9, 16, '9 plus what equals 16?'),
  ],
  56: words(['cats', 'boxes', 'jumped', 'playing', 'dogs', 'fishes']),
  57: words(['car', 'star', 'corn', 'fork', 'fern', 'bird']),
  58: words(['rain', 'play', 'tree', 'leaf', 'day', 'seed']),
  59: words(['boat', 'snow', 'coat', 'grow', 'road', 'slow']),
  60: words(['rain', 'boat', 'tree', 'play', 'leaf', 'snow']),
  61: [
    math('2, 4, 6, ?', '8', 'skip', 2, 6, '2, 4, 6, what comes next?'),
    math('5, 10, 15, ?', '20', 'skip', 5, 15, '5, 10, 15, what comes next?'),
    math('10, 20, 30, ?', '40', 'skip', 10, 30, '10, 20, 30, what comes next?'),
    math('3 rows of 2 = ?', '6', 'array', 3, 2, '3 rows of 2'),
    math('2 rows of 5 = ?', '10', 'array', 2, 5, '2 rows of 5'),
    math('4 rows of 2 = ?', '8', 'array', 4, 2, '4 rows of 2'),
  ],
  62: [
    math('Sam has 3 shells. He finds 2 more. How many now?', '5', 'add', 3, 2, 'Sam has 3 shells. He finds 2 more. How many now?'),
    math('Mia has 8 apples. She gives 3 away. How many are left?', '5', 'take', 8, 3, 'Mia has 8 apples. She gives 3 away. How many are left?'),
    math('4 birds sit. 2 more come. How many birds?', '6', 'add', 4, 2, '4 birds sit. 2 more come. How many birds?'),
    math('9 cups. 4 are taken. How many are left?', '5', 'take', 9, 4, '9 cups. 4 are taken. How many are left?'),
    math('6 seeds. 3 more seeds. How many seeds?', '9', 'add', 6, 3, '6 seeds. 3 more seeds. How many seeds?'),
    math('10 stars. 2 fade. How many stars are left?', '8', 'take', 10, 2, '10 stars. 2 fade. How many stars are left?'),
  ],
  63: [
    word('boat', 'The red boat can sail.'),
    word('cake', 'Mom made the cake.'),
    word('rain', 'The rain can fall.'),
    word('star', 'The star is bright.'),
    word('bike', 'Sam rode the bike.'),
    word('leaf', 'A green leaf fell.'),
  ],
  64: [
    word('boat', 'The red boat can sail. Sam rode the boat home.'),
    word('cake', 'The cake is on the plate. Mom made the cake.'),
    word('rain', 'The rain can fall. The dog ran in the rain.'),
    word('star', 'A star is in the sky. The star is bright.'),
    word('bike', 'Sam has a bike. He rode the bike home.'),
    word('leaf', 'A green leaf fell. The leaf is on the path.'),
  ],
  65: [
    word('rain', 'The rain fell on the boat. Sam ran to the shed.'),
    word('cake', 'The cake is sweet. We share the cake.'),
    word('star', 'The star is bright. We see the star at night.'),
    word('ship', 'The ship can sail. The fish swim by the ship.'),
    word('home', 'We walk home. The dog is at home.'),
    word('play', 'The kids play. They play in the sun.'),
  ],
}

const TITLES: Record<number, string> = {
  1: 'Alphabet path',
  2: 'Meet A, B, C, D',
  3: 'Meet E, F, G, H',
  4: 'Counting 1 to 3',
  5: 'Meet I, J, K, L',
  6: 'Meet M, N, O, P',
  7: 'Counting 1 to 5',
  8: 'Meet Q, R, S, T, U',
  9: 'Meet V, W, X, Y, Z',
  10: 'Numbers 1 to 5 review',
  11: 'Listen for letters A–M',
  12: 'Listen for letters N–Z',
  13: 'Lowercase a–m',
  14: 'Lowercase n–z',
  15: 'Alphabet A–Z review',
  16: 'Counting 6 to 10',
  17: 'Sounds s, a, t, p',
  18: 'Sounds i, n, m, d',
  19: 'Numbers 1 to 10',
  20: 'Sounds g, o, c, k, e, u',
  21: 'More letter sounds',
  22: 'Beginning sounds A–M',
  23: 'Beginning sounds N–Z',
  24: 'Counting 1 to 10 review',
  25: 'Letters and 1–10 mastery',
  26: 'First blends and short a',
  27: 'Short i families',
  28: 'Short o families',
  29: 'Short e families',
  30: 'Short u families',
  31: 'Mixed CVC review',
  32: 'Number bonds',
  33: 'Addition within 10',
  34: 'Subtraction within 10',
  35: 'Mixed math to 10',
  36: 'Digraph sh',
  37: 'Digraph ch',
  38: 'Digraph th',
  39: 'Digraph wh',
  40: 'Ending ck',
  41: 'Double endings',
  42: 'Digraph review',
  43: 'Teen numbers',
  44: 'Math within 15',
  45: 'First phrases',
  46: 'L blends',
  47: 'R blends',
  48: 'S blends',
  49: 'Final blends',
  50: 'Silent e a and i',
  51: 'Silent e o and u',
  52: 'Short and silent e',
  53: 'Addition to 20',
  54: 'Subtraction to 20',
  55: 'Missing numbers',
  56: 'Word endings',
  57: 'R-controlled vowels',
  58: 'Vowel teams ai and ee',
  59: 'Vowel teams oa and ow',
  60: 'Vowel team review',
  61: 'Skip counting',
  62: 'Story math',
  63: 'One-sentence quests',
  64: 'Two-sentence stories',
  65: 'First-grade fluency',
}

export function stageFor(level: number): StageId {
  if (level <= 15) return 1
  if (level <= 25) return 2
  if (level <= 35) return 3
  if (level <= 45) return 4
  if (level <= 55) return 5
  return 6
}

export function lessonFor(level: number): LevelLesson {
  const id = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)))
  return {
    id,
    stage: stageFor(id),
    title: TITLES[id] ?? `Level ${id}`,
    rounds: LESSONS[id] ?? [],
  }
}

export function allLessons(): LevelLesson[] {
  return Array.from({ length: MAX_LEVEL }, (_, index) => lessonFor(index + 1))
}

export function isCurriculumLevel(level: number): boolean {
  return level >= 2 && level <= MAX_LEVEL
}

/** Gazebo counting: lighthouse math lessons, plus the island count, add, take, and teen levels. */
export function gazeboCountNeed(level: number): number | null {
  const lesson = lighthouseCountNeed(level)
  if (lesson) return lesson
  if (level === 9) return 4
  if (level === 12) return 3
  if (level === 15) return 11
  return null
}

/** Counting and math levels use lanterns in the lighthouse, with no spoken letter. */
export function lighthouseCountNeed(level: number): number | null {
  const rounds = lessonFor(level).rounds
  if (!rounds.length) return null
  const math = rounds.every((round) => round.kind === 'pop' || round.kind === 'howmany' || round.kind === 'add' || round.kind === 'take' || round.kind === 'missing' || round.kind === 'skip' || round.kind === 'array')
  if (!math) return null
  const raw = Number(rounds.find((round) => round.kind === 'pop' || round.kind === 'howmany')?.answer ?? rounds[0]?.a ?? 3)
  if (!Number.isFinite(raw) || raw <= 0) return 3
  return Math.max(1, Math.min(10, Math.round(raw)))
}
