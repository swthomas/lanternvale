import { DEMO_SECONDS, ROUND_SECONDS, drawHand, freshTrio, handAt, hitBubble, paintLetter, type Bubble } from './letter-play.ts'
import type { RewardPoint, RewardRound, RewardSetup } from './types.ts'

/**
 * The hoop shows the letter. Three balls show letters. Tap the spoken one
 * and it goes through the hoop. The ball and the hoop are the only objects.
 */
export function createThrows(setup: RewardSetup): RewardRound {
  let t = 0
  let points = 0
  let over = false
  let trial = 0
  let demoLeft = setup.demo ? DEMO_SECONDS : 0
  let flight = 0
  let balls: Bubble[] = []
  let target = 'A'
  let flying: Bubble | null = null

  const next = (intro: boolean) => {
    const pick = freshTrio(setup)
    target = pick.target
    balls = pick.options.map((letter) => ({ letter, x: 0, y: 0, r: 40, wobble: 0 }))
    flying = null
    flight = 0
    trial += 1
    setup.speak(target, intro && trial === 1)
  }
  next(true)

  return {
    id: 'throws',
    update(dt) {
      if (over) return
      t += dt
      if (demoLeft > 0) demoLeft = Math.max(0, demoLeft - dt)
      for (const ball of balls) if (ball.wobble > 0) ball.wobble = Math.max(0, ball.wobble - dt)
      if (flight > 0) {
        flight = Math.max(0, flight - dt)
        if (flight === 0) {
          points += 1
          if (points >= 4) over = true
          else next(false)
        }
      }
      if (t > ROUND_SECONDS && flight === 0) over = true
    },
    press(point) {
      if (over || demoLeft > 0 || flight > 0) return
      const hit = point ? hitBubble(balls, point) : balls.find((ball) => ball.letter === target) ?? null
      if (!hit) return
      if (hit.letter !== target) {
        hit.wobble = 0.4
        return
      }
      flying = hit
      flight = 0.75
    },
    guide(): RewardPoint | null {
      const hit = balls.find((ball) => ball.letter === target)
      return hit ? { x: hit.x, y: hit.y } : null
    },
    stop() {
      over = true
    },
    draw(g, w, h) {
      g.fillStyle = '#8fd0a8'
      g.fillRect(0, 0, w, h * 0.62)
      g.fillStyle = '#c4a574'
      g.fillRect(0, h * 0.62, w, h * 0.38)
      const hoopX = w * 0.5
      const hoopY = h * 0.28
      g.strokeStyle = '#e0703a'
      g.lineWidth = 8
      g.beginPath()
      g.arc(hoopX, hoopY, Math.min(w, h) * 0.08, 0, Math.PI)
      g.stroke()
      g.fillStyle = '#fffaf0'
      g.beginPath()
      g.arc(hoopX, hoopY - Math.min(w, h) * 0.12, Math.min(w, h) * 0.07, 0, Math.PI * 2)
      g.fill()
      paintLetter(g, target, hoopX, hoopY - Math.min(w, h) * 0.12, Math.min(w, h) * 0.08)
      balls.forEach((ball, index) => {
        ball.x = w * (0.22 + index * 0.28)
        ball.y = h * 0.78
        ball.r = Math.min(w, h) * 0.075
        const gone = flying === ball
        const u = gone ? 1 - flight / 0.75 : 0
        const x = gone ? ball.x + (hoopX - ball.x) * u : ball.x + (ball.wobble > 0 ? Math.sin(t * 32) * 10 : 0)
        const y = gone ? ball.y + (hoopY - ball.y) * u - Math.sin(u * Math.PI) * h * 0.18 : ball.y
        g.fillStyle = '#e07a3d'
        g.beginPath()
        g.arc(x, y, ball.r, 0, Math.PI * 2)
        g.fill()
        g.strokeStyle = '#6b3a1f'
        g.lineWidth = 3
        g.stroke()
        paintLetter(g, ball.letter, x, y, ball.r, '#fffaf0')
      })
      if (demoLeft > 0 && flight === 0) {
        const guide = balls.find((ball) => ball.letter === target)
        if (guide) {
          const along = 1 - demoLeft / DEMO_SECONDS
          const hand = handAt({ x: guide.x, y: guide.y }, along)
          drawHand(g, hand.x, hand.y, along)
        }
      }
    },
    finished: () => over,
    score: () => points,
  }
}
