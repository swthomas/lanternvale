import { distanceToPolygon, pointInPolygon, pondOutline, roadLine, type OverMap } from './map.ts'
import { onHarborDeck } from './harborMap.ts'
import { isDockPier, PIER_WALK_HALF } from './timberPier.ts'

export const MAX_SPEED = 3.4 // tiles per second
export const ACCEL = 22
export const DECEL = 30
// Feet box, in tiles, centred on the position.
export const HALF_W = 0.28
export const HALF_H = 0.16

export type Facing = 'down' | 'up' | 'left' | 'right'
export type Body = { x: number; y: number; vx: number; vy: number; facing: Facing; walkClock: number }

export function newBody(x: number, y: number): Body {
  return { x, y, vx: 0, vy: 0, facing: 'down', walkClock: 0 }
}

function approach(v: number, goal: number, step: number): number {
  if (Math.abs(goal - v) <= step) return goal
  return v + Math.sign(goal - v) * step
}

/** Normalised 4/8-direction input: diagonals are no faster than straight lines. */
export function normalise(ix: number, iy: number): { x: number; y: number } {
  const len = Math.hypot(ix, iy)
  if (len < 1e-6) return { x: 0, y: 0 }
  const k = Math.min(1, len) / len
  return { x: ix * k, y: iy * k }
}

/** How far the feet stay back from the drawn water line, in tiles. */
export const SHORE_MARGIN = 0.46

function terrainBlocked(map: OverMap, x: number, y: number): boolean {
  const x0 = Math.floor(x - HALF_W)
  const x1 = Math.floor(x + HALF_W)
  const y0 = Math.floor(y - HALF_H)
  const y1 = Math.floor(y + HALF_H)
  const w = map.w
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      if (cx < 0 || cy < 0 || cx >= map.w || cy >= map.h) return true
      const i = cy * w + cx
      if (map.solid[i] && !map.fluid[i]) return true
    }
  }
  return false
}

function onBridge(map: OverMap, x: number, y: number): boolean {
  for (const bridge of map.bridges) {
    const dx = bridge.x2 - bridge.x1
    const dy = bridge.y2 - bridge.y1
    const l2 = dx * dx + dy * dy || 1
    let t = ((x - bridge.x1) * dx + (y - bridge.y1) * dy) / l2
    if (t < 0) t = 0
    else if (t > 1) t = 1
    const half = isDockPier(map, bridge) ? Math.max(bridge.half, PIER_WALK_HALF) : bridge.half
    if (Math.hypot(x - (bridge.x1 + dx * t), y - (bridge.y1 + dy * t)) <= half) return true
  }
  return false
}

function cactusHit(map: OverMap, x: number, y: number): boolean {
  for (const tree of map.trees) {
    if (tree.kind !== 'cactus') continue
    if (Math.hypot(x - (tree.x + 0.5), y - (tree.y + 0.72)) < 0.78) return true
  }
  return false
}

function treehouseHit(map: OverMap, x: number, y: number): boolean {
  for (const prop of map.props) {
    if (prop.kind !== 'treehouse') continue
    const dx = x - prop.x
    const dy = y - prop.y
    if (dy > 0.55) continue
    if (Math.hypot(dx, dy * 0.85) < 1.15) return true
  }
  return false
}

/** True when the feet are in the sea, the lagoon, or the thin strip of sand at the water line. Bridges stay open. */
export function shoreHit(map: OverMap, x: number, y: number): boolean {
  if (onBridge(map, x, y) || onHarborDeck(map.props, x, y)) return false
  if (map.island.length > 0) {
    const shelf = y >= 2 && Math.hypot(x - 10.5, y - 3.1) < 1.7
    const onLand = shelf || pointInPolygon(map.island, x, y)
    if (!onLand || (!shelf && distanceToPolygon(map.island, x, y) <= SHORE_MARGIN)) return true
  }
  for (const pond of map.ponds) {
    const dx = x - pond.cx
    const dy = y - pond.cy
    const reach = Math.max(pond.rx, pond.ry) * 1.35 + SHORE_MARGIN
    if (dx * dx + dy * dy > reach * reach) continue
    const poly = pondOutline(pond)
    if (pointInPolygon(poly, x, y) || distanceToPolygon(poly, x, y) <= SHORE_MARGIN) return true
  }
  return false
}

export function canStand(map: OverMap, x: number, y: number): boolean {
  if (cactusHit(map, x, y) || treehouseHit(map, x, y)) return false
  return !terrainBlocked(map, x, y) && !shoreHit(map, x, y)
}

