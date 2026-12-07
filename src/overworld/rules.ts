import type { Coin, OverMap, Spot, SpotId } from './map.ts'
import type { Body } from './physics.ts'

export const DWELL_SECONDS = 0.55
export const STARS_FOR_REWARD = 3

export type Progress = {
  coins: number
  stars: number
  lit: Record<SpotId, number> // how many times each stop has been completed, for the glowing lanterns
}

export function newProgress(): Progress {
  return { coins: 0, stars: 0, lit: { letters: 0, numbers: 0, reward: 0, hunt: 0 } }
}

/** The stop whose doorstep cell the hero is standing in, if any. */
export function spotUnderfoot(map: OverMap, body: Body): Spot | null {
  const cx = Math.floor(body.x)
  const cy = Math.floor(body.y)
  return map.spots.find((s) => s.x === cx && s.y === cy) ?? null
}

/** The stop within `reach` tiles (centre to centre), for the prompt bubble. */
export function spotNear(map: OverMap, body: Body, reach = 2.2): Spot | null {
  let best: Spot | null = null
  let bestD = reach
  for (const s of map.spots) {
    const d = Math.hypot(s.x + 0.5 - body.x, s.y + 0.5 - body.y)
    if (d < bestD) {
      bestD = d
      best = s
    }
  }
  return best
}

/** Removes and returns coins the hero is touching. */
export function takeCoins(coins: Coin[], body: Body, radius = 0.6): Coin[] {
  const got: Coin[] = []
  for (let i = coins.length - 1; i >= 0; i--) {
    const c = coins[i]
    if (Math.hypot(c.x + 0.5 - body.x, c.y + 0.5 - body.y) < radius) {
      got.push(c)
      coins.splice(i, 1)
    }
  }
  return got
}

/** Dwell timer: standing on a stop for DWELL_SECONDS opens it. Leaving resets. Returns true when it should open. */
export function dwell(prev: { id: SpotId | null; t: number }, under: Spot | null, locked: boolean, dt: number): { id: SpotId | null; t: number; fire: boolean } {
  if (!under || locked) return { id: null, t: 0, fire: false }
  const t = prev.id === under.id ? prev.t + dt : dt
  return { id: under.id, t, fire: t >= DWELL_SECONDS }
}

export function rewardUnlocked(p: Progress): boolean {
  return p.stars >= STARS_FOR_REWARD
}
