/** Fifty K–1 mastery levels in five stages of ten. */
import type { QuestRound } from './laterLevels.ts'

export const MAX_LEVEL = 50

export type StageId = 1 | 2 | 3 | 4 | 5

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

export const STAGES: { id: StageId; min: number; max: number; title: string; blurb: string }[] = [
  { id: 1, min: 1, max: 10, title: 'Stage 1 · Letter Sounds & Counting (L1–L10)', blurb: 'Letter sounds, counting, and first blends' },
  { id: 2, min: 11, max: 20, title: 'Stage 2 · CVC Fluency & Math to 10 (L11–L20)', blurb: 'Short-vowel families and math within 10' },
  { id: 3, min: 21, max: 30, title: 'Stage 3 · Digraphs & Teen Numbers (L21–L30)', blurb: 'Digraphs, endings, teens, and first phrases' },
  { id: 4, min: 31, max: 40, title: 'Stage 4 · Blends, Silent-E & Math to 20 (L31–L40)', blurb: 'Blends, silent e, and math within 20' },
  { id: 5, min: 41, max: 50, title: 'Stage 5 · Vowel Teams & Stories (L41–L50)', blurb: 'Endings, vowel teams, skip counting, and stories' },
]

const EARLY: Record<number, string> = {
  1: 'Alphabet path',
  2: 'Listen for letters',
  3: 'Sounds s a t p i n m d',
  4: 'Blend sat pin',
  5: 'More letter sounds',
  6: 'Short o e u words',
  7: 'Beginning sounds',
  8: 'Review misses',
}