function shoreNormal(map: OverMap, x: number, y: number): { x: number; y: number } | null {
  let best = Infinity
  let nx = 0
  let ny = 0
  const shores = [...map.ponds.map((pond) => pondOutline(pond)), map.island]
  for (const poly of shores) {
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const ax = poly[j].x
      const ay = poly[j].y
      const bx = poly[i].x
      const by = poly[i].y
      const dx = bx - ax
      const dy = by - ay
      const l2 = dx * dx + dy * dy || 1
      let t = ((x - ax) * dx + (y - ay) * dy) / l2
      if (t < 0) t = 0
      else if (t > 1) t = 1
      const px = ax + dx * t
      const py = ay + dy * t
      const d = (x - px) * (x - px) + (y - py) * (y - py)
      if (d >= best) continue
      best = d
      let ox = -(dy / Math.sqrt(l2))
      let oy = dx / Math.sqrt(l2)
      if ((x - px) * ox + (y - py) * oy < 0) {
        ox = -ox
        oy = -oy
      }
      nx = ox
      ny = oy
    }
  }
  if (best > 1) return null
  return { x: nx, y: ny }
}

type Deck = { px: number; py: number; tx: number; ty: number; sign: number; bridge: boolean }

/** A bridge or path the feet are standing on, when the input points along it. */
function alignedDeck(map: OverMap, x: number, y: number, dir: { x: number; y: number }): Deck | null {
  if (dir.x === 0 && dir.y === 0) return null
  let best: Deck | null = null
  let bestD = Infinity
  const consider = (x1: number, y1: number, x2: number, y2: number, half: number, prefer: boolean) => {
    const dx = x2 - x1
    const dy = y2 - y1
    const len = Math.hypot(dx, dy) || 1
    const tx = dx / len
    const ty = dy / len
    const dot = dir.x * tx + dir.y * ty
    if (Math.abs(dot) < 0.45) return
    let t = ((x - x1) * dx + (y - y1) * dy) / (len * len)
    if (t < 0) t = 0
    else if (t > 1) t = 1
    const px = x1 + dx * t
    const py = y1 + dy * t
    const dist = Math.hypot(x - px, y - py)
    if (dist > half * 0.95) return
    const rank = dist - (prefer ? 0.2 : 0)
    if (rank >= bestD) return
    bestD = rank
    best = { px, py, tx, ty, sign: dot < 0 ? -1 : 1, bridge: prefer }
  }
  for (const bridge of map.bridges) consider(bridge.x1, bridge.y1, bridge.x2, bridge.y2, bridge.half, true)
  for (const road of map.roads) {
    const line = roadLine(road)
    for (let i = 0; i < line.length - 1; i++) {
      consider(line[i].x, line[i].y, line[i + 1].x, line[i + 1].y, road.half, !!road.bridge)
    }
  }
  return best
}

/** True when the feet are at a bridge end and the input walks off that end onto the trail. */
function leavingBridgeEnd(map: OverMap, x: number, y: number, dir: { x: number; y: number }): boolean {
  const len = Math.hypot(dir.x, dir.y)
  if (len < 1e-6) return false
  const ix = dir.x / len
  const iy = dir.y / len
  for (const bridge of map.bridges) {
    const bx = bridge.x2 - bridge.x1
    const by = bridge.y2 - bridge.y1
    const span = Math.hypot(bx, by) || 1
    const tx = bx / span
    const ty = by / span
    const along = ix * tx + iy * ty
    const t = ((x - bridge.x1) * bx + (y - bridge.y1) * by) / (span * span)
    const clamped = Math.max(0, Math.min(1, t))
    const px = bridge.x1 + bx * clamped
    const py = bridge.y1 + by * clamped
    if (Math.hypot(x - px, y - py) > bridge.half + 0.08) continue
    if (t >= 0.97 && along > 0.15) return true
    if (t <= 0.03 && along < -0.15) return true
  }
  return false
}

