// Tile map for the overworld. Pure data and helpers: no DOM, so node --test can run it.
import { buildIsland } from './island.ts'
export const TILE = 16
export const MAP_W = 56
export const MAP_H = 40

export type SpotId = 'letters' | 'numbers' | 'reward' | 'hunt'
export type Spot = { id: SpotId; x: number; y: number; icon: string }
export type House = { x: number; y: number; roof: 'red' | 'blue'; spot: SpotId | null }
export type Coin = { x: number; y: number }
export type LetterSpot = { letter: string; x: number; y: number; theme?: string; area?: 'desert' | 'forest' | 'meadow' }

export type PathNode = { id: string; x: number; y: number }
export type PathEdge = { a: string; b: string; bridge: boolean }
export type Bridge = { x1: number; y1: number; x2: number; y2: number; half: number }
export type Prop = { x: number; y: number; kind: 'lighthouse' | 'treehouse' | 'boat' | 'dock' | 'falls' | 'gazebo' | 'market' | 'cottage' | 'targets' | 'barn' | 'bakery' | 'outpost' | 'sail' | 'chest' | 'lodge' | 'campfire'; scale: number }

/** A to Z, in order, along a short walk. The whole path covers the village. */
export const ALPHABET_CELLS: LetterSpot[] = [
  { letter: 'A', x: 18, y: 22 },
  { letter: 'B', x: 14, y: 20 },
  { letter: 'C', x: 10, y: 18 },
  { letter: 'D', x: 8, y: 14 },
  { letter: 'E', x: 12, y: 11 },
  { letter: 'F', x: 16, y: 9 },
  { letter: 'G', x: 20, y: 7 },
  { letter: 'H', x: 24, y: 9 },
  { letter: 'I', x: 28, y: 12 },
  { letter: 'J', x: 32, y: 15 },
  { letter: 'K', x: 29, y: 18 },
  { letter: 'L', x: 25, y: 21 },
  { letter: 'M', x: 21, y: 24 },
  { letter: 'N', x: 16, y: 23 },
  { letter: 'O', x: 12, y: 21 },
  { letter: 'P', x: 9, y: 17 },
  { letter: 'Q', x: 6, y: 13 },
  { letter: 'R', x: 9, y: 9 },
  { letter: 'S', x: 13, y: 7 },
  { letter: 'T', x: 17, y: 10 },
  { letter: 'U', x: 21, y: 13 },
  { letter: 'V', x: 24, y: 15 },
  { letter: 'W', x: 28, y: 19 },
  { letter: 'X', x: 32, y: 22 },
  { letter: 'Y', x: 27, y: 24 },
  { letter: 'Z', x: 22, y: 20 },
]

/** A curving road. `half` is the walkable half-width in tiles. */
export type Road = {
  points: { x: number; y: number }[]
  half: number
  kind: 'path' | 'stone'
  salt: number
  bridge?: boolean
}

/** A rounded pond or stone clearing. The shore wobbles with `salt`. */
export type Pond = {
  cx: number
  cy: number
  rx: number
  ry: number
  salt: number
  /** Drawn water edge. Collision reads this same array. */
  outline?: { x: number; y: number }[]
}

export type Glint = { x: number; y: number; phase: number }

/** Samples around each shore. Drawing and collision both use this. */
export const SHORE_STEPS = 36

export type OverMap = {
  w: number
  h: number
  ground: number[] // Kenney Tiny Town tile index per cell
  solid: boolean[] // true = blocks walking
  trees: { x: number; y: number; kind: 'pine' | 'autumn' | 'palm' | 'leaf' | 'cactus'; scale: number }[]
  bushes: { x: number; y: number; kind?: 'shrub' }[]
  houses: House[]
  spots: Spot[]
  coins: Coin[]
  letters: LetterSpot[]
  spawn: { x: number; y: number }
  decor: { x: number; y: number; tile: number }[]
  water: { x: number; y: number }[]
  signs: { x: number; y: number }[]
  roads: Road[]
  ponds: Pond[]
  clearings: Pond[]
  /** Solid tiles whose blocking is the pond outline, not the cell square. */
  fluid: boolean[]
  glints: Glint[]
  /** Drawn island shore. The sea is everything outside it. */
  island: { x: number; y: number }[]
  graph: { nodes: PathNode[]; edges: PathEdge[] }
  bridges: Bridge[]
  props: Prop[]
  /** Optional tinted regions, used by the phonics island. */
  biomes?: { name: string; minX: number; maxX: number; tint: string }[]
}

