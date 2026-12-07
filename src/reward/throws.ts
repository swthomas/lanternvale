export type ThrowCall = 'swish' | 'rim' | 'miss'
export type ThrowStep = 'aim' | 'power' | 'flight'

export const THROW_SECONDS = 45

export function aimValue(t: number): number {
  return Math.sin(t * 1.45)
}

export function powerValue(t: number): number {
  return 0.5 + 0.5 * Math.sin(t * 2.1)
}

/** Generous on purpose: a miss still lands near the hoop. */
export function judgeThrow(aim: number, power: number): ThrowCall {
  const off = Math.abs(aim)
  if (off <= 0.22 && power >= 0.45 && power <= 0.9) return 'swish'
  if (off <= 0.45 && power >= 0.28 && power <= 0.98) return 'rim'
  return 'miss'
}

export function flightPoint(t: number, aim: number, call: ThrowCall): { x: number; y: number } {
  const endX = call === 'miss' ? 0.5 + aim * 0.55 : 0.5 + aim * 0.12
  const arc = Math.sin(Math.min(1, t) * Math.PI)
  const y = 0.78 - t * 0.62 - arc * 0.22
  return { x: 0.5 + (endX - 0.5) * t, y }
}
