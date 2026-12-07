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
  let celebrate = 0

  return {
    id: 'throws',
    update(dt) {
      if (over) return
      if (celebrate > 0) {
        celebrate -= dt
        if (celebrate <= 0) over = true
        return
      }
      clock += dt
      round += dt
      if (step === 'flight') {
        flight += dt
        if (flight > 0.95) {
          if (call !== 'miss') points += call === 'swish' ? 2 : 1
          step = 'aim'
          clock = 0
        }
      }
      if (round > THROW_SECONDS && step !== 'flight') celebrate = 1.3
    },
    press() {
      if (over || celebrate > 0 || step === 'flight') return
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
    stop() {
      over = true
    },
    draw(g, w, h) {
      g.fillStyle = '#c4a574'
      g.fillRect(0, h * 0.55, w, h * 0.45)
      g.fillStyle = '#8fd0a8'
      g.fillRect(0, 0, w, h * 0.55)
      const hoopX = w * 0.5
      const hoopY = h * 0.3
      g.fillStyle = '#f4efe4'
      g.fillRect(hoopX - 46, hoopY - 78, 92, 64)
      g.fillStyle = '#d7d2c8'
      g.fillRect(hoopX - 36, hoopY - 68, 72, 46)
      g.strokeStyle = '#e0703a'
      g.lineWidth = 8
      g.beginPath()
      g.arc(hoopX, hoopY, 28, 0, Math.PI)
      g.stroke()
      g.strokeStyle = '#ffffff'
      g.lineWidth = 2
      for (let i = -2; i <= 2; i++) {
        g.beginPath()
        g.moveTo(hoopX + i * 10, hoopY)
        g.lineTo(hoopX + i * 4, hoopY + 22)
        g.stroke()
      }
      const shownAim = step === 'aim' ? aimValue(clock) : aim
      const shownPower = step === 'power' ? powerValue(clock) : power
      g.strokeStyle = '#24312b'
      g.lineWidth = 4
      g.beginPath()
      g.moveTo(w * 0.5, h * 0.78)
      g.lineTo(w * (0.5 + shownAim * 0.22), hoopY + 10)
      g.stroke()
      g.fillStyle = '#efe4cf'
      g.fillRect(w * 0.2, h * 0.88, w * 0.6, 16)
      g.fillStyle = '#3e6b4f'
      g.fillRect(w * 0.2, h * 0.88, w * 0.6 * shownPower, 16)
      let bx = w * 0.5
      let by = h * 0.78
      if (step === 'flight') {
        const p = flightPoint(Math.min(1, flight / 0.7), aim, call)
        bx = w * p.x
        by = h * (0.78 + (0.3 - 0.78) * p.y / 0.3)
        if (call === 'rim' && flight > 0.7) {
          const bounce = Math.sin((flight - 0.7) * 14) * 18
          by = hoopY + 16 + Math.abs(bounce)
          bx = hoopX + aim * 20
        }
      }
      g.fillStyle = '#e0703a'
      g.beginPath()
      g.arc(bx, by, 14, 0, 7)
      g.fill()
      g.strokeStyle = '#6b5344'
      g.lineWidth = 2
      g.beginPath()
      g.arc(bx, by, 14, 0.4, 2.4)
      g.stroke()
      g.fillStyle = '#24312b'
      g.font = 'bold 36px Palatino, "Times New Roman", serif'
      g.textAlign = 'left'
      g.fillText(String(points), 28, 52)
      if (celebrate > 0) {
        g.fillStyle = 'rgba(255, 216, 74, 0.92)'
        g.font = 'bold 54px Palatino, "Times New Roman", serif'
        g.textAlign = 'center'
        g.fillText('Nice!', w / 2, h * 0.48)
      }
    },
    finished: () => over,
    score: () => points,
  }
}
