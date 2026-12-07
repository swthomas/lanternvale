import type { RewardRound } from './types.ts'

/**
 * Cast, wait for a bite, tap to reel. The fish is collected, never used as a target.
 */
export function createFishing(): RewardRound {
  let phase: 'cast' | 'wait' | 'bite' | 'done' = 'cast'
  let t = 0
  let points = 0
  let over = false
  return {
    id: 'fishing',
    update(dt) {
      t += dt
      if (phase === 'wait' && t > 1.2) phase = 'bite'
      if (t > 45 && phase !== 'bite') over = true
    },
    press() {
      if (over) return
      if (phase === 'cast') {
        phase = 'wait'
        t = 0
        return
      }
      if (phase === 'bite') {
        points += 1
        phase = points >= 3 ? 'done' : 'cast'
        if (phase === 'done') over = true
      }
    },
    stop() {
      over = true
    },
    draw(g, w, h) {
      g.fillStyle = '#8fd0ea'
      g.fillRect(0, 0, w, h)
      g.fillStyle = '#3f93c8'
      g.fillRect(0, h * 0.45, w, h * 0.55)
      g.fillStyle = '#f7f1e6'
      g.font = 'bold 28px "Trebuchet MS", sans-serif'
      g.textAlign = 'center'
      g.fillText(phase === 'bite' ? '!' : phase, w / 2, h * 0.3)
      g.textAlign = 'left'
      g.fillStyle = '#24312b'
      g.fillText(String(points), 28, 48)
    },
    finished: () => over,
    score: () => points,
  }
}
