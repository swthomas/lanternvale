import { DEMO_SECONDS, GAME_GOAL, ROUND_SECONDS, drawHand, freshTrio, handAt, hitBubble, paintLetter, type Bubble } from './letter-play.ts'
import type { RewardPoint, RewardRound, RewardSetup } from './types.ts'

const COLORS = ['#e07090', '#f0a020', '#7ec8e8']

/**
 * Balloons with letters float up. The voice says one letter. Pop that balloon.
 * Boards and pumpkins are not used here. Nothing alive is a target.
 */
export function createTargets(setup: RewardSetup): RewardRound {
  let t = 0
  let points = 0
  let over = false
  let trial = 0
  let demoLeft = setup.demo ? DEMO_SECONDS : 0
  let flash = ''
  let flashT = 0
  let burst: { x: number; y: number; t: number } | null = null
  let bubbles: Bubble[] = []
  let target = 'A'
  let spoken = false

  const lay = (w: number, h: number) => {
    const rise = (t * h * 0.08) % (h * 0.7)
    bubbles = bubbles.map((bubble, index) => ({
      ...bubble,
      x: w * (0.22 + index * 0.28),
      y: h * 0.78 - rise - index * 18,
      r: Math.min(w, h) * 0.09,
    }))
    for (const bubble of bubbles) {
      if (bubble.y < h * 0.16) bubble.y += h * 0.62
    }
  }

  const next = (intro: boolean) => {
    const pick = freshTrio(setup)
    target = pick.target
    bubbles = pick.options.map((letter) => ({ letter, x: 0, y: 0, r: 40, wobble: 0 }))
    spoken = false
    trial += 1
    if (intro || trial > 1) {
      setup.speak(target, intro && trial === 1)
      spoken = true
    }
  }
  next(true)

  return {
    id: 'targets',
    update(dt) {
      if (over) return
      t += dt
      if (demoLeft > 0) demoLeft = Math.max(0, demoLeft - dt)
      if (flashT > 0) flashT = Math.max(0, flashT - dt)
      if (burst) {
        burst.t += dt
        if (burst.t > 0.45) burst = null
      }
      for (const bubble of bubbles) if (bubble.wobble > 0) bubble.wobble = Math.max(0, bubble.wobble - dt)
      if (points >= 4 || t > ROUND_SECONDS) over = true
    },
    press(point) {
      if (over || demoLeft > 0) return
      const hit = point ? hitBubble(bubbles, point) : bubbles.find((bubble) => bubble.letter === target) ?? null
      if (!hit) return
      if (hit.letter === target) {
        points += 1
        flash = 'Nice!'
        flashT = 0.6
        burst = { x: hit.x, y: hit.y, t: 0 }
        setup.hit?.()
        next(false)
        return
      }
      hit.wobble = 0.35
      flash = 'Almost!'
      flashT = 0.6
      setup.miss?.()
    },
    guide(): RewardPoint | null {
      const hit = bubbles.find((bubble) => bubble.letter === target)
      return hit ? { x: hit.x, y: hit.y } : null
    },
    stop() {
      over = true
    },
    draw(g, w, h) {
      lay(w, h)
      if (!spoken) {
        setup.speak(target, trial === 1)
        spoken = true
      }
      g.fillStyle = '#d7f2ff'
      g.fillRect(0, 0, w, h)
      bubbles.forEach((bubble, index) => {
        const wob = bubble.wobble > 0 ? Math.sin(t * 30) * 8 : 0
        const fill = g.createRadialGradient(bubble.x + wob - bubble.r * 0.3, bubble.y - bubble.r * 0.3, 4, bubble.x + wob, bubble.y, bubble.r)
        fill.addColorStop(0, '#fff6ea')
        fill.addColorStop(1, COLORS[index % COLORS.length])
        g.fillStyle = fill
        g.beginPath()
        g.ellipse(bubble.x + wob, bubble.y, bubble.r, bubble.r * 1.15, 0, 0, Math.PI * 2)
        g.fill()
        g.strokeStyle = 'rgba(255,255,255,0.85)'
        g.lineWidth = 3
        g.stroke()
        paintLetter(g, bubble.letter, bubble.x + wob, bubble.y, bubble.r)
        g.strokeStyle = '#24312b'
        g.beginPath()
        g.moveTo(bubble.x + wob, bubble.y + bubble.r)
        g.lineTo(bubble.x + wob, bubble.y + bubble.r + 18)
        g.stroke()
      })
      g.fillStyle = '#fff6e0'
      g.strokeStyle = '#6b3d22'
      g.lineWidth = 3
      g.beginPath()
      g.roundRect(w / 2 - 170, 12, 340, 44, 14)
      g.fill()
      g.stroke()
      g.fillStyle = '#4a2810'
      g.font = '700 18px "Trebuchet MS", sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText('Listen and find the letter!', w / 2, 34)
      g.fillStyle = '#24312b'
      g.font = '700 32px Palatino, "Times New Roman", serif'
      g.textAlign = 'left'
      g.textBaseline = 'alphabetic'
      g.fillText(String(points), 28, 48)
      if (burst) {
        const colors = ['#e25b4a', '#f0a020', '#3e8f6a', '#4d7fd6', '#c45bb0']
        for (let i = 0; i < 10; i++) {
          const ang = (i / 10) * Math.PI * 2
          const dist = 12 + burst.t * 70
          g.fillStyle = colors[i % colors.length]!
          g.globalAlpha = Math.max(0, 1 - burst.t / 0.45)
          g.beginPath()
          g.arc(burst.x + Math.cos(ang) * dist, burst.y + Math.sin(ang) * dist, 4, 0, Math.PI * 2)
          g.fill()
        }
        g.globalAlpha = 1
      }
      if (flashT > 0) {
        g.textAlign = 'center'
        g.fillText(flash, w / 2, h * 0.2)
      }
      if (demoLeft > 0) {
        const guide = bubbles.find((bubble) => bubble.letter === target)
        if (guide) {
          const along = 1 - demoLeft / DEMO_SECONDS
          const hand = handAt(guide, along)
          drawHand(g, hand.x, hand.y, along)
        }
      }
    },
    finished: () => over,
    score: () => points,
    goal: () => GAME_GOAL.targets,
  }
}