/** One physics step. Accelerates toward input, stops quickly, slides along walls (axes resolved separately). */
export function step(body: Body, map: OverMap, input: { x: number; y: number }, dt: number): void {
  const dir = normalise(input.x, input.y)
  const moving = dir.x !== 0 || dir.y !== 0
  const rate = (moving ? ACCEL : DECEL) * dt
  const deck = leavingBridgeEnd(map, body.x, body.y, dir) ? null : alignedDeck(map, body.x, body.y, dir)
  if (deck?.bridge) {
    const speed = deck.sign * MAX_SPEED
    body.vx = approach(body.vx, deck.tx * speed, rate)
    body.vy = approach(body.vy, deck.ty * speed, rate)
    const travel = deck.sign * Math.hypot(body.vx, body.vy) * dt
    const nx = deck.px + deck.tx * travel
    const ny = deck.py + deck.ty * travel
    if (canStand(map, nx, ny)) {
      body.x = nx
      body.y = ny
    }
    if (Math.abs(dir.x) > Math.abs(dir.y)) body.facing = dir.x > 0 ? 'right' : 'left'
    else body.facing = dir.y > 0 ? 'down' : 'up'
    const walked = Math.hypot(body.vx, body.vy)
    if (walked > 0.15) body.walkClock += dt * (walked / MAX_SPEED) * 9
    else body.walkClock = 0
    return
  }
  body.vx = approach(body.vx, dir.x * MAX_SPEED, rate)
  body.vy = approach(body.vy, dir.y * MAX_SPEED, rate)

  const vx = body.vx
  const vy = body.vy
  const nx = body.x + vx * dt
  const ny = body.y + vy * dt
  const freeX = canStand(map, nx, body.y)
  const freeY = canStand(map, body.x, ny)
  if (freeX) body.x = nx
  else body.vx = 0
  if (freeY) body.y = ny
  else body.vy = 0
  if (!freeX && !freeY && shoreHit(map, nx, ny)) {
    const normal = shoreNormal(map, body.x, body.y)
    if (normal) {
      const tx = -normal.y
      const ty = normal.x
      const along = vx * tx + vy * ty
      if (Math.abs(along) > 0.05) {
        const sx = body.x + tx * along * dt
        const sy = body.y + ty * along * dt
        if (canStand(map, sx, sy)) {
          body.x = sx
          body.y = sy
          body.vx = tx * along
          body.vy = ty * along
        }
      }
    }
  }
  if (!freeX && !freeY && deck) {
    const travel = deck.sign * Math.hypot(vx, vy) * dt
    const sx = deck.px + deck.tx * travel
    const sy = deck.py + deck.ty * travel
    if (canStand(map, sx, sy)) {
      body.x = sx
      body.y = sy
      body.vx = deck.tx * deck.sign * Math.hypot(vx, vy)
      body.vy = deck.ty * deck.sign * Math.hypot(vx, vy)
    }
  }

  if (moving) {
    if (Math.abs(dir.x) > Math.abs(dir.y)) body.facing = dir.x > 0 ? 'right' : 'left'
    else body.facing = dir.y > 0 ? 'down' : 'up'
  }
  const speed = Math.hypot(body.vx, body.vy)
  if (speed > 0.15) body.walkClock += dt * (speed / MAX_SPEED) * 9
  else body.walkClock = 0
}

/** Breadth-first path over walkable cells (4-neighbour) for tap-to-move. Returns cell centres, excluding the start. */
export function findPath(map: OverMap, from: { x: number; y: number }, to: { x: number; y: number }): { x: number; y: number }[] {
  const sx = Math.floor(from.x)
  const sy = Math.floor(from.y)
  let tx = Math.floor(to.x)
  let ty = Math.floor(to.y)
  if (!canStand(map, tx + 0.5, ty + 0.5)) {
    // Snap a tap on a blocked cell (a house, a tree, water beside a pier) to the nearest open cell.
    let best: { x: number; y: number } | null = null
    let bestD = Infinity
    for (let r = 1; r <= 4 && !best; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const cx = tx + dx
          const cy = ty + dy
          if (!canStand(map, cx + 0.5, cy + 0.5)) continue
          const d = dx * dx + dy * dy
          if (d < bestD) {
            bestD = d
            best = { x: cx, y: cy }
          }
        }
      }
    }
    if (!best) return []
    tx = best.x
    ty = best.y
  }
  if (sx === tx && sy === ty) return [{ x: tx + 0.5, y: ty + 0.5 }]
  const key = (x: number, y: number) => y * map.w + x
  const prev = new Map<number, number>()
  const queue: number[] = [key(sx, sy)]
  prev.set(key(sx, sy), -1)
  const goal = key(tx, ty)
  while (queue.length) {
    const cur = queue.shift() as number
    if (cur === goal) break
    const cx = cur % map.w
    const cy = Math.floor(cur / map.w)
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx
      const ny = cy + dy
      if (!canStand(map, nx + 0.5, ny + 0.5)) continue
      const k = key(nx, ny)
      if (prev.has(k)) continue
      prev.set(k, cur)
      queue.push(k)
    }
  }
  if (!prev.has(goal)) return []
  const out: { x: number; y: number }[] = []
  for (let k = goal; k !== -1 && k !== key(sx, sy); k = prev.get(k) as number) {
    out.push({ x: (k % map.w) + 0.5, y: Math.floor(k / map.w) + 0.5 })
  }
  return out.reverse()
}

/** Frame-rate independent camera follow, clamped so the view never leaves the map. */
export function followCamera(
  cam: { x: number; y: number },
  target: { x: number; y: number },
  viewW: number,
  viewH: number,
  map: { w: number; h: number },
  dt: number,
  rate = 8,
): void {
  const k = 1 - Math.exp(-rate * dt)
  cam.x += (target.x - cam.x) * k
  cam.y += (target.y - cam.y) * k
  clampCamera(cam, viewW, viewH, map)
}

export function clampCamera(cam: { x: number; y: number }, viewW: number, viewH: number, map: { w: number; h: number }): void {
  const hw = viewW / 2
  const hh = viewH / 2
  cam.x = map.w <= viewW ? map.w / 2 : Math.max(hw, Math.min(map.w - hw, cam.x))
  cam.y = map.h <= viewH ? map.h / 2 : Math.max(hh, Math.min(map.h - hh, cam.y))
}
