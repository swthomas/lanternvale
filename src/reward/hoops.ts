/** Aimed basketball. y grows downward, like the canvas. */

export const GRAVITY = 980

export type ShotBody = { x: number; y: number; vx: number; vy: number }

export type HoopMark = { id: 'upper' | 'lower'; x: number; y: number; half: number }

export type ShotCall = 'swish' | 'rim' | 'miss'

/** Angle 0 is straight up. Positive angles lean to the right. Power is 0 to 1. */
export function launch(angle: number, power: number): { vx: number; vy: number } {
  const speed = 420 + Math.max(0, Math.min(1, power)) * 720
  return { vx: Math.sin(angle) * speed, vy: -Math.cos(angle) * speed }
}

export function stepShot(body: ShotBody, dt: number): ShotBody {
  return {
    x: body.x + body.vx * dt,
    y: body.y + body.vy * dt,
    vx: body.vx,
    vy: body.vy + GRAVITY * dt,
  }
}

export function aimAt(from: { x: number; y: number }, hoop: { x: number; y: number }): number {
  return Math.atan2(hoop.x - from.x, -(hoop.y - from.y))
}

/** Sample the arc until it falls back past the start height or leaves the court. */
export function fly(
  from: { x: number; y: number },
  angle: number,
  power: number,
  floorY: number,
  dt = 1 / 60,
): ShotBody[] {
  const speed = launch(angle, power)
  let body: ShotBody = { x: from.x, y: from.y, vx: speed.vx, vy: speed.vy }
  const samples: ShotBody[] = [{ ...body }]
  for (let i = 0; i < 240; i++) {
    body = stepShot(body, dt)
    samples.push(body)
    if (body.y > floorY && body.vy > 0) break
  }
  return samples
}

/**
 * A make is the ball crossing the rim going down, inside the hoop.
 * A near miss that clips the rim is a rim. Anything else is a miss.
 * The other hoop is a miss for this call: pass only the hoop that should count,
 * or pass the hoop the ball actually met and compare ids outside.
 */
export function judgeHoop(samples: ShotBody[], hoop: HoopMark): ShotCall {
  let through = false
  let clipped = false
  let nearest = Infinity
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1]
    const b = samples[i]
    nearest = Math.min(nearest, Math.hypot(b.x - hoop.x, b.y - hoop.y))
    if (a.y <= hoop.y && b.y > hoop.y && b.vy > 0 && b.y !== a.y) {
      const t = (hoop.y - a.y) / (b.y - a.y)
      const x = a.x + (b.x - a.x) * t
      const dx = Math.abs(x - hoop.x)
      if (dx <= hoop.half * 0.78) through = true
      else if (dx <= hoop.half * 1.35) clipped = true
    }
  }
  if (through) return 'swish'
  if (clipped || nearest < hoop.half * 1.15) return 'rim'
  return 'miss'
}

export function previewArc(samples: ShotBody[], every = 4): { x: number; y: number }[] {
  const dots: { x: number; y: number }[] = []
  for (let i = 0; i < samples.length; i += every) dots.push({ x: samples[i].x, y: samples[i].y })
  return dots
}
