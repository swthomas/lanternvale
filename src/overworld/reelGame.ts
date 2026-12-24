/** Reel in the Letter. Pure state: no canvas, no audio. */
import { pick, shuffle, tierFor, TIER_FISH } from './tiers.ts'

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const CONFUSABLE = new Set(['B', 'D', 'P', 'Q'])

export const REEL_ROUNDS = 5
export const REEL_DROP = 0.4
export const REEL_PULL = 0.7
export const REEL_THRASH = 0.5
export const REEL_FLEE = 0.42
export const REEL_SPLASH = REEL_THRASH + REEL_FLEE

export type ReelMode = 'name' | 'sound'

export type ReelLesson = {
  level: number
  /** The letter this level is working on right now, if there is one. */
  focus: string | null
  /** Letters that belong to this level. */
  pool: string[]
  /** Letters the child has recently missed. */
  missed: string[]
}

export type ReelFloat = {
  id: number
  letter: string
  glyph: string
  x: number
  y: number
  vx: number
  vy: number
  phase: number
}

export type ReelCast = {
  id: number
  t: number
  kind: 'drop' | 'reel' | 'splash'
  hit: boolean
}

export type ReelGame = {
  lesson: ReelLesson
  mode: ReelMode
  index: number
  caught: number
  streak: number
  target: string
  floats: ReelFloat[]
  cast: ReelCast | null
  message: '' | 'yes' | 'try' | 'reward'
  wait: number
  done: boolean
}

export type ReelEvent = {
  kind: 'right' | 'wrong' | 'ask' | 'reward'
  letter: string
  picked?: string
  mode: ReelMode
}

export type ReelBox = { id: number; x: number; y: number; r: number }
export type ReelButton = { x: number; y: number; w: number; h: number }

/** Letter-name levels speak the name. Later levels speak the phoneme. */
export function reelMode(level: number): ReelMode {
  return level <= 2 ? 'name' : 'sound'
}

export function reelPrompt(game: ReelGame): string {
  if (game.done || game.message === 'reward') return 'A coin for you!'
  if (game.message === 'try') return 'Try again'
  if (game.message === 'yes') return 'Yes!'
  if (game.target.length > 1) return 'Listen for the word'
  if (game.mode === 'sound') return 'Listen for the sound'
  return 'Listen and find the letter!'
}

function unique(letters: string[]): string[] {
  const out: string[] = []
  for (const letter of letters) {
    const up = letter.toUpperCase()
    if (up.length !== 1 || !LETTERS.includes(up) || out.includes(up)) continue
    out.push(up)
  }
  return out
}

function padPool(pool: string[], focus: string | null): string[] {
  const out = unique(pool)
  const start = focus ? Math.max(0, LETTERS.indexOf(focus.toUpperCase())) : 0
  for (let i = 0; i < LETTERS.length && out.length < 5; i++) {
    const letter = LETTERS[(start + i) % LETTERS.length]
    if (letter && !out.includes(letter)) out.push(letter)
  }
  return out
}

export function pickReelTarget(lesson: ReelLesson, rng: () => number): string {
  const pool = padPool(lesson.pool, lesson.focus)
  const missed = unique(lesson.missed).filter((letter) => pool.includes(letter))
  const focus = lesson.focus?.toUpperCase() ?? ''
  if (missed.length && rng() < 0.65) {
    const index = Math.floor(rng() * missed.length)
    return missed[index] ?? pool[0] ?? 'A'
  }
  if (focus && pool.includes(focus)) return focus
  const index = Math.floor(rng() * pool.length)
  return pool[index] ?? 'A'
}

function glyphFor(letter: string, mode: ReelMode, _rng: () => number): string {
  if (mode === 'sound') return letter.toLowerCase()
  return letter.toUpperCase()
}

function distractors(target: string, pool: string[], streak: number, rng: () => number): string[] {
  const bag = padPool(pool, target).filter((letter) => letter !== target)
  for (const letter of LETTERS) {
    if (letter !== target && !bag.includes(letter)) bag.push(letter)
  }
  const picked: string[] = []
  let spins = 0
  while (picked.length < 4 && bag.length && spins < 80) {
    spins++
    const index = Math.floor(rng() * bag.length)
    const letter = bag.splice(index, 1)[0]
    if (!letter) break
    const confusable = CONFUSABLE.has(letter) && (CONFUSABLE.has(target) || picked.some((other) => CONFUSABLE.has(other)))
    if (streak < 3 && confusable) continue
    picked.push(letter)
  }
  return picked
}

function placeFloats(items: { letter: string; glyph: string }[], rng: () => number): ReelFloat[] {
  const count = items.length
  return items.map((item, index) => {
    const col = (index + 0.5) / count
    return {
      id: index + 1,
      letter: item.letter,
      glyph: item.glyph,
      x: Math.min(0.86, Math.max(0.14, 0.12 + col * 0.76 + (rng() - 0.5) * 0.04)),
      y: 0.24 + (index % 2) * 0.34 + rng() * 0.06,
      vx: (index % 2 === 0 ? 1 : -1) * (0.032 + rng() * 0.018),
      vy: (rng() - 0.5) * 0.018,
      phase: rng() * Math.PI * 2,
    }
  })
}

