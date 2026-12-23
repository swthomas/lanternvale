/** Target Pop. Pure state for the archery pavilion. */
import { tierFor } from './tiers.ts'

export const TARGET_ROUNDS = 5

export type TargetMode = 'name' | 'sound' | 'math'

export type TargetLesson = {
  level: number
  focus: string | null
  pool: string[]
}

export type TargetMark = {
  id: number
  label: string
  lane: number
}

export type TargetShot = {
  id: number
  t: number
  hit: boolean
}

export type TargetEvent =
  | { kind: 'wrong'; label: string; need: string }
  | { kind: 'hit'; label: string }
  | { kind: 'reward' }

export type TargetGame = {
  lesson: TargetLesson
  mode: TargetMode
  target: string
  prompt: string
  countA: number
  countB: number
  marks: TargetMark[]
  shot: TargetShot | null
  bounce: number
  bounceId: number | null
  burst: number
  caught: number
  wait: number
  done: boolean
  round: number
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const copy = items.slice()
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const swap = copy[i]
    copy[i] = copy[j]
    copy[j] = swap
  }
  return copy
}

export function scaledMath(level: number, round: number): { target: string; prompt: string; countA: number; countB: number } {
  const tier = tierFor(level)
  if (tier >= 4) {
    const skips = [
      { prompt: '2, 4, 6, ?', target: '8' },
      { prompt: '? + 4 = 11', target: '7' },
      { prompt: '5, 10, 15, ?', target: '20' },
      { prompt: '? + 3 = 12', target: '9' },
      { prompt: '10, 20, 30, ?', target: '40' },
    ]
    const item = skips[round % skips.length]!
    return { target: item.target, prompt: item.prompt, countA: Number(item.target), countB: 0 }
  }
  if (tier === 3) {
    const pairs = [
      [12, 5, '+'],
      [15, 4, '-'],
      [11, 6, '+'],
      [18, 7, '-'],
      [9, 8, '+'],
    ] as const
    const [a, b, sign] = pairs[round % pairs.length]!
    const target = sign === '+' ? a + b : a - b
    return { target: String(target), prompt: `${a} ${sign} ${b}`, countA: a, countB: b }
  }
  return mathRound(level >= 9 ? level : 10, round)
}

export function mathRound(level: number, round: number): { target: string; prompt: string; countA: number; countB: number } {
  if (level === 15) {
    const ones = (round % 10) + 1
    return { target: String(10 + ones), prompt: `10 + ${ones}`, countA: 10, countB: ones }
  }
  if (level === 12) {
    const takes = [
      [6, 2],
      [8, 3],
      [9, 4],
      [7, 2],
      [10, 3],
    ]
    const [a, b] = takes[round % takes.length]
    return { target: String(a - b), prompt: `${a} - ${b}`, countA: a, countB: b }
  }
  if (level >= 10) {
    const pairs = [
      [2, 1],
      [3, 2],
      [4, 1],
      [3, 3],
      [5, 2],
      [4, 4],
      [6, 3],
      [2, 5],
    ]
    const [a, b] = pairs[round % pairs.length]
    return { target: String(a + b), prompt: `${a} + ${b}`, countA: a, countB: b }
  }
  const count = (round % 10) + 1
  return { target: String(count), prompt: 'Count', countA: count, countB: 0 }
}

function readingTarget(lesson: TargetLesson, rng: () => number): string {
  if (lesson.focus && lesson.focus.length === 1) return lesson.focus.toUpperCase()
  const pool = lesson.pool.filter((item) => item.length === 1)
  if (pool.length) return pool[Math.floor(rng() * pool.length)].toUpperCase()
  return 'S'
}

function marksFor(target: string, pool: string[], rng: () => number): TargetMark[] {
  const choices = new Set<string>([target])
  const extras = shuffle(
    pool.filter((item) => item !== target),
    rng,
  )
  for (const item of extras) {
    if (choices.size >= 5) break
    choices.add(item)
  }
  let n = 1
  while (choices.size < 4) {
    const label = pool.every((item) => /^\d+$/.test(item)) ? String(((Number(target) + n - 1) % 10) + 1) : String.fromCharCode(65 + ((target.charCodeAt(0) - 65 + n) % 26))
    choices.add(label)
    n += 1
  }
  return shuffle([...choices], rng).map((label, index) => ({ id: index + 1, label, lane: index }))
}

