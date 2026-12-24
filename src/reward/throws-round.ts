import { drawGlyph } from '../glyphs.ts'
import { drawHand, freshTrio, GAME_GOAL } from './letter-play.ts'
import type { RewardPoint, RewardRound, RewardSetup } from './types.ts'

const SHOTS = 3

type HoopSpot = { letter: string; x: number; y: number; r: number }

/**
 * Hear a letter, then tap the hoop with that letter.
 * The ball flies to the tapped hoop. No walking, aiming, or power meter.
 */
export function createThrows(setup: RewardSetup): RewardRound {
  let over = false
  let phase: 'ready' | 'flight' | 'pop' | 'done' = 'ready'
  let makes = 0
  let used = 0
  let width = 800
  let height = 600
  let hoops: HoopSpot[] = []
  let target = 'A'
  let ball = { x: 400, y: 500 }
  let flight: { x: number; y: number; tx: number; ty: number; t: number; hit: boolean } | null = null
  let pop = ''
  let popLife = 0
  let flash: 'yes' | 'no' | '' = ''
  let lastHoop: HoopSpot | null = null
  let lastHit = false
  let demo = setup.demo ? 2.8 : 0
  let intro = true
  let shake = 0

  const lay = () => {
    const pick = freshTrio(setup)
    target = pick.target.toUpperCase()
    const letters = pick.options.slice(0, 3).map((letter) => letter.toUpperCase())
    if (!letters.includes(target)) letters[0] = target
    hoops = letters.map((letter, index) => ({
      letter,
      x: width * (0.22 + index * 0.28),
      y: height * 0.28,
      r: Math.min(width, height) * 0.11,
    }))
    ball = { x: width * 0.5, y: height * 0.78 }
    flight = null
    phase = 'ready'
    flash = ''
    setup.speak(target, intro)
    intro = false
  }

  const hoopAt = (x: number, y: number): HoopSpot | null => {
    let best: HoopSpot | null = null
    let bestD = Infinity
    for (const hoop of hoops) {
      const d = Math.hypot(hoop.x - x, hoop.y - y)
      if (d <= hoop.r * 1.35 && d < bestD) {
        best = hoop
        bestD = d
      }
    }
    return best
  }

  const shoot = (hoop: HoopSpot) => {
    if (phase !== 'ready') return
    lastHoop = hoop
    flight = { x: ball.x, y: ball.y, tx: hoop.x, ty: hoop.y + hoop.r * 0.15, t: 0, hit: hoop.letter === target }
    phase = 'flight'
  }

  const settle = () => {
    if (!flight) return
    used += 1
    lastHit = flight.hit
    if (flight.hit) {
      makes += 1
      pop = 'Yes!'
      flash = 'yes'
      setup.hit?.()
    } else {
      pop = 'Almost!'
      flash = 'no'
      shake = 0.45
      setup.miss?.()
    }
    popLife = 1.05
    phase = 'pop'
    flight = null
  }

  lay()

  return {
    id: 'throws',
    pointer(kind, x, y) {
      if (over || phase !== 'ready' || kind !== 'down') return
      const hoop = hoopAt(x, y)
      if (hoop) shoot(hoop)
    },
    update(dt) {
      if (over) return
      if (demo > 0) demo = Math.max(0, demo - dt)
      if (popLife > 0) popLife = Math.max(0, popLife - dt)
      if (shake > 0) shake = Math.max(0, shake - dt)
      if (phase === 'flight' && flight) {
        flight.t = Math.min(1, flight.t + dt / 0.48)
        const u = flight.t
        const arc = Math.sin(u * Math.PI) * height * 0.22
        flight.x = ball.x + (flight.tx - ball.x) * u
        flight.y = ball.y + (flight.ty - ball.y) * u - arc
        if (flight.t >= 1) settle()
      }
      if (phase === 'pop' && popLife <= 0) {
        if (used >= SHOTS) {
          phase = 'done'
          pop = `${makes} of ${SHOTS}`
          popLife = 1.6
          return
        }
        lay()
      }
      if (phase === 'done' && popLife <= 0) over = true
    },
    press(point) {
      if (over || phase !== 'ready') return
      const hoop = point ? hoopAt(point.x, point.y) : hoops.find((item) => item.letter === target) ?? null
      if (hoop) shoot(hoop)
    },
    guide(): RewardPoint | null {
      const hoop = hoops.find((item) => item.letter === target)
      return hoop ? { x: hoop.x, y: hoop.y } : null
    },
    need() {
      return {
        target,
        hoops: hoops.map((hoop) => ({ letter: hoop.letter, x: hoop.x, y: hoop.y, r: hoop.r })),
        phase,
        score: makes,
        done: phase === 'done' || over,
      }
    },
    stop() {
      over = true
    },
    draw(g, w, h) {
      width = w
      height = h
      if (hoops.length === 0) lay()
      else {
        hoops = hoops.map((hoop, index) => ({
          ...hoop,
          x: w * (0.22 + index * 0.28),
          y: h * 0.28,
          r: Math.min(w, h) * 0.11,
        }))
        if (phase === 'ready') ball = { x: w * 0.5, y: h * 0.78 }
      }
      g.fillStyle = '#7eb7d6'
      g.fillRect(0, 0, w, h)
      g.fillStyle = '#d8b07a'
      g.fillRect(0, h * 0.62, w, h * 0.38)
      g.strokeStyle = '#f4efe4'
      g.lineWidth = 5
      g.strokeRect(w * 0.06, h * 0.1, w * 0.88, h * 0.8)
      g.fillStyle = '#fffaf0'
      g.beginPath()
      g.arc(w / 2, 52, 38, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#24312b'
      g.font = '700 18px "Trebuchet MS", sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText('Listen', w / 2, 52)
      g.font = '700 22px "Trebuchet MS", sans-serif'
      g.fillText('Tap the hoop', w / 2, h * 0.12)
      for (let i = 0; i < SHOTS; i++) {
        g.beginPath()
        g.arc(48, h * 0.22 + i * 30, 10, 0, Math.PI * 2)
        g.fillStyle = i < used ? (i < makes ? '#3e6b4f' : '#c4b8a4') : '#fffaf0'
        g.fill()
        g.strokeStyle = '#24312b'
        g.lineWidth = 2
        g.stroke()
      }
      for (const hoop of hoops) {
        const wobble = shake > 0 && flash === 'no' ? Math.sin(shake * 40) * 6 : 0
        g.fillStyle = '#fffaf0'
        g.fillRect(hoop.x - 10 + wobble, hoop.y - h * 0.16, 20, h * 0.16)
        g.strokeStyle = flash === 'yes' && hoop.letter === target ? '#2f8a4e' : '#e0703a'
        g.lineWidth = 10
        g.beginPath()
        g.arc(hoop.x + wobble, hoop.y, hoop.r * 0.72, 0, Math.PI)
        g.stroke()
        const swish = flash === 'yes' && lastHit && lastHoop?.letter === hoop.letter ? Math.sin((1.05 - popLife) * 14) * 10 : 0
        g.strokeStyle = '#f4efe4'
        g.lineWidth = 2
        for (let n = -2; n <= 2; n++) {
          g.beginPath()
          g.moveTo(hoop.x + n * hoop.r * 0.22 + wobble, hoop.y)
          g.quadraticCurveTo(hoop.x + n * hoop.r * 0.18 + swish + wobble, hoop.y + hoop.r * 0.38, hoop.x + n * 4 + swish * 0.4 + wobble, hoop.y + hoop.r * 0.62)
          g.stroke()
        }
        g.fillStyle = '#fff6e0'
        g.strokeStyle = '#6b3d22'
        g.lineWidth = 4
        g.beginPath()
        g.roundRect(hoop.x - hoop.r * 0.7 + wobble, hoop.y + hoop.r * 0.15, hoop.r * 1.4, hoop.r * 0.95, 16)
        g.fill()
        g.stroke()
        g.fillStyle = '#24312b'
        drawGlyph(g, hoop.letter, hoop.x + wobble, hoop.y + hoop.r * 0.62, hoop.r * 0.7)
      }
      let shown = flight ?? ball
      if (!flight && phase === 'pop' && lastHoop) {
        const u = Math.min(1, 1.05 - popLife)
        if (lastHit) shown = { x: lastHoop.x, y: lastHoop.y + u * lastHoop.r * 0.7 }
        else shown = { x: lastHoop.x + u * 46, y: lastHoop.y - Math.sin(u * Math.PI) * 36 + u * 28 }
      }
      const fill = g.createRadialGradient(shown.x - 8, shown.y - 8, 2, shown.x, shown.y, 26)
      fill.addColorStop(0, '#ffd7b0')
      fill.addColorStop(1, '#e07a3d')
      g.fillStyle = fill
      g.beginPath()
      g.arc(shown.x, shown.y, 26, 0, Math.PI * 2)
      g.fill()
      if (pop && popLife > 0) {
        g.fillStyle = flash === 'yes' ? '#1f6b3a' : '#24312b'
        g.font = '700 48px Palatino, serif'
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText(pop, w / 2, h * 0.5)
      }
      if (demo > 0 && phase === 'ready') {
        const hoop = hoops.find((item) => item.letter === target)
        if (hoop) drawHand(g, hoop.x + 36, hoop.y + 28, 1 - demo / 2.8)
      }
      if (phase === 'done') {
        g.fillStyle = 'rgba(255,250,240,0.94)'
        g.fillRect(w * 0.2, h * 0.34, w * 0.6, h * 0.26)
        g.fillStyle = '#24312b'
        g.font = '700 36px Palatino, serif'
        g.textAlign = 'center'
        g.fillText(`${makes} of ${SHOTS}`, w / 2, h * 0.47)
      }
    },
    finished: () => over,
    score: () => makes,
    goal: () => GAME_GOAL.throws,
  }
}
