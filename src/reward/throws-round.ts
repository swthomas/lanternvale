import { aimValue, flightPoint, judgeThrow, powerValue, THROW_SECONDS, type ThrowCall, type ThrowStep } from './throws.ts'
import type { RewardRound } from './types.ts'

/** Basketball free throws. The ball and the hoop are the only objects. */
export function createThrows(): RewardRound {
  let step: ThrowStep = 'aim'
  let aim = 0
  let power = 0
  let call: ThrowCall = 'miss'
  let flight = 0
  let points = 0
  let clock = 0
  let round = 0
  let over = false

  return {
    id: 'throws',
    update(dt) {
      if (over) return
      clock += dt
      round += dt
      if (step === 'flight') {
        flight += dt
        if (flight > 0.85) {
          if (call !== 'miss') points += call === 'swish' ? 2 : 1
          step = 'aim'
          clock = 0
        }
      }
      if (round > THROW_SECONDS && step !== 'flight') over = true
    },
    press() {
      if (over || step === 'flight') return
      if (step === 'aim') {
        aim = aimValue(clock)
        step = 'power'
        clock = 0
        return
      }
      power = powerValue(clock)
      call = judgeThrow(aim, power)
      step = 'flight'
      flight = 0
    },
    draw(g, w, h) {
      g.fillStyle = 'rgba(36, 49, 43, 0.28)'
      g.fillRect(0, 0, w, h)
      const hoopX = w * 0.5
      const hoopY = h * 0.22
      g.strokeStyle = '#f4efe4'
      g.lineWidth = 6
      g.strokeRect(hoopX - 36, hoopY - 8, 72, 18)
      g.fillStyle = '#e07a3d'
      g.fillRect(hoopX - 4, hoopY - 70, 8, 62)
      const shownAim = step === 'aim' ? aimValue(clock) : aim
      const shownPower = step === 'power' ? powerValue(clock) : power
      g.strokeStyle = '#24312b'
      g.beginPath()
      g.moveTo(w * 0.5, h * 0.78)
      g.lineTo(w * (0.5 + shownAim * 0.28), h * 0.42)
      g.stroke()
      g.fillStyle = '#efe4cf'
      g.fillRect(w * 0.2, h * 0.86, w * 0.6, 14)
      g.fillStyle = '#3e6b4f'
      g.fillRect(w * 0.2, h * 0.86, w * 0.6 * shownPower, 14)
      let bx = w * 0.5
      let by = h * 0.78
      if (step === 'flight') {
        const p = flightPoint(flight / 0.85, aim, call)
        bx = w * p.x
        by = h * p.y
      }
      g.fillStyle = '#e0703a'
      g.beginPath()
      g.arc(bx, by, 12, 0, 7)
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
