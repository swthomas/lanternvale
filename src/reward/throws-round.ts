import { drawGlyph } from '../glyphs.ts'
import { aimAt, fly, judgeHoop, launch, previewArc, type HoopMark, type ShotCall } from './hoops.ts'
import { drawHand, freshTrio, GAME_GOAL } from './letter-play.ts'
import type { RewardPoint, RewardRound, RewardSetup } from './types.ts'

type BallSpot = { letter: string; fx: number; fy: number; vx: number; vy: number; held: boolean }

const SHOTS = 3

/**
 * Walk to the ball that matches the badge, then aim a real shot.
 * One hoop is the capital, the other is the lowercase. Only the matching hoop counts.
 */
export function createThrows(setup: RewardSetup): RewardRound {
  let t = 0
  let over = false
  let phase: 'pick' | 'aim' | 'flight' | 'pop' | 'done' = 'pick'
  let makes = 0
  let used = 0
  let width = 800
  let height = 600
  let player = { x: 400, y: 480 }
  let balls: BallSpot[] = []
  let target = 'A'
  let targetCase: 'upper' | 'lower' = 'upper'
  let angle = 0
  let power = 0.35
  let charging = false
  let drag: { x: number; y: number } | null = null
  let flight: { x: number; y: number; vx: number; vy: number } | null = null
  let flightSamples: { x: number; y: number; vx: number; vy: number }[] = []
  let call: ShotCall = 'miss'
  let pop = ''
  let popLife = 0
  let demo = setup.demo ? 2.6 : 0
  let intro = true
  let pickCool = 0

  const hoops = (): { upper: HoopMark; lower: HoopMark } => ({
    upper: { id: 'upper', x: width * 0.3, y: height * 0.2, half: Math.min(width, height) * 0.045 },
    lower: { id: 'lower', x: width * 0.7, y: height * 0.2, half: Math.min(width, height) * 0.045 },
  })

  const face = () => (targetCase === 'upper' ? target : target.toLowerCase())
  const wantedHoop = () => (targetCase === 'upper' ? hoops().upper : hoops().lower)

  const layBalls = () => {
    const pick = freshTrio(setup)
    target = pick.target
    targetCase = setup.rng() < 0.5 ? 'upper' : 'lower'
    const letters = pick.options.slice(0, 3)
    if (!letters.includes(target)) letters[0] = target
    balls = letters.map((letter, index) => ({
      letter: targetCase === 'upper' ? letter : letter.toLowerCase(),
      fx: 0.28 + index * 0.22,
      fy: 0.62,
      vx: 0,
      vy: 0,
      held: false,
    }))
    player = { x: width * 0.5, y: height * 0.78 }
    angle = aimAt(player, wantedHoop())
    power = 0.35
    charging = false
    phase = 'pick'
    setup.speak(face(), intro)
    intro = false
  }

  const shoot = () => {
    const speed = launch(angle, power)
    const held = balls.find((ball) => ball.held)
    const from = held ? { x: held.fx * width, y: held.fy * height } : player
    flight = { x: from.x, y: from.y - 20, vx: speed.vx, vy: speed.vy }
    flightSamples = [{ ...flight }]
    phase = 'flight'
    charging = false
  }

  const settle = () => {
    const hoop = wantedHoop()
    const samples = flightSamples.map((sample) => ({ ...sample, vx: 0, vy: sample.vy }))
    call = judgeHoop(samples, hoop)
    used += 1
    if (call === 'swish') {
      makes += 1
      pop = '+1'
      setup.hit?.()
    } else {
      pop = 'Almost!'
      setup.miss?.()
    }
    popLife = 1.15
    phase = 'pop'
    flight = null
  }

  layBalls()

  return {
    id: 'throws',
    drive(ix, iy, dt) {
      if (over || phase === 'flight' || phase === 'pop' || phase === 'done') return
      if (phase === 'pick') {
        player.x = Math.max(width * 0.12, Math.min(width * 0.88, player.x + ix * dt * width * 0.45))
        player.y = Math.max(height * 0.48, Math.min(height * 0.86, player.y + iy * dt * height * 0.4))
        for (const ball of balls) {
          const bx = ball.fx * width
          const by = ball.fy * height
          if (Math.hypot(bx - player.x, by - player.y) > Math.min(width, height) * 0.07) continue
          if (ball.letter === face()) {
            ball.held = true
            phase = 'aim'
            angle = aimAt(player, wantedHoop())
            return
          }
          if (pickCool > 0) continue
          pickCool = 1
          ball.vx = Math.sign(bx - player.x || 1) * 0.55
          ball.vy = -0.3
          setup.wrongPick?.(face())
        }
      } else if (phase === 'aim' && (ix !== 0 || iy !== 0)) {
        angle += ix * dt * 1.4
        angle = Math.max(-1.15, Math.min(1.15, angle))
        if (iy < 0) power = Math.min(1, power + dt * 0.7)
        if (iy > 0) power = Math.max(0.15, power - dt * 0.7)
      }
    },
    space(down) {
      if (over || phase !== 'aim') return
      if (down) charging = true
      else if (charging) shoot()
    },
    pointer(kind, x, y) {
      if (over) return
      if (phase === 'pick' && kind === 'down') {
        player.x = x
        player.y = y
        return
      }
      if (phase !== 'aim') return
      if (kind === 'down') {
        drag = { x, y }
        return
      }
      if (!drag) return
      if (kind === 'move' || kind === 'up') {
        const dx = drag.x - x
        const dy = drag.y - y
        angle = Math.max(-1.15, Math.min(1.15, Math.atan2(dx, dy || 1)))
        power = Math.max(0.15, Math.min(1, Math.hypot(dx, dy) / (height * 0.28)))
      }
      if (kind === 'up') {
        drag = null
        shoot()
      }
    },
    update(dt) {
      if (over) return
      t += dt
      if (demo > 0) demo = Math.max(0, demo - dt)
      if (pickCool > 0) pickCool = Math.max(0, pickCool - dt)
      if (popLife > 0) popLife = Math.max(0, popLife - dt)
      for (const ball of balls) {
        ball.fx += ball.vx * dt
        ball.fy += ball.vy * dt
        ball.vx *= Math.max(0, 1 - dt * 3)
        ball.vy += 0.8 * dt
        if (ball.fy > 0.82) {
          ball.fy = 0.82
          ball.vy *= -0.35
        }
      }
      if (phase === 'aim' && charging) power = Math.min(1, power + dt * 0.55)
      if (phase === 'flight' && flight) {
        flight = {
          x: flight.x + flight.vx * dt,
          y: flight.y + flight.vy * dt,
          vx: flight.vx,
          vy: flight.vy + 980 * dt,
        }
        flightSamples.push({ ...flight })
        if (flight.y > height * 0.92 || flightSamples.length > 220) settle()
      }
      if (phase === 'pop' && popLife <= 0) {
        if (used >= SHOTS) {
          phase = 'done'
          pop = `${makes} of ${SHOTS}`
          popLife = 1.7
          return
        }
        layBalls()
      }
      if (phase === 'done' && popLife <= 0) over = true
    },
    press() {
      if (phase === 'aim') shoot()
    },
    guide(): RewardPoint | null {
      const ball = balls.find((item) => item.letter === face())
      return ball ? { x: ball.fx * width, y: ball.fy * height } : null
    },
    stop() {
      over = true
    },
    draw(g, w, h) {
      width = w
      height = h
      if (balls.length === 0) return
      g.fillStyle = '#d8b07a'
      g.fillRect(0, 0, w, h)
      g.strokeStyle = '#f4efe4'
      g.lineWidth = 4
      g.strokeRect(w * 0.08, h * 0.12, w * 0.84, h * 0.76)
      const pair = hoops()
      for (const hoop of [pair.upper, pair.lower]) {
        const label = hoop.id === 'upper' ? target : target.toLowerCase()
        g.fillStyle = '#fffaf0'
        g.fillRect(hoop.x - 8, hoop.y - h * 0.12, 16, h * 0.12)
        g.strokeStyle = '#e0703a'
        g.lineWidth = 8
        g.beginPath()
        g.arc(hoop.x, hoop.y, hoop.half, 0, Math.PI)
        g.stroke()
        g.fillStyle = '#24312b'
        drawGlyph(g, label, hoop.x, hoop.y - hoop.half - 28, hoop.half * 1.4)
      }
      g.fillStyle = '#fffaf0'
      g.beginPath()
      g.arc(w / 2, 54, 36, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#24312b'
      drawGlyph(g, face(), w / 2, 54, 40)
      for (let i = 0; i < SHOTS; i++) {
        g.beginPath()
        g.arc(56, h * 0.22 + i * 28, 9, 0, Math.PI * 2)
        g.fillStyle = i < used ? (i < makes ? '#3e6b4f' : '#c4b8a4') : '#fffaf0'
        g.fill()
        g.strokeStyle = '#24312b'
        g.lineWidth = 2
        g.stroke()
      }
      for (const ball of balls) {
        if (ball.held) continue
        const bx = ball.fx * w
        const by = ball.fy * h
        const fill = g.createRadialGradient(bx - 8, by - 8, 2, bx, by, 28)
        fill.addColorStop(0, '#ffd7b0')
        fill.addColorStop(1, '#e07a3d')
        g.fillStyle = fill
        g.beginPath()
        g.arc(bx, by, 28, 0, Math.PI * 2)
        g.fill()
        g.fillStyle = '#fffaf0'
        drawGlyph(g, ball.letter, bx, by, 26)
      }
      const held = balls.find((ball) => ball.held)
      g.fillStyle = '#3e6b4f'
      g.beginPath()
      g.arc(player.x, player.y, 22, 0, Math.PI * 2)
      g.fill()
      if (held && phase === 'aim') {
        g.fillStyle = '#e07a3d'
        g.beginPath()
        g.arc(player.x, player.y - 36, 18, 0, Math.PI * 2)
        g.fill()
        g.fillStyle = '#fffaf0'
        drawGlyph(g, held.letter, player.x, player.y - 36, 18)
      }
      if (flight) {
        g.fillStyle = '#e07a3d'
        g.beginPath()
        g.arc(flight.x, flight.y, 16, 0, Math.PI * 2)
        g.fill()
      }
      if (phase === 'aim') {
        const ghost = fly(player, angle, power, height * 0.95)
        g.fillStyle = '#24312b'
        for (const dot of previewArc(ghost, 5)) {
          g.beginPath()
          g.arc(dot.x, dot.y, 3, 0, Math.PI * 2)
          g.fill()
        }
        g.fillStyle = '#fffaf0'
        g.fillRect(w * 0.5 - 60, h - 36, 120, 12)
        g.fillStyle = '#e0703a'
        g.fillRect(w * 0.5 - 60, h - 36, 120 * power, 12)
      }
      if (pop && popLife > 0) {
        g.fillStyle = call === 'swish' ? '#3e6b4f' : '#24312b'
        g.font = '700 42px Palatino, serif'
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText(pop, w / 2, h * 0.4)
      }
      if (demo > 0 && phase === 'pick') {
        const ball = balls.find((item) => item.letter === face())
        if (ball) drawHand(g, ball.fx * w + 30, ball.fy * h + 20, 1 - demo / 2.6)
      }
      if (phase === 'done') {
        g.fillStyle = 'rgba(255,250,240,0.92)'
        g.fillRect(w * 0.2, h * 0.3, w * 0.6, h * 0.28)
        g.fillStyle = '#24312b'
        g.font = '700 36px Palatino, serif'
        g.textAlign = 'center'
        g.fillText(`${makes} of ${SHOTS}`, w / 2, h * 0.44)
      }
    },
    finished: () => over,
    score: () => makes,
    goal: () => GAME_GOAL.throws,
  }
}
