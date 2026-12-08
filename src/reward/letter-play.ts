import { letterChoices } from '../alphabet.ts'
import { drawGlyph } from '../glyphs.ts'
import type { RewardPoint, RewardSetup } from './types.ts'

export const ROUND_SECONDS = 48
export const DEMO_SECONDS = 2.8

/** How many successes the end card is out of. Basketball is 3 shots. The others play to 4. */
export const GAME_GOAL = { throws: 3, targets: 4, fishing: 4 } as const

export function endLine(score: number, goal: number): string {
  return `${score} of ${goal}`
}

export type Bubble = { letter: string; x: number; y: number; r: number; wobble: number }

export function freshTrio(setup: RewardSetup): { target: string; options: string[] } {
  const known = setup.known.length > 0 ? setup.known : ['A', 'B', 'C', 'D', 'E']
  return letterChoices(known, setup.rng)
}

export function hitBubble(bubbles: Bubble[], point: RewardPoint): Bubble | null {
  let best: Bubble | null = null
  let bestD = Infinity
  for (const bubble of bubbles) {
    const d = Math.hypot(bubble.x - point.x, bubble.y - point.y)
    if (d <= bubble.r * 1.35 && d < bestD) {
      best = bubble
      bestD = d
    }
  }
  return best
}

export function drawHand(g: CanvasRenderingContext2D, x: number, y: number, along: number): void {
  const tap = along > 0.82
  g.save()
  g.translate(x, y)
  g.scale(tap ? 0.86 : 1, tap ? 0.86 : 1)
  g.fillStyle = '#ffe7cf'
  g.strokeStyle = '#24312b'
  g.lineWidth = 4
  g.beginPath()
  g.arc(0, 8, 18, 0, Math.PI * 2)
  g.fill()
  g.stroke()
  g.lineWidth = 6
  g.lineCap = 'round'
  g.beginPath()
  g.moveTo(0, -6)
  g.lineTo(-2, -34)
  g.stroke()
  g.restore()
}

export function handAt(guide: RewardPoint, along: number): RewardPoint {
  const u = Math.min(1, Math.max(0, along))
  return { x: guide.x + (1 - u) * 70, y: guide.y + (1 - u) * 110 }
}

export function paintLetter(g: CanvasRenderingContext2D, letter: string, x: number, y: number, size: number, color = '#24312b'): void {
  g.fillStyle = color
  drawGlyph(g, letter, x, y, size)
}