/** A sign on the village path. It stays shut until level 1 is finished. */
export const VILLAGE_GATE = { x: 18, y: 17 }

/** Level 2 letters, spread around the grove. The round only asks for ten of them. */
export const GROVE_CELLS: LetterSpot[] = [
  { letter: 'A', x: 8, y: 8 },
  { letter: 'B', x: 12, y: 8 },
  { letter: 'C', x: 16, y: 8 },
  { letter: 'D', x: 20, y: 8 },
  { letter: 'E', x: 24, y: 8 },
  { letter: 'F', x: 28, y: 8 },
  { letter: 'G', x: 32, y: 8 },
  { letter: 'H', x: 32, y: 12 },
  { letter: 'I', x: 32, y: 16 },
  { letter: 'J', x: 32, y: 20 },
  { letter: 'K', x: 28, y: 20 },
  { letter: 'L', x: 24, y: 20 },
  { letter: 'M', x: 20, y: 20 },
  { letter: 'N', x: 16, y: 20 },
  { letter: 'O', x: 12, y: 20 },
  { letter: 'P', x: 8, y: 20 },
  { letter: 'Q', x: 8, y: 16 },
  { letter: 'R', x: 8, y: 12 },
  { letter: 'S', x: 14, y: 12 },
  { letter: 'T', x: 18, y: 14 },
  { letter: 'U', x: 22, y: 12 },
  { letter: 'V', x: 26, y: 14 },
  { letter: 'W', x: 14, y: 16 },
  { letter: 'X', x: 26, y: 16 },
  { letter: 'Y', x: 20, y: 16 },
  { letter: 'Z', x: 20, y: 11 },
]

export const HUNT_CELLS = [
  { x: 16, y: 18 },
  { x: 19, y: 18 },
  { x: 22, y: 18 },
]
export const HUNT_STAND = { x: 20.2, y: 19.2 }

export function hash(x: number, y: number, salt = 0): number {
  let h = (x * 374761393 + y * 668265263 + salt * 2147483647) | 0
  h = (h ^ (h >>> 13)) * 1274126177
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** How far the shore sits from the pond centre, at this angle. 1 is the base ellipse. */
export function shoreScale(pond: Pond, angle: number): number {
  return 0.86 + Math.sin(angle * 3 + pond.salt) * 0.14 + Math.sin(angle * 5.2 + pond.salt * 1.3) * 0.07
}

/** A stream channel under a bridge. 36 samples, so collision and paint share it. */
export function channelOutline(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  half = 1.75,
  inset = 2.5,
): { x: number; y: number }[] {
  const dx = x2 - x1
  const dy = y2 - y1
  const len = Math.hypot(dx, dy) || 1
  const ux = dx / len
  const uy = dy / len
  const nx = -uy
  const ny = ux
  const ax = x1 + ux * inset
  const ay = y1 + uy * inset
  const bx = x2 - ux * inset
  const by = y2 - uy * inset
  const straight = Math.max(0.2, Math.hypot(bx - ax, by - ay))
  const cap = Math.PI * half
  const perim = straight * 2 + cap * 2
  const pts: { x: number; y: number }[] = []
  for (let i = 0; i < SHORE_STEPS; i++) {
    let d = (i / SHORE_STEPS) * perim
    if (d < straight) {
      const t = d / straight
      const wob = Math.sin(t * Math.PI * 2.4 + 0.6) * 0.14
      pts.push({ x: ax + (bx - ax) * t + nx * (half + wob), y: ay + (by - ay) * t + ny * (half + wob) })
    } else if (d < straight + cap) {
      const theta = ((d - straight) / cap) * Math.PI
      pts.push({
        x: bx + nx * half * Math.cos(theta) + ux * half * Math.sin(theta),
        y: by + ny * half * Math.cos(theta) + uy * half * Math.sin(theta),
      })
    } else if (d < straight * 2 + cap) {
      const t = (d - straight - cap) / straight
      const wob = Math.sin(t * Math.PI * 2.4 + 1.3) * 0.14
      pts.push({ x: bx + (ax - bx) * t - nx * (half + wob), y: by + (ay - by) * t - ny * (half + wob) })
    } else {
      const theta = ((d - straight * 2 - cap) / cap) * Math.PI
      pts.push({
        x: ax - nx * half * Math.cos(theta) - ux * half * Math.sin(theta),
        y: ay - ny * half * Math.cos(theta) - uy * half * Math.sin(theta),
      })
    }
  }
  return pts
}

/** Stretch a pond's reach so a long channel is not rejected as "too far from centre". */
export function fitPondReach(pond: Pond): void {
  const poly = pond.outline
  if (!poly?.length) return
  let maxR = 0.2
  for (const p of poly) maxR = Math.max(maxR, Math.hypot(p.x - pond.cx, p.y - pond.cy))
  pond.rx = Math.max(pond.rx, maxR)
  pond.ry = Math.max(pond.ry, maxR)
}

/** True when a world point lies inside the wobbly shore. */
export function insidePond(pond: Pond, x: number, y: number): boolean {
  if (pond.outline && pond.outline.length === SHORE_STEPS) return pointInPolygon(pond.outline, x, y)
  const dx = (x - pond.cx) / Math.max(0.2, pond.rx)
  const dy = (y - pond.cy) / Math.max(0.2, pond.ry)
  const dist = Math.hypot(dx, dy)
  if (dist > 1.25) return false
  return dist <= shoreScale(pond, Math.atan2(dy, dx))
}

/** The polygon that is filled as water and tested against the hero's feet. */
export function pondOutline(pond: Pond): { x: number; y: number }[] {
  if (pond.outline && pond.outline.length === SHORE_STEPS) return pond.outline
  const outline: { x: number; y: number }[] = []
  for (let i = 0; i < SHORE_STEPS; i++) {
    const angle = (i / SHORE_STEPS) * Math.PI * 2
    const s = shoreScale(pond, angle)
    outline.push({
      x: pond.cx + Math.cos(angle) * pond.rx * s,
      y: pond.cy + Math.sin(angle) * pond.ry * s,
    })
  }
  pond.outline = outline
  return outline
}

export function pointInPolygon(poly: { x: number; y: number }[], x: number, y: number): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const yi = poly[i].y
    const yj = poly[j].y
    if ((yi > y) === (yj > y)) continue
    const xi = poly[i].x
    const xj = poly[j].x
    const cross = ((xj - xi) * (y - yi)) / (yj - yi) + xi
    if (x < cross) inside = !inside
  }
  return inside
}

