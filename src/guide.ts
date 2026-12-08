/** Coin trail and the gentle cost of touching the wrong letter. */

export type Point = { x: number; y: number }

export const COIN_PACE = 0.7
export const COINS_LOST = 3

/**
 * Coins along a walkable path, spaced out, never on the letter at the end.
 * `path` is in order from the hero toward the letter.
 */
export function guideCoins(path: Point[], gap = 3): Point[] {
  if (path.length < gap + 1) return []
  const last = path.length - 1
  const out: Point[] = []
  for (let i = gap; i < last; i += gap) out.push({ x: path[i].x, y: path[i].y })
  return out
}

/** How many trail coins have faded in. They appear one at a time. */
export function coinsToShow(elapsed: number, total: number, pace = COIN_PACE): number {
  if (total <= 0 || elapsed < pace) return 0
  return Math.min(total, Math.floor(elapsed / pace))
}

/** Drop a few coins. The purse never goes below zero. */
export function loseCoins(have: number, ask = COINS_LOST): { have: number; lost: number } {
  const safe = Number.isFinite(have) ? Math.max(0, Math.floor(have)) : 0
  const lost = Math.min(safe, Math.max(0, Math.floor(ask)))
  return { have: safe - lost, lost }
}

/** Ease-out slide. Average speed is half of KNOCK_SPEED, so the hero moves about one tile. */
export const KNOCK_TIME = 0.22
export const KNOCK_SPEED = 9.1

export function knockDistance(speed = KNOCK_SPEED, time = KNOCK_TIME): number {
  return (speed * time) / 2
}

/** A short push away from the letter. The vector is a direction when speed is 1. */
export function bounceVector(px: number, py: number, lx: number, ly: number, speed = 1): { vx: number; vy: number } {
  let dx = px - lx
  let dy = py - ly
  const len = Math.hypot(dx, dy)
  if (len < 1e-4) return { vx: 0, vy: speed }
  return { vx: (dx / len) * speed, vy: (dy / len) * speed }
}
