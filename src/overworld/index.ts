import { letterOf, letterUnderfoot, meadowOpen, MEADOW_AT, newAlpha, tickAlpha, touchAlpha, knownLetters, type Alpha } from '../alphabet.ts'
import { bounceVector, coinsToShow, guideCoins, KNOCK_SPEED, KNOCK_TIME, loseCoins } from '../guide.ts'
import { drawGlyph } from '../glyphs'
import type { WorldSave } from '../mastery'
import { buildMap, HUNT_CELLS, HUNT_STAND, isSolidCell, TILE, type OverMap, type SpotId } from './map'
import { heroSource, rewardStandOff } from './heroSheet'
import { followCamera, clampCamera, findPath, newBody, step, type Body } from './physics'
import { dwell, newProgress, spotNear, spotUnderfoot, takeCoins, DWELL_SECONDS, type Progress } from './rules'
import { Sfx } from './sfx'
import { createReward, type RewardId, type RewardRound } from '../reward/registry'

export type AlphabetEvent = {
  kind: 'correct' | 'wrong' | 'hint' | 'done'
  letter: string
  need: string
  found: number
  finished: boolean
  reward: boolean
}

export type Hero = 'boy' | 'girl'

type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number }

const KEY_MAP: Record<string, 'left' | 'right' | 'up' | 'down' | 'act'> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  Space: 'act',
  Enter: 'act',
  KeyE: 'act',
}

// Ninja Adventure walk sheets: 4 frames across, rows down, left, right, up. Each frame is 16×16.
const STICKERS = ['lantern', 'spark', 'meadow']

function loadImage(src: string): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const copy = document.createElement('canvas')
      copy.width = img.width
      copy.height = img.height
      const g = copy.getContext('2d')
      if (!g) {
        reject(new Error(`Could not copy ${src}`))
        return
      }
      g.drawImage(img, 0, 0)
      resolve(copy)
    }
    img.onerror = () => reject(new Error(`Could not load ${src}`))
    img.src = src
  })
}

type HuntStone = { x: number; y: number; index: number; glyph: string; wobble: number }

export class Overworld {
  readonly map: OverMap = buildMap()
  readonly progress: Progress = newProgress()
  readonly sfx = new Sfx()
  body: Body
  onOpen: ((id: SpotId) => void) | null = null
  onHuntChoice: ((index: number) => void) | null = null
  onThrowsDone: (() => void) | null = null
  onAlphabet: ((event: AlphabetEvent) => void) | null = null
  onSpeak: ((letter: string, intro: boolean, game: RewardId) => void) | null = null
  onPurse: (() => void) | null = null
  onAlmost: (() => void) | null = null
  onWrongPick: ((wanted: string) => void) | null = null
  foundCoins: string[] = []
  stickers: string[] = []
  rewardsClaimed = 0
  purse = 0
  matchCorrect = 0
  shotsLeft = 0
  lastScore = 0
  lastGoal = 3
  demos: string[] = []

  private readonly canvas: HTMLCanvasElement
  private readonly g: CanvasRenderingContext2D
  private tiles!: CanvasImageSource
  private heroSheets!: { boy: CanvasImageSource; girl: CanvasImageSource }
  private hero: Hero = 'boy'
  private cam = { x: 0, y: 0 }
  private keys = { left: false, right: false, up: false, down: false }
  private pad = { x: 0, y: 0 }
  private path: { x: number; y: number }[] = []
  private particles: Particle[] = []
  private running = false
  private last = 0
  private t = 0
  private devW = 0
  private devH = 0
  private tilePx = 64
  private dw: { id: SpotId | null; t: number } = { id: null, t: 0 }
  private cool: SpotId | null = null
  private toastText = ''
  private toastUntil = 0
  private stepClock = 0
  private bumped = false
  private readonly reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  private readonly ro = () => this.resize()
  private mode: 'roam' | 'hunt' | 'throws' = 'roam'
  private hunt: { stones: HuntStone[]; answer: number; correct: number; armed: boolean; pending: number | null; cell: string } | null = null
  private rewardBlock = 0
  private lumi = { x: 20, y: 22 }
  private critters = [
    { x: 16.2, y: 15.4, vx: 0.35, vy: 0.2 },
    { x: 26.4, y: 18.2, vx: -0.28, vy: 0.22 },
  ]
  private round: RewardRound | null = null
  private alpha: Alpha = newAlpha()
  private hop = 0
  private letterShake: Record<string, number> = {}
  private guide: { x: number; y: number }[] = []
  private guideShown = 0
  private guideAge = 0
  private guideLetter = ''
  private guideAnchor = { x: 0, y: 0 }
  private shake = 0
  private knockT = 0
  private knockX = 0
  private knockY = 0
  private lostBits: { x: number; y: number; vx: number; vy: number; life: number }[] = []

