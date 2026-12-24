import { canStand } from './physics.ts'
import type { OverMap } from './map.ts'
import { pick, tierFor, TIER_WORDS, wordChoices } from './tiers.ts'

/** Letters that look alike. Kept apart until the child has several right answers. */
const CONFUSABLE = new Set(['B', 'D', 'P', 'Q'])
export const HUT_ROUNDS = 5
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

export type DoorKind = 'hut' | 'treehouse' | 'market' | 'cottage' | 'lighthouse' | 'targets' | 'barn' | 'bakery' | 'outpost' | 'gazebo'
export type BuildingDoor = { id: string; kind: DoorKind; x: number; y: number }

export type HutRound = { target: string; cards: string[] }

/** iPad mini 4 is 768 CSS px wide. Four columns must still be easy to tap. */
export function gridCardCssPx(cssWidth: number, columns: number): number {
  const gap = 10
  const margin = 16
  return (cssWidth - margin * 2 - gap * (columns - 1)) / columns
}

/** Card size in canvas pixels. The whole grid stays above `exitTop`. */
export function gridCardSize(
  canvasW: number,
  cssW: number,
  count: number,
  top: number,
  exitTop: number,
): { w: number; h: number; gap: number; columns: number; rows: number } {
  const columns = count > 9 ? 4 : 3
  const rows = Math.ceil(count / columns)
  const aspect = count > 3 ? 1.05 : 1.15
  const gapRatio = 0.08
  const scale = canvasW / Math.max(1, cssW)
  let w = Math.min(canvasW * 0.28, Math.max(44, gridCardCssPx(cssW, columns)) * scale)
  const avail = Math.max(44, exitTop - top - 12)
  const maxW = avail / (rows * aspect + Math.max(0, rows - 1) * gapRatio)
  w = Math.min(w, maxW)
  const gap = Math.max(8, w * gapRatio)
  return { w, h: w * aspect, gap, columns, rows }
}

export function gridSize(kind: DoorKind, streak: number): number {
  if (kind !== 'market') return 3
  return streak >= 3 ? 12 : 9
}

export type HutVisit = {
  door: BuildingDoor
  rounds: HutRound[]
  index: number
  /** Card the arrows are on. */
  cursor: number
  /** A wrong card, faded until the next round. */
  faded: number | null
  /** Right answers in a row. Confusable letters stay apart until this reaches 3. */
  streak: number
  message: '' | 'try' | 'yes' | 'reward'
  wait: number
  done: boolean
  /** When set, each round asks for one of these letters. */
  focus?: string[]
  level?: number
}

function standNear(map: OverMap, x: number, y: number): { x: number; y: number } | null {
  for (let dy = 0.55; dy <= 2.2; dy += 0.1) {
    for (const dx of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05]) {
      if (canStand(map, x + dx, y + dy)) return { x: x + dx, y: y + dy }
    }
  }
  return null
}

/** South door of each hut, plus the treehouse when its step is on land. */
export function buildingDoors(map: OverMap): BuildingDoor[] {
  const doors: BuildingDoor[] = []
  for (const house of map.houses) {
    const spot = standNear(map, house.x + 1.5, house.y + 2.9)
    if (!spot) continue
    doors.push({ id: `hut-${house.x}-${house.y}`, kind: 'hut', x: spot.x, y: spot.y })
  }
  const tree = map.props.find((prop) => prop.kind === 'treehouse')
  if (tree) {
    const spot = standNear(map, tree.x, tree.y + 0.15)
    if (spot) doors.push({ id: 'treehouse', kind: 'treehouse', x: spot.x, y: spot.y })
  }
  const stall = map.props.find((prop) => prop.kind === 'market')
  if (stall) {
    const spot = standNear(map, stall.x, stall.y + 0.2)
    if (spot) doors.push({ id: 'market', kind: 'market', x: spot.x, y: spot.y })
  }
  const cottage = map.props.find((prop) => prop.kind === 'cottage')
  if (cottage) {
    const spot = standNear(map, cottage.x, cottage.y + 0.35)
    if (spot) doors.push({ id: 'cottage', kind: 'cottage', x: spot.x, y: spot.y })
  }
  const light = map.props.find((prop) => prop.kind === 'lighthouse')
  if (light) {
    const spot = standNear(map, light.x, light.y + 0.35)
    if (spot) doors.push({ id: 'lighthouse', kind: 'lighthouse', x: spot.x, y: spot.y })
  }
  const range = map.props.find((prop) => prop.kind === 'targets')
  if (range) {
    const spot = standNear(map, range.x, range.y + 0.45)
    if (spot) doors.push({ id: 'targets', kind: 'targets', x: spot.x, y: spot.y })
  }
  const barn = map.props.find((prop) => prop.kind === 'barn')
  if (barn) {
    const spot = standNear(map, barn.x, barn.y + 0.4)
    if (spot) doors.push({ id: 'barn', kind: 'barn', x: spot.x, y: spot.y })
  }
  const bakery = map.props.find((prop) => prop.kind === 'bakery')
  if (bakery) {
    const spot = standNear(map, bakery.x, bakery.y + 0.4)
    if (spot) doors.push({ id: 'bakery', kind: 'bakery', x: spot.x, y: spot.y })
  }
  const outpost = map.props.find((prop) => prop.kind === 'outpost')
  if (outpost) {
    const spot = standNear(map, outpost.x, outpost.y + 0.4)
    if (spot) doors.push({ id: 'outpost', kind: 'outpost', x: spot.x, y: spot.y })
  }
  const gazebo = map.props.find((prop) => prop.kind === 'gazebo')
  if (gazebo) {
    const spot = standNear(map, gazebo.x, gazebo.y + 0.25)
    if (spot) doors.push({ id: 'gazebo', kind: 'gazebo', x: spot.x, y: spot.y })
  }
  return doors
}