function dealWords(level: number, rng: () => number): { target: string; floats: ReelFloat[]; pool: string[] } {
  const pool = TIER_FISH[tierFor(level)]
  const target = pick(pool, rng)
  const extras = shuffle(pool.filter((item) => item !== target), rng).slice(0, 4)
  const items = shuffle([target, ...extras], rng).map((letter) => ({ letter, glyph: letter }))
  return { target, floats: placeFloats(items, rng), pool }
}

function deal(lesson: ReelLesson, mode: ReelMode, streak: number, rng: () => number): { target: string; floats: ReelFloat[]; pool: string[] } {
  if (tierFor(lesson.level) >= 2) return dealWords(lesson.level, rng)
  const pool = padPool(lesson.pool, lesson.focus)
  const target = pickReelTarget({ ...lesson, pool }, rng)
  const extras = distractors(target, pool, streak, rng)
  const items = [{ letter: target, glyph: glyphFor(target, mode, rng) }, ...extras.map((letter) => ({ letter, glyph: glyphFor(letter, mode, rng) }))]
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const swap = items[i]
    items[i] = items[j]!
    items[j] = swap!
  }
  return { target, floats: placeFloats(items, rng), pool }
}

export function startReel(lesson: ReelLesson, rng: () => number = Math.random): ReelGame {
  const mode = reelMode(lesson.level)
  const round = deal(lesson, mode, 0, rng)
  return {
    lesson: { ...lesson, pool: round.pool, missed: unique(lesson.missed) },
    mode,
    index: 0,
    caught: 0,
    streak: 0,
    target: round.target,
    floats: round.floats,
    cast: null,
    message: '',
    wait: 0,
    done: false,
  }
}

function drift(floats: ReelFloat[], dt: number, hold: number | null): ReelFloat[] {
  const next = floats.map((float) => {
    if (float.id === hold) return float
    let x = float.x + float.vx * dt
    let y = float.y + float.vy * dt
    let vx = float.vx
    let vy = float.vy
    if (x < 0.12) {
      x = 0.12
      vx = Math.abs(vx)
    }
    if (x > 0.88) {
      x = 0.88
      vx = -Math.abs(vx)
    }
    if (y < 0.18) {
      y = 0.18
      vy = Math.abs(vy)
    }
    if (y > 0.86) {
      y = 0.86
      vy = -Math.abs(vy)
    }
    return { ...float, x, y, vx, vy, phase: float.phase + dt }
  })
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < next.length; i++) {
      for (let j = i + 1; j < next.length; j++) {
        const a = next[i]
        const b = next[j]
        if (!a || !b || a.id === hold || b.id === hold) continue
        const dx = b.x - a.x
        const dy = b.y - a.y
        const dist = Math.hypot(dx, dy) || 0.001
        if (dist >= 0.2) continue
        const push = (0.2 - dist) / 2
        const ux = dx / dist
        const uy = dy / dist
        a.x = Math.min(0.88, Math.max(0.12, a.x - ux * push))
        a.y = Math.min(0.86, Math.max(0.18, a.y - uy * push))
        b.x = Math.min(0.88, Math.max(0.12, b.x + ux * push))
        b.y = Math.min(0.86, Math.max(0.18, b.y + uy * push))
      }
    }
  }
  return next
}

export function castReel(game: ReelGame, id: number): ReelGame {
  if (game.done || game.cast || game.wait > 0) return game
  const float = game.floats.find((item) => item.id === id)
  if (!float) return game
  return { ...game, cast: { id, t: 0, kind: 'drop', hit: float.letter === game.target }, message: '' }
}

