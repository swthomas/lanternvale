export type HeroFacing = 'down' | 'left' | 'right' | 'up'

/** Ninja Adventure walk sheets: one direction per column, one frame per row. */
export const HERO_COLUMN: Record<HeroFacing, number> = {
  down: 0,
  left: 1,
  right: 2,
  up: 3,
}

export function heroSource(facing: HeroFacing, frame: number): { sx: number; sy: number } {
  const column = HERO_COLUMN[facing]
  const row = ((Math.floor(frame) % 4) + 4) % 4
  return { sx: column * 16, sy: row * 16 }
}

/** Where the hero stands after a meadow round so the door does not open again. */
export function rewardStandOff(spot: { x: number; y: number }): { x: number; y: number } {
  return { x: spot.x + 0.5, y: spot.y + 1.8 }
}