  private constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.g = canvas.getContext('2d') as CanvasRenderingContext2D
    this.body = newBody(this.map.spawn.x, this.map.spawn.y)
  }

  static async create(canvas: HTMLCanvasElement, base: string): Promise<Overworld> {
    const o = new Overworld(canvas)
    o.tiles = await loadImage(`${base}art/tiny-town.png`)
    const [boy, girl] = await Promise.all([
      loadImage(`${base}art/hero-boy.png`),
      loadImage(`${base}art/hero-girl.png`),
    ])
    o.heroSheets = { boy, girl }
    void o.sfx.load()
    o.bind()
    o.paintPicker()
    return o
  }

  paintPicker(): void {
    for (const [id, hero] of [
      ['portrait-boy', 'boy'],
      ['portrait-girl', 'girl'],
    ] as const) {
      const canvas = document.getElementById(id) as HTMLCanvasElement | null
      if (!canvas) continue
      const g = canvas.getContext('2d')
      if (!g) continue
      g.imageSmoothingEnabled = false
      g.clearRect(0, 0, canvas.width, canvas.height)
      g.drawImage(this.heroSheets[hero], 0, 0, 16, 16, 8, 4, 48, 48)
    }
  }

  setHero(h: Hero): void {
    this.hero = h
  }

  heroName(): Hero {
    return this.hero
  }

  applySave(world: WorldSave): void {
    this.progress.stars = world.stars
    this.progress.lit = { ...world.lit }
    this.foundCoins = world.coins.slice()
    this.stickers = world.stickers.slice()
    this.progress.coins = world.coins.length
    this.alpha = newAlpha(world.alphabet)
    this.rewardsClaimed = world.rewardsClaimed
    this.purse = world.purse
    this.matchCorrect = world.matchCorrect
    this.shotsLeft = world.shotsLeft
    this.demos = world.demos.slice()
    this.progress.lit.letters = Math.max(this.progress.lit.letters, this.alpha.found)
    const fresh = buildMap()
    this.map.coins = fresh.coins.filter((coin) => !this.foundCoins.includes(`${coin.x},${coin.y}`))
    this.map.letters = fresh.letters.map((cell) => ({ ...cell }))
    this.sfx.setMuted(world.muted)
    if (world.hero) this.hero = world.hero
  }

  alphabetFound(): number {
    return this.alpha.found
  }

  targetLetter(): string | null {
    return letterOf(this.alpha.found)
  }

  private meadowReady(): boolean {
    return meadowOpen(this.alpha.found)
  }

  show(returnTo: SpotId | null = null): void {
    this.canvas.hidden = false
    this.canvas.style.display = 'block'
    if (returnTo) {
      const s = this.map.spots.find((x) => x.id === returnTo)
      if (s) {
        this.body.x = s.x + 0.5
        this.body.y = s.y + 1.5
        this.body.vx = 0
        this.body.vy = 0
        this.body.facing = 'down'
        this.cool = returnTo
      }
    }
    this.path = []
    this.dw = { id: null, t: 0 }
    this.resize()
    this.cam.x = this.body.x
    this.cam.y = this.body.y
    this.clamp()
    if (!this.running) {
      this.running = true
      this.last = performance.now()
      requestAnimationFrame((n) => this.frame(n))
    }
    window.addEventListener('resize', this.ro)
  }

  hide(): void {
    this.running = false
    this.canvas.hidden = true
    this.canvas.style.display = 'none'
    window.removeEventListener('resize', this.ro)
    this.keys = { left: false, right: false, up: false, down: false }
  }

  /** A stop was finished: light its lantern, add a star, celebrate. */
  award(id: SpotId): void {
    this.progress.lit[id] += 1
    this.progress.stars += 1
    const sticker = STICKERS[this.progress.stars - 1]
    if (sticker && !this.stickers.includes(sticker)) this.stickers.push(sticker)
    this.burst(this.body.x, this.body.y - 0.8, this.reduced ? 8 : 36, ['#ffd84a', '#ff9bb4', '#8fe3ff', '#b6f08a'])
    this.sfx.chime()
    this.toast('A lantern lit up!')
  }

  resetProgress(): void {
    this.progress.coins = 0
    this.progress.stars = 0
    this.progress.lit = { letters: 0, numbers: 0, reward: 0, hunt: 0 }
    this.foundCoins = []
    this.stickers = []
    this.alpha = newAlpha()
    this.rewardsClaimed = 0
    this.purse = 0
    this.matchCorrect = 0
    this.shotsLeft = 0
    this.guide = []
    this.demos = []
    this.letterShake = {}
    const fresh = buildMap()
    this.map.coins = fresh.coins
    this.map.letters = fresh.letters.map((cell) => ({ ...cell }))
  }

  toast(text: string, ms = 2200): void {
    this.toastText = text
    this.toastUntil = performance.now() + ms
  }

  setPad(x: number, y: number): void {
    this.pad = { x, y }
    this.path = []
  }

  debug() {
    return {
      x: this.body.x,
      y: this.body.y,
      vx: this.body.vx,
      vy: this.body.vy,
      facing: this.body.facing,
      coins: this.progress.coins,
      alphabet: this.alpha.found,
      hint: this.alpha.hint,
      rewardsClaimed: this.rewardsClaimed,
      purse: this.purse,
      shotsLeft: this.shotsLeft,
      stars: this.progress.stars,
      lit: { ...this.progress.lit },
      camX: this.cam.x,
      camY: this.cam.y,
      running: this.running,
      pathLen: this.path.length,
      coinSounds: this.sfx.coinPlays,
      stickers: this.stickers.slice(),
      mode: this.mode,
      hunt: this.hunt
        ? {
            answer: this.hunt.answer,
            correct: this.hunt.correct,
            stones: this.hunt.stones.map((stone) => ({ x: stone.x, y: stone.y, index: stone.index, glyph: stone.glyph })),
          }
        : null,
      throws: this.round ? { score: this.round.score(), id: this.round.id } : null,
      particles: this.particles.length,
    }
  }

  screenOf(x: number, y: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect()
    return {
      x: rect.left + (this.screenX(x) / this.devW) * rect.width,
      y: rect.top + (this.screenY(y) / this.devH) * rect.height,
    }
  }

  startHunt(glyphs: string[], answer: number): void {
    const carried = this.hunt?.correct ?? 0
    this.mode = 'hunt'
    this.path = []
    this.hunt = {
      answer,
      correct: carried,
      armed: true,
      pending: null,
      cell: '',
      stones: HUNT_CELLS.map((cell, index) => ({
        x: cell.x,
        y: cell.y,
        index,
        glyph: glyphs[index] ?? '?',
        wobble: 0,
      })),
    }
    this.body.x = HUNT_STAND.x
    this.body.y = HUNT_STAND.y
    this.body.vx = 0
    this.body.vy = 0
    this.body.facing = 'up'
  }

  endHunt(): void {
    this.mode = 'roam'
    this.hunt = null
    const spot = this.map.spots.find((item) => item.id === 'hunt')
    if (spot) {
      this.body.x = spot.x + 0.5
      this.body.y = spot.y + 1.6
      this.body.facing = 'down'
      this.cool = 'hunt'
    }
  }

  noteHunt(index: number, ok: boolean): void {
    if (!this.hunt) return
    const stone = this.hunt.stones.find((item) => item.index === index)
    if (stone) stone.wobble = ok ? 0 : 0.45
    if (ok) {
      this.hunt.correct += 1
      this.burst(stone ? stone.x + 0.5 : this.body.x, stone ? stone.y + 0.2 : this.body.y, 16, ['#ffe27a', '#fff'])
      this.sfx.chime()
    } else this.sfx.bump()
  }

  private stepHunt(dt: number): void {
    const hunt = this.hunt
    if (!hunt) return
    for (const stone of hunt.stones) if (stone.wobble > 0) stone.wobble = Math.max(0, stone.wobble - dt)
    const cx = Math.floor(this.body.x)
    const cy = Math.floor(this.body.y)
    const stone = hunt.stones.find((item) => item.x === cx && item.y === cy)
    const key = stone ? String(stone.index) : ''
    if (key === hunt.cell) return
    hunt.cell = key
    if (!stone) {
      hunt.armed = true
      return
    }
    hunt.armed = false
    hunt.pending = null
    this.onHuntChoice?.(stone.index)
  }

  /** A step taken while the voice was still talking. */
  keepHunt(index: number): void {
    if (this.hunt) this.hunt.pending = index
  }

  flushHunt(): number | null {
    const hunt = this.hunt
    if (!hunt || hunt.pending == null) return null
    const index = hunt.pending
    hunt.pending = null
    hunt.armed = false
    return index
  }

  /** Meadow round. `throws` is free throws. `targets` and `fishing` use the same plug. */
  startReward(id: RewardId = 'throws'): void {
    if (!this.meadowReady()) {
      const next = this.targetLetter()
      this.toast(next ? `Find ${next} first` : 'Find the letters first')
      return
    }
    this.mode = 'throws'
    this.path = []
    this.keys = { left: false, right: false, up: false, down: false }
    const demo = !this.demos.includes(id)
    if (demo) this.demos.push(id)
    const game = id
    this.round = createReward(id, {
      known: knownLetters(this.alpha.found),
      demo,
      rng: Math.random,
      speak: (letter, intro) => this.onSpeak?.(letter, intro, game),
      hit: () => (game === 'throws' ? this.sfx.swish() : this.sfx.chime()),
      miss: () => {
        this.sfx.bump()
        if (game === 'throws') this.onAlmost?.()
      },
      wrongPick: (wanted) => this.onWrongPick?.(wanted),
    })
  }

  startThrows(): void {
    this.startReward('throws')
  }

  private pressThrow(point: { x: number; y: number } | null): void {
    if (!this.round) return
    const before = this.round.score()
    this.round.press(point ?? this.round.guide())
    if (this.round.score() > before) this.sfx.cheer()
    else this.sfx.swish()
  }

  private stepThrows(dt: number): void {
    if (!this.round) return
    const ix = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0)
    const iy = (this.keys.down ? 1 : 0) - (this.keys.up ? 1 : 0)
    this.round.drive?.(ix, iy, dt)
    this.round.update(dt)
    if (this.round.finished()) this.finishReward()
  }

  finishReward(): void {
    if (this.mode !== 'throws') return
    const id = this.round?.id
    this.lastScore = this.round?.score() ?? 0
    this.lastGoal = this.round?.goal() ?? 3
    if (id && !this.stickers.includes(id)) this.stickers.push(id)
    if (id === 'throws') this.shotsLeft = 0
    this.rewardsClaimed += 1
    this.round?.stop()
    this.mode = 'roam'
    this.round = null
    this.rewardBlock = 1.6
    const spot = this.map.spots.find((item) => item.id === 'reward')
    if (spot) {
      const stand = rewardStandOff(spot)
      this.body.x = stand.x
      this.body.y = stand.y
      this.body.vx = 0
      this.body.vy = 0
      this.body.facing = 'down'
      this.cool = 'reward'
    }
    this.path = []
    this.keys = { left: false, right: false, up: false, down: false }
    this.toast('Nice playing!')
    this.burst(this.body.x, this.body.y - 0.4, 20, ['#ffd84a', '#fff'])
    this.onThrowsDone?.()
  }

  teleport(x: number, y: number): void {
    this.body.x = x
    this.body.y = y
    this.body.vx = 0
    this.body.vy = 0
    this.path = []
  }

  interactNow(): boolean {
    const s = spotNear(this.map, this.body, 1.6)
    if (!s) return false
    this.open(s.id)
    return true
  }

  // ---------------------------------------------------------------- input
  private bind(): void {
    window.addEventListener('keydown', (e) => {
      if (!this.running || e.metaKey || e.ctrlKey || e.altKey) return
      const k = KEY_MAP[e.code]
      if (!k) return
      e.preventDefault()
      this.sfx.unlock()
      if (k === 'act') {
        if (!e.repeat) {
          if (this.mode === 'throws') {
            if (this.round?.space) this.round.space(true)
            else this.pressThrow(null)
          }
          else this.interactNow()
        }
        return
      }
      if (e.code === 'Escape' && this.mode === 'throws') {
        this.finishReward()
        return
      }
      this.keys[k] = true
      if (this.mode === 'throws') return
      this.path = []
    })
    window.addEventListener('keyup', (e) => {
      const k = KEY_MAP[e.code]
      if (k === 'act' && this.mode === 'throws') this.round?.space?.(false)
      if (k && k !== 'act') this.keys[k] = false
    })
    window.addEventListener('blur', () => {
      this.keys = { left: false, right: false, up: false, down: false }
    })
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.running || !e.isPrimary) return
      this.sfx.unlock()
      if (this.mode === 'throws') {
        const rect = this.canvas.getBoundingClientRect()
        const sx = ((e.clientX - rect.left) / rect.width) * this.devW
        const sy = ((e.clientY - rect.top) / rect.height) * this.devH
        if (this.round?.pointer) this.round.pointer('down', sx, sy)
        else this.pressThrow({ x: sx, y: sy })
        const move = (ev: PointerEvent) => {
          const box = this.canvas.getBoundingClientRect()
          const mx = ((ev.clientX - box.left) / box.width) * this.devW
          const my = ((ev.clientY - box.top) / box.height) * this.devH
          this.round?.pointer?.('move', mx, my)
        }
        const up = (ev: PointerEvent) => {
          const box = this.canvas.getBoundingClientRect()
          const mx = ((ev.clientX - box.left) / box.width) * this.devW
          const my = ((ev.clientY - box.top) / box.height) * this.devH
          this.round?.pointer?.('up', mx, my)
          window.removeEventListener('pointermove', move)
          window.removeEventListener('pointerup', up)
        }
        window.addEventListener('pointermove', move)
        window.addEventListener('pointerup', up)
        return
      }
      const rect = this.canvas.getBoundingClientRect()
      const sx = ((e.clientX - rect.left) / rect.width) * this.devW
      const sy = ((e.clientY - rect.top) / rect.height) * this.devH
      const wx = this.cam.x + (sx - this.devW / 2) / this.tilePx
      const wy = this.cam.y + (sy - this.devH / 2) / this.tilePx
      // Tapping a stop (or its bubble) that is close enough opens it.
      const near = spotNear(this.map, this.body, 1.8)
      if (near && Math.hypot(near.x + 0.5 - wx, near.y - 0.5 - wy) < 1.3) {
        this.open(near.id)
        return
      }
      const p = findPath(this.map, this.body, { x: wx, y: wy })
      this.path = p
      this.burst(wx, wy, 6, ['#ffffff'], 0.4)
    })
  }

  /** Stay quiet on this spot until the hero steps off it. */
  stepOff(id: SpotId): void {
    this.cool = id
    this.dw = { id: null, t: 0 }
  }

  private open(id: SpotId): void {
    if (id === 'reward' && this.rewardBlock > 0) return
    this.stepOff(id)
    if (id === 'reward' && !this.meadowReady()) {
      const left = Math.max(0, MEADOW_AT - this.alpha.found)
      this.toast(left > 0 ? `Find ${left} more letters` : 'The meadow is quiet')
      return
    }
    this.sfx.door()
    this.onOpen?.(id)
  }

  // ---------------------------------------------------------------- loop
  private frame(now: number): void {
    if (!this.running) return
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    this.t += dt
    this.update(dt)
    this.draw()
    requestAnimationFrame((n) => this.frame(n))
  }

  /** Public so tests can step the simulation without waiting on animation frames. */
  update(dt: number): void {
    if (this.mode === 'throws' && this.round) {
      this.stepThrows(dt)
      return
    }
    // Input vector: keys, d-pad, or the next waypoint of a tap.
    let ix = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0)
    let iy = (this.keys.down ? 1 : 0) - (this.keys.up ? 1 : 0)
    if (ix === 0 && iy === 0) {
      ix = this.pad.x
      iy = this.pad.y
    }
    if (ix === 0 && iy === 0 && this.path.length) {
      const wp = this.path[0]
      const dx = wp.x - this.body.x
      const dy = wp.y - this.body.y
      const d = Math.hypot(dx, dy)
      const last = this.path.length === 1
      if (d < (last ? 0.12 : 0.22)) this.path.shift()
      else {
        // Ease in to the final point so the hero does not overshoot.
        const k = last ? Math.min(1, d * 2.5) : 1
        ix = (dx / d) * k
        iy = (dy / d) * k
      }
    }
    const before = { x: this.body.x, y: this.body.y }
    if (this.knockT > 0) {
      const speed = KNOCK_SPEED * (this.knockT / KNOCK_TIME)
      this.knockT = Math.max(0, this.knockT - dt)
      const nx = this.body.x + this.knockX * speed * dt
      const ny = this.body.y + this.knockY * speed * dt
      if (!isSolidCell(this.map, Math.floor(nx), Math.floor(this.body.y))) this.body.x = nx
      else this.knockT = 0
      if (this.knockT > 0 && !isSolidCell(this.map, Math.floor(this.body.x), Math.floor(ny))) this.body.y = ny
      else this.knockT = 0
      this.body.vx = this.knockX * speed
      this.body.vy = this.knockY * speed
      this.path = []
    } else step(this.body, this.map, { x: ix, y: iy }, dt)
    const wanted = Math.hypot(ix, iy) > 0.5
    const moved = Math.hypot(this.body.x - before.x, this.body.y - before.y)
    if (wanted && moved < 0.002 && !this.bumped) {
      this.bumped = true
      this.sfx.bump()
    }
    if (!wanted || moved > 0.01) this.bumped = false
    if (this.body.walkClock > 0) {
      this.stepClock += dt
      if (this.stepClock > 0.28) {
        this.stepClock = 0
        this.sfx.step()
      }
    }

    // Alphabet search. Coins are no longer the loop.
    for (const c of takeCoins(this.map.coins, this.body)) {
      const id = `${c.x},${c.y}`
      if (!this.foundCoins.includes(id)) this.foundCoins.push(id)
      this.progress.coins += 1
      this.sfx.coin()
    }
    if (this.mode === 'roam') {
      this.stepAlphabet(dt)
      this.stepGuide(dt)
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt)
    if (this.hop > 0) this.hop = Math.max(0, this.hop - dt)
    for (const key of Object.keys(this.letterShake)) {
      this.letterShake[key] = Math.max(0, this.letterShake[key] - dt)
    }

    if (this.mode === 'hunt') this.stepHunt(dt)

    // Stops: standing on one for a moment opens it. Not during a mini-game.
    if (this.rewardBlock > 0) this.rewardBlock = Math.max(0, this.rewardBlock - dt)
    this.stepCritters(dt)
    this.stepLumi(dt)
    if (this.mode === 'roam') {
      const under = spotUnderfoot(this.map, this.body)
      if (this.cool && under?.id !== this.cool) this.cool = null
      const locked = under?.id === 'reward' && !this.meadowReady()
      const res = dwell(this.dw, under && under.id !== this.cool ? under : null, locked, dt)
      this.dw = { id: res.id, t: res.t }
      if (res.fire) {
        this.dw = { id: null, t: 0 }
        this.open(res.id as SpotId)
      }
    }

    // Particles.
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]
      p.life -= dt
      if (p.life <= 0) {
        this.particles.splice(i, 1)
        continue
      }
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vy += 5 * dt
    }

    // Camera. Reduced motion snaps instead of swaying.
    const vw = this.devW / this.tilePx
    const vh = this.devH / this.tilePx
    const focus = { x: this.body.x, y: this.body.y - 0.3 }
    if (this.reduced) {
      this.cam.x = focus.x
      this.cam.y = focus.y
      clampCamera(this.cam, vw, vh, this.map)
    } else followCamera(this.cam, focus, vw, vh, this.map, dt, 7)
  }

  private stepGuide(dt: number): void {
    const letter = letterOf(this.alpha.found) ?? ''
    if (letter !== this.guideLetter) {
      this.guideLetter = letter
      this.guideAge = 0
      this.guide = []
      this.guideShown = 0
    }
    const cell = letter ? this.map.letters.find((item) => item.letter === letter) : undefined
    if (!cell) return
    const drifted = Math.hypot(this.body.x - this.guideAnchor.x, this.body.y - this.guideAnchor.y) > 4.5
    if (this.guide.length === 0 || drifted) {
      const path = findPath(this.map, this.body, { x: cell.x + 0.5, y: cell.y + 0.5 })
      this.guide = guideCoins(path, 3)
      this.guideAnchor = { x: this.body.x, y: this.body.y }
      if (drifted) this.guideAge = Math.min(this.guideAge, this.guide.length * 0.7)
    }
    this.guideAge += dt
    this.guideShown = coinsToShow(this.guideAge, this.guide.length)
    for (let i = Math.min(this.guideShown, this.guide.length) - 1; i >= 0; i--) {
      const coin = this.guide[i]
      if (Math.hypot(coin.x - this.body.x, coin.y - this.body.y) > 0.55) continue
      this.guide.splice(i, 1)
      this.guideShown = Math.min(this.guideShown, this.guide.length)
      this.purse += 1
      this.sfx.coin()
      this.onPurse?.()
      this.burst(coin.x, coin.y, 8, ['#ffe066', '#fff'])
    }
    for (let i = this.lostBits.length - 1; i >= 0; i--) {
      const bit = this.lostBits[i]
      bit.life -= dt
      bit.x += bit.vx * dt
      bit.y += bit.vy * dt
      bit.vy += 4 * dt
      if (bit.life <= 0) this.lostBits.splice(i, 1)
    }
  }

  private stepAlphabet(dt: number): void {
    const ticked = tickAlpha(this.alpha, dt)
    this.alpha = ticked.state
    if (ticked.hintStarted) {
      const letter = letterOf(this.alpha.found)
      if (letter) {
        this.onAlphabet?.({
          kind: 'hint',
          letter,
          need: letter,
          found: this.alpha.found,
          finished: false,
          reward: false,
        })
      }
    }
    const cell = letterUnderfoot(this.map.letters, this.body.x, this.body.y, this.alpha.found)
    if (!cell) return
    const outcome = touchAlpha(this.alpha, cell.letter)
    if (outcome.kind === 'ignore' || outcome.kind === 'done') return
    this.alpha = outcome.state
    if (outcome.kind === 'wrong') {
      this.letterShake[cell.letter] = 0.45
      const push = bounceVector(this.body.x, this.body.y, cell.x + 0.5, cell.y + 0.5, 1)
      this.knockX = push.vx
      this.knockY = push.vy
      this.knockT = KNOCK_TIME
      this.path = []
      const drop = loseCoins(this.purse)
      this.purse = drop.have
      for (let i = 0; i < drop.lost; i++) {
        const a = (i / Math.max(1, drop.lost)) * Math.PI * 2
        this.lostBits.push({
          x: this.body.x,
          y: this.body.y,
          vx: Math.cos(a) * 2.2,
          vy: -1.6 - i * 0.3,
          life: 0.85,
        })
      }
      this.shake = 0.22
      this.sfx.boing()
      this.onPurse?.()
      this.onAlphabet?.({
        kind: 'wrong',
        letter: outcome.letter,
        need: outcome.need,
        found: this.alpha.found,
        finished: false,
        reward: false,
      })
      return
    }
    this.hop = 0.55
    this.progress.lit.letters = this.alpha.found
    this.burst(cell.x + 0.5, cell.y + 0.4, this.reduced ? 6 : 28, ['#ffd84a', '#fff6c2', '#ff9bb4', '#8fe3ff'])
    this.sfx.chime()
    if (outcome.finished) {
      if (!this.stickers.includes('alphabet')) this.stickers.push('alphabet')
      this.toast('You found every letter!')
      this.sfx.cheer()
    } else if (outcome.reward) {
      this.toast('The meadow is open!')
    }
    this.onAlphabet?.({
      kind: outcome.finished ? 'done' : 'correct',
      letter: outcome.letter,
      need: outcome.need,
      found: this.alpha.found,
      finished: outcome.finished,
      reward: outcome.reward,
    })
  }

  private burst(x: number, y: number, n: number, colors: string[], speed = 1): void {
    if (this.reduced) n = Math.min(4, n)
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2
      const s = (1.5 + Math.random() * 3) * speed
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 2 * speed,
        life: 0.5 + Math.random() * 0.5,
        max: 1,
        color: colors[i % colors.length],
        size: 1 + Math.random() * 1.5,
      })
    }
  }

  // ---------------------------------------------------------------- draw
  private resize(): void {
    const dpr = Math.min(1, window.devicePixelRatio || 1)
    const cssW = this.canvas.clientWidth || window.innerWidth
    const cssH = this.canvas.clientHeight || window.innerHeight
    const cap = cssH > 720 ? 720 / cssH : 1
    const w = Math.max(2, Math.round(cssW * cap * dpr))
    const h = Math.max(2, Math.round(cssH * cap * dpr))
    this.canvas.width = w
    this.canvas.height = h
    this.devW = w
    this.devH = h
    // Integer pixel scale keeps the pixel art crisp. About 13 tiles across.
    const s = Math.max(2, Math.round(w / (TILE * 13)))
    this.tilePx = TILE * s
    this.clamp()
  }

  private clamp(): void {
    clampCamera(this.cam, this.devW / this.tilePx, this.devH / this.tilePx, this.map)
  }

  private tile(idx: number, dx: number, dy: number): void {
    const sx = (idx % 12) * TILE
    const sy = Math.floor(idx / 12) * TILE
    this.g.drawImage(this.tiles, sx, sy, TILE, TILE, Math.round(dx), Math.round(dy), this.tilePx, this.tilePx)
  }

  private screenX(wx: number): number {
    return (wx - this.cam.x) * this.tilePx + this.devW / 2
  }

  private screenY(wy: number): number {
    return (wy - this.cam.y) * this.tilePx + this.devH / 2
  }

  private draw(): void {
    const g = this.g
    if (this.shake > 0) {
      g.save()
      g.translate(Math.sin(this.t * 48) * 7, 0)
    }
    // WebKit in this test stack crashes if pixelated drawImage runs on the village sheet.
    const safari = 'GestureEvent' in window
    g.imageSmoothingEnabled = safari
    g.fillStyle = '#7ec850'
    g.fillRect(0, 0, this.devW, this.devH)
    if ((window as unknown as { __skipDraw?: boolean }).__skipDraw) {
      if (this.shake > 0) g.restore()
      return
    }
    const tp = this.tilePx
    const x0 = Math.max(0, Math.floor(this.cam.x - this.devW / tp / 2) - 1)
    const x1 = Math.min(this.map.w - 1, Math.ceil(this.cam.x + this.devW / tp / 2) + 1)
    const y0 = Math.max(0, Math.floor(this.cam.y - this.devH / tp / 2) - 1)
    const y1 = Math.min(this.map.h - 1, Math.ceil(this.cam.y + this.devH / tp / 2) + 2)

    // Ground layer.
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const idx = this.map.ground[y * this.map.w + x]
        if (idx === 43) this.tile(0, this.screenX(x), this.screenY(y))
        this.tile(idx, this.screenX(x), this.screenY(y))
      }
    for (const d of this.map.decor) {
      if (d.x < x0 || d.x > x1 || d.y < y0 || d.y > y1) continue
      if (d.tile === 2 || d.tile === 29) this.tile(d.tile, this.screenX(d.x), this.screenY(d.y))
    }
    for (const cell of this.map.water) {
      if (cell.x < x0 || cell.x > x1 || cell.y < y0 || cell.y > y1) continue
      g.fillStyle = '#3f93c8'
      g.fillRect(Math.round(this.screenX(cell.x)), Math.round(this.screenY(cell.y)), tp, tp)
      g.fillStyle = 'rgba(255,255,255,0.35)'
      const drift = Math.sin(this.t * 2 + cell.x) * tp * 0.08
      g.fillRect(Math.round(this.screenX(cell.x) + tp * 0.15 + drift), Math.round(this.screenY(cell.y) + tp * 0.28), tp * 0.45, Math.max(2, tp * 0.12))
    }
    this.drawPads()

    // Upright things sorted by their base so the hero walks behind and in front of them.
    type Item = { y: number; draw: () => void }
    const items: Item[] = []
    const inView = (x: number, y: number, pad = 3) => x >= x0 - pad && x <= x1 + pad && y >= y0 - pad && y <= y1 + pad
    for (const t of this.map.trees) {
      if (!inView(t.x, t.y)) continue
      items.push({
        y: t.y + 1,
        draw: () => {
          this.tile(t.kind === 'pine' ? 16 : 15, this.screenX(t.x), this.screenY(t.y))
          this.tile(t.kind === 'pine' ? 4 : 3, this.screenX(t.x), this.screenY(t.y - 1))
        },
      })
    }
    for (const b of this.map.bushes) {
      if (!inView(b.x, b.y)) continue
      items.push({ y: b.y + 1, draw: () => this.tile(5, this.screenX(b.x), this.screenY(b.y)) })
    }
    for (const d of this.map.decor) {
      if (d.tile === 2 || d.tile === 29 || !inView(d.x, d.y)) continue
      items.push({
        y: d.y + 1,
        draw: () => {
          this.tile(d.tile, this.screenX(d.x), this.screenY(d.y))
          if (d.tile === 95 && !this.meadowReady()) {
            g.fillStyle = 'rgba(40,40,60,0.45)'
            g.fillRect(Math.round(this.screenX(d.x)), Math.round(this.screenY(d.y)), tp, tp)
          }
        },
      })
    }
    for (const h of this.map.houses) {
      if (!inView(h.x, h.y)) continue
      items.push({ y: h.y + 3, draw: () => this.drawHouse(h) })
    }
    for (let i = 0; i < this.guideShown && i < this.guide.length; i++) {
      const coin = this.guide[i]
      if (!inView(coin.x, coin.y)) continue
      items.push({
        y: coin.y,
        draw: () => {
          const born = (i + 1) * 0.7
          const fade = Math.min(1, Math.max(0, (this.guideAge - born) / 0.35 + 1))
          g.globalAlpha = fade
          g.fillStyle = '#ffe066'
          g.beginPath()
          g.arc(this.screenX(coin.x), this.screenY(coin.y), tp * 0.16, 0, Math.PI * 2)
          g.fill()
          g.globalAlpha = 1
        },
      })
    }
    for (const bit of this.lostBits) {
      items.push({
        y: bit.y,
        draw: () => {
          g.globalAlpha = Math.max(0, bit.life)
          g.fillStyle = '#ffe066'
          g.beginPath()
          g.arc(this.screenX(bit.x), this.screenY(bit.y), tp * 0.14, 0, Math.PI * 2)
          g.fill()
          g.globalAlpha = 1
        },
      })
    }
    for (const cell of this.map.letters) {
      if (!inView(cell.x, cell.y)) continue
      const index = cell.letter.charCodeAt(0) - 65
      const found = index < this.alpha.found
      items.push({
        y: cell.y + 0.6,
        draw: () => this.drawLetter(cell.letter, cell.x, cell.y, found, tp),
      })
    }
    for (const sign of this.map.signs) {
      if (!inView(sign.x, sign.y)) continue
      items.push({
        y: sign.y + 1,
        draw: () => {
          g.fillStyle = '#6b5344'
          g.fillRect(Math.round(this.screenX(sign.x) + tp * 0.42), Math.round(this.screenY(sign.y) + tp * 0.35), Math.max(3, tp * 0.12), tp * 0.65)
          g.fillStyle = '#f4e2b0'
          g.fillRect(Math.round(this.screenX(sign.x) + tp * 0.18), Math.round(this.screenY(sign.y) + tp * 0.12), tp * 0.64, tp * 0.36)
        },
      })
    }
    const hunt = this.hunt
    if (hunt) {
      for (const stone of hunt.stones) {
        items.push({
          y: stone.y + 0.15,
          draw: () => {
            const wob = stone.wobble > 0 ? Math.sin(this.t * 28) * tp * 0.06 : 0
            const cx = this.screenX(stone.x + 0.5) + wob
            const cy = this.screenY(stone.y + 0.45)
            g.fillStyle = 'rgba(255, 214, 90, 0.45)'
            g.beginPath()
            g.arc(cx, cy, tp * 0.46, 0, 7)
            g.fill()
            g.fillStyle = '#f6e7b2'
            g.beginPath()
            g.arc(cx, cy, tp * 0.3, 0, 7)
            g.fill()
            g.fillStyle = '#24312b'
            drawGlyph(g, stone.glyph, cx, cy, tp * 0.42)
          },
        })
      }
    }
    items.push({ y: this.lumi.y, draw: () => this.drawLumi() })
    for (const critter of this.critters) {
      items.push({ y: critter.y, draw: () => this.drawCritter(critter.x, critter.y) })
    }
    items.push({ y: this.body.y, draw: () => this.drawHero() })
    items.sort((a, b) => a.y - b.y)
    for (const it of items) it.draw()

    // Particles above everything.
    for (const p of this.particles) {
      g.globalAlpha = Math.max(0, Math.min(1, p.life / 0.4))
      g.fillStyle = p.color
      const s = p.size * (tp / 16)
      g.fillRect(Math.round(this.screenX(p.x) - s / 2), Math.round(this.screenY(p.y) - s / 2), Math.ceil(s), Math.ceil(s))
    }
    g.globalAlpha = 1

    this.drawPrompt()
    this.drawHud()
    this.drawHintArrow()
    const round = this.round
    if (this.mode === 'throws' && round) round.draw(g, this.devW, this.devH)
    if (this.shake > 0) g.restore()
  }

  private drawHouse(h: { x: number; y: number; roof: 'red' | 'blue'; spot: SpotId | null }): void {
    const red = h.roof === 'red'
    const rows = red ? [[52, 53, 54], [64, 65, 66], [84, 85, 84]] : [[48, 49, 50], [60, 61, 62], [88, 89, 88]]
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) this.tile(rows[r][c], this.screenX(h.x + c), this.screenY(h.y + r))
    if (h.spot && this.progress.lit[h.spot] > 0) {
      // Lit lanterns glow above the door.
      const n = Math.min(3, this.progress.lit[h.spot])
      const g = this.g
      for (let i = 0; i < n; i++) {
        const cx = this.screenX(h.x + 0.5 + i * 1)
        const cy = this.screenY(h.y + 2.1)
        const pulse = 0.8 + Math.sin(this.t * 3 + i) * 0.2
        const grd = g.createRadialGradient(cx, cy, 0, cx, cy, this.tilePx * 0.9 * pulse)
        grd.addColorStop(0, 'rgba(255,224,120,0.85)')
        grd.addColorStop(1, 'rgba(255,224,120,0)')
        g.fillStyle = grd
        g.fillRect(cx - this.tilePx, cy - this.tilePx, this.tilePx * 2, this.tilePx * 2)
        g.fillStyle = '#ffd84a'
        g.fillRect(Math.round(cx - this.tilePx * 0.1), Math.round(cy - this.tilePx * 0.12), Math.round(this.tilePx * 0.2), Math.round(this.tilePx * 0.26))
      }
    }
  }

  private drawPads(): void {
    const g = this.g
    for (const s of this.map.spots) {
      const cx = this.screenX(s.x + 0.5)
      const cy = this.screenY(s.y + 0.55)
      const pulse = 1 + Math.sin(this.t * 3) * 0.06
      const locked = s.id === 'reward' && !this.meadowReady()
      g.fillStyle = locked ? 'rgba(150,150,170,0.55)' : 'rgba(255,214,90,0.6)'
      g.beginPath()
      g.arc(cx, cy, this.tilePx * 0.38 * pulse, 0, 7)
      g.fill()
      g.strokeStyle = locked ? 'rgba(110,110,130,0.9)' : 'rgba(255,255,255,0.95)'
      g.lineWidth = Math.max(2, this.tilePx / 24)
      g.stroke()
      if (this.dw.id === s.id && this.dw.t > 0) {
        g.strokeStyle = '#3e6b4f'
        g.lineWidth = Math.max(4, this.tilePx / 10)
        g.beginPath()
        g.arc(cx, cy, this.tilePx * 0.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, this.dw.t / DWELL_SECONDS))
        g.stroke()
      }
    }
  }

  private stepCritters(dt: number): void {
    if (this.mode !== 'roam') return
    for (const critter of this.critters) {
      const nx = critter.x + critter.vx * dt
      const ny = critter.y + critter.vy * dt
      if (isSolidCell(this.map, Math.floor(nx), Math.floor(critter.y))) critter.vx *= -1
      else critter.x = nx
      if (isSolidCell(this.map, Math.floor(critter.x), Math.floor(ny))) critter.vy *= -1
      else critter.y = ny
    }
  }

  private stepLumi(dt: number): void {
    const goal = this.errandPoint()
    const k = 1 - Math.exp(-3.5 * dt)
    this.lumi.x += (goal.x - this.lumi.x) * k
    this.lumi.y += (goal.y - this.lumi.y) * k
  }

  private errandPoint(): { x: number; y: number } {
    if (this.alpha.hint) {
      const letter = letterOf(this.alpha.found)
      const cell = letter ? this.map.letters.find((item) => item.letter === letter) : undefined
      if (cell) return { x: cell.x + 0.5, y: cell.y - 0.2 }
    }
    return { x: this.body.x - 0.55, y: this.body.y - 0.9 }
  }

  private drawLumi(): void {
    const g = this.g
    const x = this.screenX(this.lumi.x)
    const y = this.screenY(this.lumi.y + Math.sin(this.t * 4) * 0.08)
    g.fillStyle = 'rgba(255, 214, 90, 0.35)'
    g.beginPath()
    g.arc(x, y, this.tilePx * 0.28, 0, 7)
    g.fill()
    g.fillStyle = '#fff6c2'
    g.beginPath()
    g.arc(x, y, this.tilePx * 0.1, 0, 7)
    g.fill()
  }

  private drawCritter(x: number, y: number): void {
    const g = this.g
    const sx = this.screenX(x)
    const sy = this.screenY(y)
    g.fillStyle = '#f4efe4'
    g.beginPath()
    g.arc(sx, sy, this.tilePx * 0.12, 0, 7)
    g.fill()
    g.fillStyle = '#e7c56a'
    g.beginPath()
    g.arc(sx - 4, sy - 6, 3, 0, 7)
    g.arc(sx + 4, sy - 6, 3, 0, 7)
    g.fill()
  }

  private drawHero(): void {
    const g = this.g
    const s = this.tilePx / TILE
    const frame = this.body.walkClock > 0 ? Math.floor(this.body.walkClock) % 4 : 0
    const src = heroSource(this.body.facing, frame)
    const sx = src.sx
    const sy = src.sy
    const fx = this.screenX(this.body.x)
    const fy = this.screenY(this.body.y)
    g.fillStyle = 'rgba(0,0,0,0.2)'
    g.beginPath()
    g.arc(fx, fy, 5 * s, 0, 7)
    g.fill()
    const bob = this.reduced || this.body.walkClock <= 0 ? 0 : Math.abs(Math.sin((this.body.walkClock * Math.PI) / 2)) * -1 * s
    const hop = this.hop > 0 ? -Math.sin((1 - this.hop / 0.55) * Math.PI) * this.tilePx * 0.45 : 0
    g.drawImage(this.heroSheets[this.hero], sx, sy, 16, 16, Math.round(fx - 8 * s), Math.round(fy - 15 * s + bob + hop), 16 * s, 16 * s)
  }

  private drawLetter(letter: string, x: number, y: number, found: boolean, tp: number): void {
    const g = this.g
    const cx = this.screenX(x + 0.5)
    const cy = this.screenY(y + 0.45)
    if (found) {
      const pulse = 0.85 + Math.sin(this.t * 3 + x) * 0.15
      const glow = g.createRadialGradient(cx, cy, 0, cx, cy, tp * 0.55 * pulse)
      glow.addColorStop(0, 'rgba(255, 216, 74, 0.95)')
      glow.addColorStop(1, 'rgba(255, 216, 74, 0)')
      g.fillStyle = glow
      g.beginPath()
      g.arc(cx, cy, tp * 0.55, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#ffd84a'
      g.fillRect(cx - tp * 0.08, cy - tp * 0.16, tp * 0.16, tp * 0.28)
      return
    }
    const target = letter === letterOf(this.alpha.found)
    const bob = Math.sin(this.t * 3 + x) * tp * 0.06
    const shake = (this.letterShake[letter] ?? 0) > 0 ? Math.sin(this.t * 40) * tp * 0.08 : 0
    const hint = target && this.alpha.hint
    if (hint) {
      g.fillStyle = `rgba(255, 220, 80, ${0.35 + Math.sin(this.t * 6) * 0.25})`
      g.beginPath()
      g.arc(cx, cy + bob, tp * 0.62, 0, Math.PI * 2)
      g.fill()
    }
    g.fillStyle = 'rgba(0,0,0,0.16)'
    g.beginPath()
    g.ellipse(cx, this.screenY(y + 0.9), tp * 0.22, tp * 0.08, 0, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = hint ? '#fff4b0' : '#fffaf0'
    g.strokeStyle = hint ? '#e0a800' : '#3e6b4f'
    g.lineWidth = Math.max(3, tp / 14)
    g.beginPath()
    g.arc(cx + shake, cy + bob, tp * 0.38, 0, Math.PI * 2)
    g.fill()
    g.stroke()
    g.fillStyle = '#24312b'
    drawGlyph(g, letter, cx + shake, cy + bob, tp * 0.5)
  }

  private drawHintArrow(): void {
    if (!this.alpha.hint || this.mode !== 'roam') return
    const letter = letterOf(this.alpha.found)
    const cell = letter ? this.map.letters.find((item) => item.letter === letter) : undefined
    if (!letter || !cell) return
    const sx = this.screenX(cell.x + 0.5)
    const sy = this.screenY(cell.y + 0.45)
    const margin = this.tilePx
    if (sx > margin && sy > margin && sx < this.devW - margin && sy < this.devH - margin) return
    const ang = Math.atan2(sy - this.devH / 2, sx - this.devW / 2)
    const reach = Math.min(this.devW, this.devH) * 0.36
    const x = Math.max(margin, Math.min(this.devW - margin, this.devW / 2 + Math.cos(ang) * reach))
    const y = Math.max(margin * 1.6, Math.min(this.devH - margin, this.devH / 2 + Math.sin(ang) * reach))
    const g = this.g
    g.save()
    g.translate(x, y)
    g.rotate(ang)
    g.fillStyle = '#ffd84a'
    g.strokeStyle = '#24312b'
    g.lineWidth = 3
    g.beginPath()
    g.moveTo(22, 0)
    g.lineTo(-16, 14)
    g.lineTo(-16, -14)
    g.closePath()
    g.fill()
    g.stroke()
    g.restore()
    g.fillStyle = '#fffaf0'
    g.beginPath()
    g.arc(x, y - 36, 18, 0, Math.PI * 2)
    g.fill()
    drawGlyph(g, letter, x, y - 36, 22)
  }

  private drawPrompt(): void {
    const g = this.g
    const near = spotNear(this.map, this.body, 2.2)
    if (!near) return
    const tp = this.tilePx
    const locked = near.id === 'reward' && !this.meadowReady()
    const bob = Math.sin(this.t * 5) * tp * 0.06
    const cx = this.screenX(this.body.x)
    const cy = this.screenY(this.body.y - 1.7) + bob
    const next = this.targetLetter()
    const text = near.id === 'reward' ? (locked ? (next ? `Find ${next}` : 'Done') : 'Match') : near.icon
    g.font = `bold ${Math.round(tp * 0.42)}px "Trebuchet MS", sans-serif`
    const w = g.measureText(text).width + tp * 0.5
    const h = tp * 0.62
    g.fillStyle = locked ? '#e6e3ee' : '#fffaf0'
    g.strokeStyle = locked ? '#8d89a0' : '#3e6b4f'
    g.lineWidth = Math.max(3, tp / 20)
    g.fillRect(cx - w / 2, cy - h / 2, w, h)
    g.strokeRect(cx - w / 2, cy - h / 2, w, h)
    g.beginPath()
    g.moveTo(cx - tp * 0.1, cy + h / 2 - 1)
    g.lineTo(cx, cy + h / 2 + tp * 0.14)
    g.lineTo(cx + tp * 0.1, cy + h / 2 - 1)
    g.closePath()
    g.fill()
    g.fillStyle = '#24312b'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(text, cx, cy + 1)
  }

  private drawHud(): void {
    const g = this.g
    const tp = this.tilePx
    const pad = tp * 0.25
    const w = tp * 3.1
    const h = tp * 0.8
    const x = this.devW - w - pad
    const y = pad
    g.fillStyle = 'rgba(255,250,240,0.92)'
    g.fillRect(x, y, w, h)
    g.fillStyle = '#e0a800'
    g.font = `bold ${Math.round(tp * 0.4)}px "Trebuchet MS", sans-serif`
    g.textAlign = 'left'
    g.textBaseline = 'middle'
    g.fillText(`★ ${this.progress.stars}`, x + tp * 0.25, y + h / 2 + 1)
    g.fillStyle = '#24312b'
    g.fillText(String(this.purse), x + tp * 1.7, y + h / 2 + 1)
    if (performance.now() < this.toastUntil) {
      g.font = `bold ${Math.round(tp * 0.38)}px "Trebuchet MS", sans-serif`
      const tw = g.measureText(this.toastText).width + tp * 0.8
      const th = tp * 0.7
      const tx = this.devW / 2 - tw / 2
      const ty = this.devH - tp * 1.6
      g.fillStyle = 'rgba(36,49,43,0.88)'
      g.fillRect(tx, ty, tw, th)
      g.fillStyle = '#fffaf0'
      g.textAlign = 'center'
      g.fillText(this.toastText, this.devW / 2, ty + th / 2 + 1)
    }
  }
}