function deal(game: TargetGame, rng: () => number): TargetGame {
  const tier = tierFor(game.lesson.level)
  if (tier >= 2 || game.lesson.level === 9 || game.lesson.level === 10 || game.lesson.level === 12 || game.lesson.level === 15) {
    const round = scaledMath(game.lesson.level, game.round)
    const pool = tier >= 3 ? ['8', '9', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20'] : ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']
    return {
      ...game,
      mode: 'math',
      target: round.target,
      prompt: round.prompt,
      countA: round.countA,
      countB: round.countB,
      marks: marksFor(round.target, pool, rng),
      shot: null,
      bounce: 0,
      bounceId: null,
    }
  }
  const target = readingTarget(game.lesson, rng)
  const pool = game.lesson.pool.filter((item) => item.length === 1).map((item) => item.toUpperCase())
  const letters = pool.length >= 3 ? pool : ['S', 'A', 'T', 'P', 'I', 'N', 'M', 'D']
  return {
    ...game,
    mode: game.lesson.level <= 2 ? 'name' : 'sound',
    target,
    prompt: target,
    countA: 0,
    countB: 0,
    marks: marksFor(target, letters, rng),
    shot: null,
    bounce: 0,
    bounceId: null,
  }
}

export function startTargets(lesson: TargetLesson, rng: () => number = Math.random): TargetGame {
  const blank: TargetGame = {
    lesson,
    mode: 'sound',
    target: 'S',
    prompt: 'S',
    countA: 0,
    countB: 0,
    marks: [],
    shot: null,
    bounce: 0,
    bounceId: null,
    burst: 0,
    caught: 0,
    wait: 0,
    done: false,
    round: 0,
  }
  return deal(blank, rng)
}

export function tapTarget(game: TargetGame, id: number): TargetGame {
  if (game.done || game.shot || game.wait > 0) return game
  const mark = game.marks.find((item) => item.id === id)
  if (!mark) return game
  return { ...game, shot: { id, t: 0, hit: mark.label === game.target } }
}

export function tickTargets(game: TargetGame, dt: number, rng: () => number = Math.random): { game: TargetGame; event: TargetEvent | null } {
  let next = { ...game, bounce: Math.max(0, game.bounce - dt), burst: Math.max(0, game.burst - dt) }
  if (next.shot) {
    const shot = { ...next.shot, t: next.shot.t + dt }
    if (shot.t < 0.38) return { game: { ...next, shot }, event: null }
    const mark = next.marks.find((item) => item.id === shot.id)
    if (!shot.hit) {
      return {
        game: { ...next, shot: null, bounce: 0.45, bounceId: shot.id },
        event: { kind: 'wrong', label: mark?.label ?? '', need: next.target },
      }
    }
    const caught = next.caught + 1
    if (caught >= TARGET_ROUNDS) {
      return { game: { ...next, shot: null, caught, burst: 0.8, done: true, wait: 0 }, event: { kind: 'reward' } }
    }
    return {
      game: { ...next, shot: null, caught, burst: 0.7, wait: 0.85, round: next.round + 1 },
      event: { kind: 'hit', label: next.target },
    }
  }
  if (next.wait <= 0) return { game: next, event: null }
  next = { ...next, wait: next.wait - dt }
  if (next.wait > 0) return { game: next, event: null }
  return { game: deal(next, rng), event: null }
}

export type TargetBox = { id: number; label: string; x: number; y: number; r: number }

export function targetBoxes(game: TargetGame, width: number, height: number, time: number): TargetBox[] {
  const count = Math.max(1, game.marks.length)
  return game.marks.map((mark, index) => {
    const x = width * (0.16 + (index + 0.5) * (0.68 / count))
    const bob = Math.sin(time * 1.6 + index) * height * 0.018
    const slide = Math.sin(time * 0.7 + index * 1.3) * width * 0.004
    const y = height * 0.46 + bob
    const span = (width * 0.68) / count
    return { id: mark.id, label: mark.label, x: x + slide, y, r: Math.min(Math.min(width, height) * 0.075, span * 0.4) }
  })
}

export function hitTarget(game: TargetGame, sx: number, sy: number, width: number, height: number, time: number): number | null {
  for (const box of targetBoxes(game, width, height, time)) {
    if (Math.hypot(sx - box.x, sy - box.y) <= box.r * 1.15) return box.id
  }
  return null
}