/** Wide porch in front of the building. A child can walk up anywhere along the front. */
export const DOOR_HALF_W = 1.55
export const DOOR_FRONT = 1.25
export const DOOR_BACK = 0.22

export function doorUnderfoot(doors: BuildingDoor[], x: number, y: number): BuildingDoor | null {
  let best: BuildingDoor | null = null
  let bestD = Infinity
  for (const door of doors) {
    const dx = Math.abs(door.x - x)
    const dy = y - door.y
    if (dx > DOOR_HALF_W || dy < -DOOR_BACK || dy > DOOR_FRONT) continue
    const d = Math.hypot(dx, dy)
    if (d < bestD) {
      best = door
      bestD = d
    }
  }
  return best
}

/** Pinecrest porches use the same wide front pad as Lanternvale doors. */
export function porchUnderfoot(px: number, py: number, x: number, y: number, halfW = 1.55, front = 1.35): boolean {
  return Math.abs(x - px) <= halfW && y >= py - 0.25 && y <= py + front
}

function distinct(target: string, rng: () => number, streak: number, count: number): string[] {
  const extra = count - 1
  const picked: string[] = []
  const guard = LETTERS.split('').filter((letter) => letter !== target)
  let spins = 0
  while (picked.length < extra && spins < 400) {
    spins++
    if (!guard.length) break
    const index = Math.floor(rng() * guard.length)
    const letter = guard.splice(index, 1)[0]
    const confusable = CONFUSABLE.has(letter) && (CONFUSABLE.has(target) || picked.some((other) => CONFUSABLE.has(other)))
    if (streak < 3 && confusable) continue
    picked.push(letter)
  }
  const cards = [target, ...picked]
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const swap = cards[i]
    cards[i] = cards[j]
    cards[j] = swap
  }
  return cards
}

export function makeHutRound(rng: () => number, streak: number, count = 3): HutRound {
  const target = LETTERS[Math.floor(rng() * LETTERS.length)]
  return { target, cards: distinct(target, rng, streak, count) }
}

function scaledRound(level: number, count: number, rng: () => number): HutRound {
  const pool = TIER_WORDS[tierFor(level)]
  const target = pick(pool, rng)
  return { target, cards: wordChoices(pool, target, Math.min(count, pool.length), rng) }
}

export function startVisit(door: BuildingDoor, rng: () => number = Math.random, level = 1): HutVisit {
  const rounds: HutRound[] = []
  const count = gridSize(door.kind, 0)
  const scaled = tierFor(level) >= 2
  for (let i = 0; i < HUT_ROUNDS; i++) rounds.push(scaled ? scaledRound(level, count, rng) : makeHutRound(rng, 0, count))
  return { door, rounds, index: 0, cursor: 0, faded: null, streak: 0, message: '', wait: 0, done: false, level }
}

/** Five hut rounds that stay on the letters a grown-up asked to practice. */
export function startPracticeVisit(door: BuildingDoor, letters: string[], rng: () => number = Math.random): HutVisit {
  const focus = letters.map((letter) => letter.toUpperCase()).filter((letter) => /^[A-Z]$/.test(letter))
  const pool = focus.length ? focus : ['S', 'A', 'T', 'P', 'I']
  const count = gridSize(door.kind, 0)
  const rounds = Array.from({ length: HUT_ROUNDS }, (_, index) => {
    const target = pool[index % pool.length] ?? 'S'
    return { target, cards: distinct(target, rng, 0, count) }
  })
  return { door, rounds, index: 0, cursor: 0, faded: null, streak: 0, message: '', wait: 0, done: false, focus: pool }
}

export function currentRound(visit: HutVisit): HutRound | null {
  if (visit.done) return null
  return visit.rounds[visit.index] ?? null
}

/** A tap or Enter on a card. Wrong answers do not advance and do not punish. */
export function chooseCard(visit: HutVisit, card: number, rng: () => number = Math.random): HutVisit {
  if (visit.done || visit.wait > 0) return visit
  const round = currentRound(visit)
  if (!round || card < 0 || card >= round.cards.length || card === visit.faded) return visit
  if (round.cards[card] === round.target) {
    const index = visit.index + 1
    const done = index >= HUT_ROUNDS
    const streak = visit.streak + 1
    const rounds = visit.rounds.slice()
    if (!done) {
      const count = gridSize(visit.door.kind, streak)
      if (visit.focus?.length) {
        const target = visit.focus[index % visit.focus.length] ?? 'S'
        rounds[index] = { target, cards: distinct(target, rng, streak, count) }
      } else if (tierFor(visit.level ?? 1) >= 2) rounds[index] = scaledRound(visit.level ?? 1, count, rng)
      else rounds[index] = makeHutRound(rng, streak, count)
    }
    return {
      ...visit,
      rounds,
      index: done ? visit.index : index,
      cursor: 0,
      faded: null,
      streak,
      message: done ? 'reward' : 'yes',
      wait: done ? 0 : 0.55,
      done,
    }
  }
  return { ...visit, faded: card, message: 'try', wait: 0.35, streak: 0 }
}

export function tickVisit(visit: HutVisit, dt: number): HutVisit {
  if (visit.wait <= 0) return visit
  const wait = Math.max(0, visit.wait - dt)
  const message = wait === 0 && (visit.message === 'yes' || visit.message === 'try') ? '' : visit.message
  return { ...visit, wait, message }
}
