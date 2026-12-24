import { DEMO_SECONDS, GAME_GOAL, ROUND_SECONDS, drawHand, freshTrio, handAt, hitBubble, paintLetter, type Bubble } from './letter-play.ts'
import { fishGlyphNudge } from '../overworld/fishLetter.ts'
import type { RewardPoint, RewardRound, RewardSetup } from './types.ts'

/**
 * Fish carry letter tags. The child catches the spoken letter, then the fish
 * is let go with a splash. The fish is not a target and is not hurt.
 */
export function createFishing(setup: RewardSetup): RewardRound {
  let t = 0
  let points = 0
  let over = false
  let trial = 0
  let demoLeft = setup.demo ? DEMO_SECONDS : 0
  let flash = ''
  let flashT = 0
  let release = 0
  let splash = 0
  let fish: Bubble[] = []
  let target = 'A'
  let spoken = false
  let escape: { letter: string; t: number; x: number; y: number; dir: number } | null = null
  let width = 800
  const THRASH = 0.5
  const FLEE = 0.42

  const next = (intro: boolean) => {
    const pick = freshTrio(setup)
    target = pick.target
    fish = pick.options.map((letter, index) => ({ letter, x: 0, y: 0, r: 36, wobble: index * 1.7 }))
    spoken = false
    trial += 1
    setup.speak(target, intro && trial === 1)
    spoken = true
  }
  next(true)

  return {
    id: 'fishing',
    update(dt) {
      if (over) return
      t += dt
      if (demoLeft > 0) demoLeft = Math.max(0, demoLeft - dt)
      if (flashT > 0) flashT = Math.max(0, flashT - dt)
      if (release > 0) {
        release = Math.max(0, release - dt)
        splash = Math.max(0, splash - dt)
        if (release === 0 && points < 4) next(false)
      }
      if (escape) {
        escape.t += dt
        splash = Math.max(splash, 0.2)
        if (escape.t >= THRASH + FLEE) escape = null
      }
      if (points >= 4 || t > ROUND_SECONDS) over = true
    },
    press(point) {
      if (over || demoLeft > 0 || release > 0 || escape) return
      const hit = point ? hitBubble(fish, point) : fish.find((item) => item.letter === target) ?? null
      if (!hit) return
      if (hit.letter !== target) {
        escape = { letter: hit.letter, t: 0, x: hit.x, y: hit.y, dir: hit.x < width * 0.5 ? -1 : 1 }
        splash = THRASH
        flash = 'Almost!'
        flashT = 0.7
        setup.miss?.()
        return
      }
      points += 1
      flash = 'Nice!'
      flashT = 0.6
      setup.hit?.()
      release = 0.7
      splash = 0.7
    },
    guide(): RewardPoint | null {
      const hit = fish.find((item) => item.letter === target)
      return hit ? { x: hit.x, y: hit.y } : null
    },
    stop() {
      over = true
    },
    draw(g, w, h) {
      width = w
      g.fillStyle = '#b7e4f7'
      g.fillRect(0, 0, w, h * 0.42)
      g.fillStyle = '#3f93c8'
      g.fillRect(0, h * 0.42, w, h * 0.58)
      fish.forEach((item, index) => {
        const phase = t * 1.3 + item.wobble
        item.x = w * (0.22 + index * 0.28) + Math.sin(phase) * w * 0.06
        item.y = h * (0.55 + index * 0.12) + (release > 0 && item.letter === target ? (0.7 - release) * h * 0.35 : 0)
        item.r = Math.min(w, h) * 0.07
        let face = Math.cos(phase) >= 0 ? 1 : -1
        let tilt = 0
        if (escape && item.letter === escape.letter) {
          if (escape.t < THRASH) {
            const shake = Math.sin(escape.t * 38) * item.r * 0.35
            item.x = escape.x + shake
            item.y = escape.y + Math.cos(escape.t * 32) * item.r * 0.22
            tilt = Math.sin(escape.t * 28) * 0.45
            face = escape.dir
          } else {
            const u = Math.min(1, (escape.t - THRASH) / FLEE)
            item.x = escape.x + escape.dir * u * w * 0.7
            item.y = escape.y - u * h * 0.08 + Math.sin(u * 18) * 8
            face = escape.dir
            tilt = escape.dir * 0.2
          }
        }
        g.save()
        g.translate(item.x, item.y)
        g.rotate(tilt)
        g.fillStyle = item.letter === target && release > 0 ? '#d7f2ff' : '#f7f1e6'
        g.beginPath()
        g.ellipse(0, 0, item.r * 1.5, item.r, 0, 0, Math.PI * 2)
        g.fill()
        g.beginPath()
        g.moveTo(-face * item.r * 1.3, 0)
        g.lineTo(-face * item.r * 2.1, -item.r * 0.7)
        g.lineTo(-face * item.r * 2.1, item.r * 0.7)
        g.fill()
        paintLetter(g, item.letter, face * item.r * 0.12, fishGlyphNudge(item.letter, item.r), item.r)
        g.restore()
      })
      if (escape && escape.t < THRASH) {
        g.strokeStyle = '#6b3d22'
        g.lineWidth = 3
        g.beginPath()
        g.moveTo(escape.x, 18)
        g.quadraticCurveTo(escape.x + 12, escape.y * 0.45, escape.x, escape.y - 8)
        g.stroke()
      }
      if (splash > 0 || escape) {
        g.strokeStyle = 'rgba(255,255,255,0.9)'
        g.lineWidth = 4
        const hooked = escape ? fish.find((item) => item.letter === escape?.letter) : fish.find((item) => item.letter === target)
        const x = hooked?.x ?? w / 2
        const y = hooked?.y ?? h * 0.6
        const age = escape ? escape.t : 0.7 - splash
        g.beginPath()
        g.arc(x, y, Math.min(58, 12 + age * 70), 0, Math.PI * 2)
        g.stroke()
      }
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
      g.fillText(String(points), 28, 48)
      if (flashT > 0) {
        g.textAlign = 'center'
        g.fillText(flash, w / 2, h * 0.22)
      }
      if (demoLeft > 0) {
        const guide = fish.find((item) => item.letter === target)
        if (guide) {
          const along = 1 - demoLeft / DEMO_SECONDS
          const hand = handAt({ x: guide.x, y: guide.y }, along)
          drawHand(g, hand.x, hand.y, along)
        }
      }
      if (!spoken) spoken = true
    },
    finished: () => over,
    score: () => points,
    goal: () => GAME_GOAL.fishing,
  }
}