const LESSONS: Record<number, QuestRound[]> = {
  9: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => math(`Count ${n}`, String(n), 'add', n, 0, `How many? ${n}`)),
  10: words(['at', 'in', 'sat', 'pin', 'sat', 'pin']),
  11: words(['cat', 'hat', 'man', 'pan', 'map', 'cap']),
  12: words(['sit', 'pin', 'lip', 'sip', 'tin', 'pit']),
  13: words(['pot', 'hop', 'dog', 'top', 'mop', 'log']),
  14: words(['red', 'hen', 'bed', 'ten', 'pen', 'net']),
  15: words(['sun', 'cup', 'hug', 'bug', 'mud', 'run']),
  16: words(['map', 'sit', 'hot', 'red', 'sun', 'pin']),
  17: [
    math('3 + ? = 5', '2', 'missing', 3, 5, '3 plus what makes 5?'),
    math('4 + ? = 5', '1', 'missing', 4, 5, '4 plus what makes 5?'),
    math('6 + ? = 10', '4', 'missing', 6, 10, '6 plus what makes 10?'),
    math('7 + ? = 10', '3', 'missing', 7, 10, '7 plus what makes 10?'),
    math('2 + ? = 10', '8', 'missing', 2, 10, '2 plus what makes 10?'),
    math('5 + ? = 10', '5', 'missing', 5, 10, '5 plus what makes 10?'),
  ],
  18: [
    math('2 + 3 = ?', '5', 'add', 2, 3, '2 plus 3'),
    math('4 + 1 = ?', '5', 'add', 4, 1, '4 plus 1'),
    math('6 + 2 = ?', '8', 'add', 6, 2, '6 plus 2'),
    math('5 + 4 = ?', '9', 'add', 5, 4, '5 plus 4'),
    math('3 + 6 = ?', '9', 'add', 3, 6, '3 plus 6'),
    math('7 + 3 = ?', '10', 'add', 7, 3, '7 plus 3'),
  ],
  19: [
    math('5 - 2 = ?', '3', 'take', 5, 2, '5 take away 2'),
    math('8 - 3 = ?', '5', 'take', 8, 3, '8 take away 3'),
    math('9 - 4 = ?', '5', 'take', 9, 4, '9 take away 4'),
    math('10 - 6 = ?', '4', 'take', 10, 6, '10 take away 6'),
    math('7 - 1 = ?', '6', 'take', 7, 1, '7 take away 1'),
    math('6 - 2 = ?', '4', 'take', 6, 2, '6 take away 2'),
  ],
  20: [
    math('4 + 5 = ?', '9', 'add', 4, 5, '4 plus 5'),
    math('9 - 3 = ?', '6', 'take', 9, 3, '9 take away 3'),
    math('6 + 3 = ?', '9', 'add', 6, 3, '6 plus 3'),
    math('10 - 4 = ?', '6', 'take', 10, 4, '10 take away 4'),
    math('8 + 2 = ?', '10', 'add', 8, 2, '8 plus 2'),
    math('7 - 5 = ?', '2', 'take', 7, 5, '7 take away 5'),
  ],
  21: words(['ship', 'shop', 'fish', 'shed', 'shut', 'dish']),
  22: words(['chin', 'chip', 'chat', 'chop', 'rich', 'much']),
  23: words(['thin', 'bath', 'math', 'path', 'with', 'this']),
  24: words(['whip', 'when', 'whiz', 'which', 'wham', 'whit']),
  25: words(['duck', 'sock', 'back', 'neck', 'pack', 'kick']),
  26: words(['hill', 'bell', 'moss', 'buzz', 'puff', 'doll']),
  27: words(['ship', 'map', 'chin', 'sun', 'duck', 'fish']),
  28: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((ones) => math(`10 + ${ones} = ?`, String(10 + ones), 'add', 10, ones, `10 plus ${ones}`)),
  29: [
    math('8 + 2 = ?', '10', 'add', 8, 2, '8 plus 2 makes 10'),
    math('7 + 3 = ?', '10', 'add', 7, 3, '7 plus 3 makes 10'),
    math('9 + 4 = ?', '13', 'add', 9, 4, '9 plus 4'),
    math('8 + 6 = ?', '14', 'add', 8, 6, '8 plus 6'),
    math('15 - 3 = ?', '12', 'take', 15, 3, '15 take away 3'),
    math('14 - 5 = ?', '9', 'take', 14, 5, '14 take away 5'),
  ],
  30: [
    word('dog', 'a big red dog'),
    word('swim', 'the fish can swim'),
    word('ship', 'the ship can sail'),
    word('duck', 'a duck can swim'),
    word('bell', 'the bell can ring'),
    word('fish', 'the fish is wet'),
  ],
  31: words(['black', 'clap', 'flag', 'glad', 'plum', 'slip']),
  32: words(['brick', 'crab', 'drum', 'frog', 'grin', 'trip']),
  33: words(['scan', 'skip', 'smell', 'snap', 'spin', 'stop']),
  34: words(['hand', 'tent', 'lamp', 'nest', 'lift', 'gift']),
  35: words(['cake', 'lake', 'bike', 'kite', 'make', 'ride']),
  36: words(['home', 'bone', 'cube', 'tube', 'rope', 'mule']),
  37: words(['cape', 'kite', 'hope', 'cap', 'kit', 'hop']),
  38: [
    math('8 + 5 = ?', '13', 'add', 8, 5, '8 plus 5'),
    math('9 + 6 = ?', '15', 'add', 9, 6, '9 plus 6'),
    math('7 + 8 = ?', '15', 'add', 7, 8, '7 plus 8'),
    math('9 + 9 = ?', '18', 'add', 9, 9, '9 plus 9'),
    math('6 + 8 = ?', '14', 'add', 6, 8, '6 plus 8'),
    math('10 + 7 = ?', '17', 'add', 10, 7, '10 plus 7'),
  ],
  39: [
    math('14 - 6 = ?', '8', 'take', 14, 6, '14 take away 6'),
    math('16 - 7 = ?', '9', 'take', 16, 7, '16 take away 7'),
    math('18 - 9 = ?', '9', 'take', 18, 9, '18 take away 9'),
    math('15 - 8 = ?', '7', 'take', 15, 8, '15 take away 8'),
    math('20 - 6 = ?', '14', 'take', 20, 6, '20 take away 6'),
    math('13 - 5 = ?', '8', 'take', 13, 5, '13 take away 5'),
  ],
  40: [
    math('? + 4 = 11', '7', 'missing', 4, 11, 'What plus 4 equals 11?'),
    math('? + 3 = 12', '9', 'missing', 3, 12, 'What plus 3 equals 12?'),
    math('? + 5 = 13', '8', 'missing', 5, 13, 'What plus 5 equals 13?'),
    math('6 + ? = 14', '8', 'missing', 6, 14, '6 plus what equals 14?'),
    math('? + 7 = 15', '8', 'missing', 7, 15, 'What plus 7 equals 15?'),
    math('9 + ? = 16', '7', 'missing', 9, 16, '9 plus what equals 16?'),
  ],
  41: words(['cats', 'boxes', 'jumped', 'playing', 'dogs', 'fishes']),
  42: words(['car', 'star', 'corn', 'fork', 'fern', 'bird']),
  43: words(['rain', 'play', 'tree', 'leaf', 'day', 'seed']),
  44: words(['boat', 'snow', 'coat', 'grow', 'road', 'slow']),
  45: words(['rain', 'boat', 'tree', 'play', 'leaf', 'snow']),
  46: [
    math('2, 4, 6, ?', '8', 'skip', 2, 6, '2, 4, 6, what comes next?'),
    math('5, 10, 15, ?', '20', 'skip', 5, 15, '5, 10, 15, what comes next?'),
    math('10, 20, 30, ?', '40', 'skip', 10, 30, '10, 20, 30, what comes next?'),
    math('3 rows of 2 = ?', '6', 'array', 3, 2, '3 rows of 2'),
    math('2 rows of 5 = ?', '10', 'array', 2, 5, '2 rows of 5'),
    math('4 rows of 2 = ?', '8', 'array', 4, 2, '4 rows of 2'),
  ],
  47: [
    math('Sam has 3 shells. He finds 2 more. How many now?', '5', 'add', 3, 2, 'Sam has 3 shells. He finds 2 more. How many now?'),
    math('Mia has 8 apples. She gives 3 away. How many are left?', '5', 'take', 8, 3, 'Mia has 8 apples. She gives 3 away. How many are left?'),
    math('4 birds sit. 2 more come. How many birds?', '6', 'add', 4, 2, '4 birds sit. 2 more come. How many birds?'),
    math('9 cups. 4 are taken. How many are left?', '5', 'take', 9, 4, '9 cups. 4 are taken. How many are left?'),
    math('6 seeds. 3 more seeds. How many seeds?', '9', 'add', 6, 3, '6 seeds. 3 more seeds. How many seeds?'),
    math('10 stars. 2 fade. How many stars are left?', '8', 'take', 10, 2, '10 stars. 2 fade. How many stars are left?'),
  ],
  48: [
    word('boat', 'The red boat can sail.'),
    word('cake', 'Mom made the cake.'),
    word('rain', 'The rain can fall.'),
    word('star', 'The star is bright.'),
    word('bike', 'Sam rode the bike.'),
    word('leaf', 'A green leaf fell.'),
  ],
  49: [
    word('boat', 'The red boat can sail. Sam rode the boat home.'),
    word('cake', 'The cake is on the plate. Mom made the cake.'),
    word('rain', 'The rain can fall. The dog ran in the rain.'),
    word('star', 'A star is in the sky. The star is bright.'),
    word('bike', 'Sam has a bike. He rode the bike home.'),
    word('leaf', 'A green leaf fell. The leaf is on the path.'),
  ],
  50: [
    word('rain', 'The rain fell on the boat. Sam ran to the shed.'),
    word('cake', 'The cake is sweet. We share the cake.'),
    word('star', 'The star is bright. We see the star at night.'),
    word('ship', 'The ship can sail. The fish swim by the ship.'),
    word('home', 'We walk home. The dog is at home.'),
    word('play', 'The kids play. They play in the sun.'),
  ],
}

