import { isSolidCell, type OverMap } from './map.ts'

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

function overlaps(map: OverMap, x: number, y: number): boolean {
  const x0 = Math.floor(x - HALF_W)
  const x1 = Math.floor(x + HALF_W)
  const y0 = Math.floor(y - HALF_H)
  const y1 = Math.floor(y + HALF_H)
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) if (isSolidCell(map, cx, cy)) return true
  return false
}

/** One physics step. Accelerates toward input, stops quickly, slides along walls (axes resolved separately). */
export function step(body: Body, map: OverMap, input: { x: number; y: number }, dt: number): void {
  const dir = normalise(input.x, input.y)
  const moving = dir.x !== 0 || dir.y !== 0
  const rate = (moving ? ACCEL : DECEL) * dt
  body.vx = approach(body.vx, dir.x * MAX_SPEED, rate)
  body.vy = approach(body.vy, dir.y * MAX_SPEED, rate)

  const nx = body.x + body.vx * dt
  if (!overlaps(map, nx, body.y)) body.x = nx
  else body.vx = 0
  const ny = body.y + body.vy * dt
  if (!overlaps(map, body.x, ny)) body.y = ny
  else body.vy = 0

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
  if (isSolidCell(map, tx, ty)) {
    // Snap a tap on a solid cell (a house, a tree) to the nearest open cell.
    let best: { x: number; y: number } | null = null
    let bestD = Infinity
    for (let r = 1; r <= 3 && !best; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const cx = tx + dx
          const cy = ty + dy
          if (isSolidCell(map, cx, cy)) continue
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
      if (isSolidCell(map, nx, ny)) continue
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