function distToSegment(ax: number, ay: number, bx: number, by: number, x: number, y: number): number {
  const dx = bx - ax
  const dy = by - ay
  const l2 = dx * dx + dy * dy || 1
  let t = ((x - ax) * dx + (y - ay) * dy) / l2
  if (t < 0) t = 0
  else if (t > 1) t = 1
  return Math.hypot(x - (ax + dx * t), y - (ay + dy * t))
}

/** Distance from a point to the drawn shore. */
export function distanceToPolygon(poly: { x: number; y: number }[], x: number, y: number): number {
  let best = Infinity
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const d = distToSegment(poly[j].x, poly[j].y, poly[i].x, poly[i].y, x, y)
    if (d < best) best = d
  }
  return best
}

function catmull(a: number, b: number, c: number, d: number, t: number): number {
  const t2 = t * t
  const t3 = t2 * t
  return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
}

/** Gentle Catmull-Rom centre line. One slow wobble, no per-sample notches. */
export function roadLine(road: Road): { x: number; y: number }[] {
  const pts = road.points
  if (pts.length === 0) return []
  if (pts.length === 1) return [{ x: pts[0].x, y: pts[0].y }]
  if (road.bridge) {
    const a = pts[0]
    const b = pts[pts.length - 1]
    const line: { x: number; y: number }[] = []
    for (let i = 0; i <= 8; i++) {
      const t = i / 8
      line.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
    }
    return line
  }
  const src = [pts[0], ...pts, pts[pts.length - 1]]
  const curved: { x: number; y: number }[] = []
  const steps = 12
  for (let i = 0; i < src.length - 3; i++) {
    const p0 = src[i]
    const p1 = src[i + 1]
    const p2 = src[i + 2]
    const p3 = src[i + 3]
    for (let s = 0; s < steps; s++) {
      const t = s / steps
      curved.push({ x: catmull(p0.x, p1.x, p2.x, p3.x, t), y: catmull(p0.y, p1.y, p2.y, p3.y, t) })
    }
  }
  const end = pts[pts.length - 1]
  curved.push({ x: end.x, y: end.y })
  const n = curved.length
  const wobbled = curved.map((p, i) => {
    const prev = curved[Math.max(0, i - 1)]
    const next = curved[Math.min(n - 1, i + 1)]
    const tx = next.x - prev.x
    const ty = next.y - prev.y
    const len = Math.hypot(tx, ty) || 1
    const along = i / Math.max(1, n - 1)
    const wob = Math.sin(along * Math.PI + road.salt) * 0.12 + Math.sin(along * Math.PI * 0.45 + road.salt * 1.2) * 0.05
    const taper = Math.sin(along * Math.PI)
    return { x: p.x + (-ty / len) * wob * taper, y: p.y + (tx / len) * wob * taper }
  })
  // Two corner cuts take the last sharp turns out of the stroke.
  let smooth = wobbled
  for (let pass = 0; pass < 2; pass++) {
    const next = [smooth[0]]
    for (let i = 0; i < smooth.length - 1; i++) {
      const a = smooth[i]
      const b = smooth[i + 1]
      next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 })
      next.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 })
    }
    next.push(smooth[smooth.length - 1])
    smooth = next
  }
  return smooth
}