export function tickReel(game: ReelGame, dt: number, rng: () => number = Math.random): { game: ReelGame; event: ReelEvent | null } {
  const hold = game.cast?.id ?? null
  const floats = game.done ? game.floats : drift(game.floats, dt, hold)
  let next: ReelGame = { ...game, floats }
  if (next.wait > 0) {
    const wait = Math.max(0, next.wait - dt)
    const message = wait === 0 && (next.message === 'yes' || next.message === 'try') ? '' : next.message
    return { game: { ...next, wait, message }, event: null }
  }
  const cast = next.cast
  if (!cast) return { game: next, event: null }
  const t = cast.t + dt
  if (cast.kind === 'drop') {
    if (t < REEL_DROP) return { game: { ...next, cast: { ...cast, t } }, event: null }
    const picked = next.floats.find((item) => item.id === cast.id)
    const event: ReelEvent = cast.hit
      ? { kind: 'right', letter: next.target, mode: next.mode }
      : { kind: 'wrong', letter: next.target, picked: picked?.letter ?? next.target, mode: next.mode }
    return {
      game: { ...next, message: cast.hit ? 'yes' : 'try', cast: { ...cast, t: 0, kind: cast.hit ? 'reel' : 'splash' } },
      event,
    }
  }
  if (cast.kind === 'splash') {
    if (t < REEL_SPLASH) return { game: { ...next, cast: { ...cast, t } }, event: null }
    return { game: { ...next, cast: null, message: '', wait: 0, streak: 0 }, event: null }
  }
  if (t < REEL_PULL) return { game: { ...next, cast: { ...cast, t } }, event: null }
  const caught = next.caught + 1
  if (caught >= REEL_ROUNDS) {
    return {
      game: { ...next, cast: null, caught, done: true, message: 'reward', floats: [], streak: next.streak + 1 },
      event: { kind: 'reward', letter: next.target, mode: next.mode },
    }
  }
  const round = deal(next.lesson, next.mode, next.streak + 1, rng)
  return {
    game: {
      ...next,
      lesson: { ...next.lesson, pool: round.pool },
      cast: null,
      caught,
      index: next.index + 1,
      streak: next.streak + 1,
      target: round.target,
      floats: round.floats,
      message: '',
      wait: 0,
    },
    event: { kind: 'ask', letter: round.target, mode: next.mode },
  }
}

export function waterRect(width: number, height: number): { x: number; y: number; w: number; h: number } {
  return { x: width * 0.03, y: height * 0.2, w: width * 0.94, h: height * 0.62 }
}

export function floatRadius(width: number, height: number): number {
  return Math.max(42, Math.min(width, height) * 0.072)
}

/** Screen centers for the floats. Drawing and tapping both use this. */
export function reelBoxes(game: ReelGame, width: number, height: number, time: number): ReelBox[] {
  const water = waterRect(width, height)
  const radius = floatRadius(width, height)
  return game.floats.map((float) => {
    const bob = Math.sin(time * 0.7 + float.phase) * radius * 0.06
    return {
      id: float.id,
      x: water.x + float.x * water.w,
      y: water.y + float.y * water.h + bob,
      r: radius,
    }
  })
}

export function hitReel(game: ReelGame, sx: number, sy: number, width: number, height: number, time: number): number | null {
  if (game.done || game.cast || game.wait > 0) return null
  let best: number | null = null
  let bestD = Infinity
  for (const box of reelBoxes(game, width, height, time)) {
    const rx = box.r * 1.15
    const ry = box.r * 0.9
    const nx = (sx - box.x) / rx
    const ny = (sy - box.y) / ry
    const dist = nx * nx + ny * ny
    if (dist <= 1 && dist < bestD) {
      best = box.id
      bestD = dist
    }
  }
  return best
}

/** CSS area kept clear for the Grown-ups button, including its shadow and a margin. */
export const GROWNUPS_CSS = { x: 16, y: 6, w: 196, h: 74 }

export function separates(a: ReelButton, b: ReelButton, gap = 0): boolean {
  return a.x + a.w + gap <= b.x || b.x + b.w + gap <= a.x || a.y + a.h + gap <= b.y || b.y + b.h + gap <= a.y
}

/** Prompt card in canvas pixels. It stays off the Grown-ups button on a phone, an iPad, or a desktop window. */
export function reelBanner(width: number, height: number, cssW: number, cssH: number): ReelButton {
  const sx = width / Math.max(1, cssW)
  const sy = height / Math.max(1, cssH)
  const reserved = {
    x: GROWNUPS_CSS.x * sx,
    y: GROWNUPS_CSS.y * sy,
    w: GROWNUPS_CSS.w * sx,
    h: GROWNUPS_CSS.h * sy,
  }
  const gap = Math.max(14, 16 * Math.min(sx, sy))
  let bannerW = Math.min(width * 0.68, 520 * sx)
  const bannerH = Math.max(62 * sy, Math.min(height * 0.082, 90 * sy))
  let bannerX = (width - bannerW) / 2
  let bannerY = Math.max(12 * sy, height * 0.018)
  const hits = () => !separates({ x: bannerX, y: bannerY, w: bannerW, h: bannerH }, reserved, gap)
  if (hits()) {
    const below = reserved.y + reserved.h + gap
    if (below + bannerH < height * 0.36) bannerY = below
    if (hits()) {
      bannerX = reserved.x + reserved.w + gap
      bannerW = Math.max(200 * sx, Math.min(bannerW, width - bannerX - 16 * sx))
    }
    if (hits()) bannerY = below
  }
  return { x: bannerX, y: bannerY, w: bannerW, h: bannerH }
}

export function reelButtons(width: number, height: number): { exit: ReelButton; hear: ReelButton } {
  const buttonH = Math.max(64, height * 0.075)
  const buttonW = Math.max(148, width * 0.22)
  const y = height - buttonH - 22
  return {
    exit: { x: 18, y, w: buttonW, h: buttonH },
    hear: { x: width - buttonW - 18, y, w: buttonW, h: buttonH },
  }
}