const TITLES: Record<number, string> = {
  9: 'Counting 1 to 10',
  10: 'First blends',
  11: 'Short a families',
  12: 'Short i families',
  13: 'Short o families',
  14: 'Short e families',
  15: 'Short u families',
  16: 'Mixed CVC review',
  17: 'Number bonds',
  18: 'Addition within 10',
  19: 'Subtraction within 10',
  20: 'Mixed math to 10',
  21: 'Digraph sh',
  22: 'Digraph ch',
  23: 'Digraph th',
  24: 'Digraph wh',
  25: 'Ending ck',
  26: 'Double endings',
  27: 'Digraph review',
  28: 'Teen numbers',
  29: 'Math within 15',
  30: 'First phrases',
  31: 'L blends',
  32: 'R blends',
  33: 'S blends',
  34: 'Final blends',
  35: 'Silent e a and i',
  36: 'Silent e o and u',
  37: 'Short and silent e',
  38: 'Addition to 20',
  39: 'Subtraction to 20',
  40: 'Missing numbers',
  41: 'Word endings',
  42: 'R-controlled vowels',
  43: 'Vowel teams ai and ee',
  44: 'Vowel teams oa and ow',
  45: 'Vowel team review',
  46: 'Skip counting',
  47: 'Story math',
  48: 'One-sentence quests',
  49: 'Two-sentence stories',
  50: 'First-grade fluency',
}

export function stageFor(level: number): StageId {
  if (level <= 10) return 1
  if (level <= 20) return 2
  if (level <= 30) return 3
  if (level <= 40) return 4
  return 5
}

export function lessonFor(level: number): LevelLesson {
  const id = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)))
  return {
    id,
    stage: stageFor(id),
    title: EARLY[id] ?? TITLES[id] ?? `Level ${id}`,
    rounds: LESSONS[id] ?? [],
  }
}

export function allLessons(): LevelLesson[] {
  return Array.from({ length: MAX_LEVEL }, (_, index) => lessonFor(index + 1))
}

export function isCurriculumLevel(level: number): boolean {
  return level >= 9 && level <= MAX_LEVEL
}
