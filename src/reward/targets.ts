import { isAllowedTarget, type RewardRound, type TargetKind } from './types.ts'

const KINDS: TargetKind[] = ['balloon', 'pumpkin', 'board']

/**
 * Sling a soft ball at boards, balloons, and pumpkins.
 * Nothing alive is placed in the lanes.
 */
export function createTargets(): RewardRound {
  let t = 0
  let points = 0
  let over = false
  let lane = 0
  return {
    id: 'targets',
    update(dt) {
      t += dt
      if (t > 45) over = true
    },
    press() {
      if (over) return
      const kind = KINDS[lane % KINDS.length]
      if (!isAllowedTarget(kind)) return
      const aim = Math.sin(t * 1.4)
      if (Math.abs(aim) < 0.45) points += 1
      lane += 1
    },
    stop() {
      over = true
    },
    draw(g, w, h) {
      g.fillStyle = 'rgba(255, 244, 220, 0.92)'
      g.fillRect(0, 0, w, h)
      const kind = KINDS[lane % KINDS.length]
      g.fillStyle = kind === 'balloon' ? '#e07090' : kind === 'pumpkin' ? '#e07a3d' : '#f4e2b0'
      const x = w * (0.5 + Math.sin(t * 1.4) * 0.28)
      g.beginPath()
      g.arc(x, h * 0.38, 36, 0, 7)
      g.fill()
      g.fillStyle = '#24312b'
      g.font = 'bold 28px "Trebuchet MS", sans-serif'
      g.textAlign = 'left'
      g.fillText(String(points), 28, 48)
    },
    finished: () => over,
    score: () => points,
  }
}