/**
 * Trails that meet a bridge turn onto the deck axis and finish centered on the entrance.
 * The last stretch stays straight so the painted width cannot slide under a railing.
 */
export function alignBridgeApproaches(roads: Road[], bridges: Bridge[]): void {
  for (const road of roads) {
    if (road.bridge || road.points.length < 2) continue
    for (const bridge of bridges) road.points = alignRoadEnds(road.points, bridge)
  }
}

function alignRoadEnds(points: { x: number; y: number }[], bridge: Bridge): { x: number; y: number }[] {
  const dx = bridge.x2 - bridge.x1
  const dy = bridge.y2 - bridge.y1
  const len = Math.hypot(dx, dy) || 1
  const ux = dx / len
  const uy = dy / len
  let next = points.map((point) => ({ x: point.x, y: point.y }))
  const start = next[0]!
  if (Math.hypot(start.x - bridge.x1, start.y - bridge.y1) < 0.08) {
    next = spliceApproach(next, true, bridge.x1, bridge.y1, -ux, -uy)
  } else if (Math.hypot(start.x - bridge.x2, start.y - bridge.y2) < 0.08) {
    next = spliceApproach(next, true, bridge.x2, bridge.y2, ux, uy)
  }
  const tail = next[next.length - 1]!
  if (Math.hypot(tail.x - bridge.x1, tail.y - bridge.y1) < 0.08) {
    next = spliceApproach(next, false, bridge.x1, bridge.y1, -ux, -uy)
  } else if (Math.hypot(tail.x - bridge.x2, tail.y - bridge.y2) < 0.08) {
    next = spliceApproach(next, false, bridge.x2, bridge.y2, ux, uy)
  }
  return next
}

function spliceApproach(
  points: { x: number; y: number }[],
  atStart: boolean,
  ex: number,
  ey: number,
  ox: number,
  oy: number,
): { x: number; y: number }[] {
  const stem = { x: ex + ox * 0.55, y: ey + oy * 0.55 }
  const rest = atStart
    ? points.slice(1).filter((point) => Math.hypot(point.x - ex, point.y - ey) > 2.2)
    : points.slice(0, -1).filter((point) => Math.hypot(point.x - ex, point.y - ey) > 2.2)
  const anchor = atStart ? rest[0] : rest[rest.length - 1]
  const fromBridgeSide = !!anchor && (anchor.x - ex) * ox + (anchor.y - ey) * oy < 0.15
  let curve = anchor
    ? { x: stem.x * 0.42 + anchor.x * 0.58, y: stem.y * 0.42 + anchor.y * 0.58 }
    : { x: ex + ox * 2.6, y: ey + oy * 2.6 }
  if (fromBridgeSide && anchor) {
    // The trail comes from beside the span. Swing outside the bank, then turn onto the deck.
    let sx = -oy
    let sy = ox
    if ((anchor.x - ex) * sx + (anchor.y - ey) * sy < 0) {
      sx = -sx
      sy = -sy
    }
    curve = { x: ex + ox * 1.85 + sx * 1.15, y: ey + oy * 1.85 + sy * 1.15 }
  }
  if (atStart) return [{ x: ex, y: ey }, stem, curve, ...rest]
  return [...rest, curve, stem, { x: ex, y: ey }]
}

export function buildMap(): OverMap {
  return buildIsland('beach')
}

export function buildGrove(): OverMap {
  return buildIsland('jungle')
}

export function isSolidCell(map: OverMap, cx: number, cy: number): boolean {
  if (cx < 0 || cy < 0 || cx >= map.w || cy >= map.h) return true
  return map.solid[cy * map.w + cx]
}

export function spotDoorstepCenter(spot: Spot): { x: number; y: number } {
  return { x: spot.x + 0.5, y: spot.y + 0.5 }
}
