import { letterOf, letterUnderfoot, meadowOpen, MEADOW_AT, newAlpha, tickAlpha, touchAlpha, knownLetters, type Alpha } from '../alphabet.ts'
import { LEVEL1_HINT_AFTER_MISSES, listenTarget, newListen, pickListenRound, tickListen, touchListen, type ListenState } from '../listen.ts'
import { bounceVector, coinsToShow, guideCoins, KNOCK_SPEED, KNOCK_TIME, loseCoins } from '../guide.ts'
import { drawGlyph } from '../glyphs'
import { rememberLevelClear, type WorldSave } from '../mastery'
import { buildMap, HUNT_CELLS, HUNT_STAND, TILE, VILLAGE_GATE, type OverMap, type SpotId } from './map'
import { buildPhonicsWorld, MEADOW_PICTURES, PHONICS_FOREST_SPAWN, PHONICS_MEADOW_SPAWN } from './phonicsMap'
import { buildPinecrest, PINE_BRIDGE, PINE_CAMP_STAND, PINE_CHEST, PINE_LODGE_PORCH, PINE_RETURN, PINE_SPAWN } from './pinecrestMap'
import { CAMP_COINS, campCount, currentEncounter, encounterBoxes, LODGE_COINS, ridgeStage, startEncounter, tapEncounter, tickEncounter, type EncounterGame, type EncounterKind } from './encounters'
import { buildReview, CVC_WORDS, GameLevel, L6_WORDS, L7_ROUNDS, mnemonicAlpha, soundRound, type ReviewItem } from './phonics'
import { ADD_ROUNDS, COUNT_ROUNDS, DIGRAPH_ROUNDS, TAKE_ROUNDS, digraphAnswer, mathAnswer, mathRoundCount } from './mathLevels'
import { L13_SOUNDS, L13_WORDS, L14_BLENDS, L15_ROUNDS, L16_ROUNDS, isQuestLevel, l13Sound, l13Word, l14Round, l15Round, l16Round, questFindLabels, questRound, questRounds } from './laterLevels'
import { gazeboCountNeed, lighthouseCountNeed } from './curriculum'
import { finishHarborCount, harborPrompt, startHarbor, tapHarbor, tickHarbor, type HarborGame } from './harborGame'
import { SLOW_DOWN, freshGuard, noteHit, noteMiss, type GuessGuard } from './guessGuard'
import { barnBoxes, currentBarn, hitBarn, startBarn, tapBarn, tickBarn, type BarnGame } from './barnGame'
import { bakeryBoxes, currentBakery, hitBakery, startBakery, tapBakery, tickBakery, type BakeryGame } from './bakeryGame'
import { builderSlotLayout, builderTileBoxes, currentBuilder, hitBuilderTile, startBuilder, tapBuilder, tickBuilder, type BuilderGame } from './wordBuilder'
import { hitTarget, startTargets, tapTarget, targetBoxes, tickTargets, type TargetGame } from './targetGame'
import { heroSource, rewardStandOff } from './heroSheet'
import { blitIsland, drawHeroPortrait, drawHint, drawPaintedHero, drawRoom, drawSafariPreview, drawWordPicture, islandArtReady, loadIslandArt, outpostArt, prepareIslandSprites, type IslandSpriteName } from './islandArt'
import { buildingDoors, chooseCard, currentRound, doorUnderfoot, gridCardSize, porchUnderfoot, startPracticeVisit, startVisit, tickVisit, type HutVisit } from './hutGame'
import { castReel, hitReel, REEL_DROP, REEL_PULL, reelBanner, reelBoxes, reelButtons, reelPrompt, startReel, tickReel, type ReelEvent, type ReelGame, type ReelLesson } from './reelGame'
import { LISTEN_LETTER, singleLetter, visibleQuestPrompt } from './listenPrompt'
import { fishLetterPoint } from './fishLetter'
import { chooseTwin, currentTwins, startTwins, tickTwins, type TwinsVisit } from './twins'
import { traceCoverage, traceCursor, traceDone, tracePath, traceStart, type TraceMark } from './trace'
import { paintOrganicGround } from './organic'
import { SEA_COLOR, drawAnimatedFoam } from './pathPaint'
import { buildStory, type StoryArt, type StoryTheme, type StoryWho } from './story'
import { canStand, followCamera, clampCamera, findPath, newBody, step, type Body } from './physics'
import { dwell, newProgress, spotNear, spotUnderfoot, takeCoins, DWELL_SECONDS, type Progress } from './rules'
import { themeById } from './letterThemes'
import { buildDailyQuest, claimDailyBonus, dailyComplete, freshDaily, localDate, markDailyStep, stepMatches, trickyFocus, type DailyQuest } from './dailyQuest'
import { Sfx } from './sfx'
import { createReward, type RewardId, type RewardRound } from '../reward/registry'
import { chooseShopItem, cleanWardrobe, SHOP_ITEMS, shopBoxes, type CompanionId, type HatId } from '../shop'
import { finishPop, POP_BALLOONS, popPrompt, poppedCount, startPop, tapBalloon, type PopGame } from './popBalloons'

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

const STICKERS = ['lantern', 'spark', 'meadow']

const FISH_SPRITES = ['fish-gold.webp', 'fish-red.webp', 'fish-orange.webp', 'fish-teal.webp', 'fish-purple.webp'] as const

const FISH_TONES = [
  { body: '#e0b03a', fin: '#c48a22', ink: '#3a2412', edge: '#fff6d8' },
  { body: '#c4453c', fin: '#9a322c', ink: '#fff8ee', edge: '#4a1814' },
  { body: '#e07a32', fin: '#b85a1e', ink: '#fff8ee', edge: '#5a2a10' },
  { body: '#1f7f86', fin: '#166066', ink: '#fff8ee', edge: '#0d3a40' },
  { body: '#7a4e86', fin: '#5c3868', ink: '#fff8ee', edge: '#3a2044' },
  { body: '#3d7a45', fin: '#2c5c32', ink: '#fff8ee', edge: '#1c3a22' },
]

/** A side-view fish. The letter is drawn afterwards, upright, so a left-swimming fish does not mirror it. */
function drawLetterFish(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  face: number,
  wag: number,
  tone: (typeof FISH_TONES)[number],
  glyph: string,
  spriteName = '',
): void {
  const sprite = spriteName ? outpostArt(spriteName) : null
  if (sprite) {
    g.save()
    g.translate(x, y)
    g.rotate(Math.sin(wag * 0.35) * 0.05)
    g.scale(face < 0 ? -1 : 1, 1)
    g.fillStyle = 'rgba(16, 42, 64, 0.22)'
    g.beginPath()
    g.ellipse(4, r * 0.42, r * 1.05, r * 0.22, 0, 0, Math.PI * 2)
    g.fill()
    const dw = r * 2.55
    const dh = dw * (sprite.height / sprite.width)
    g.imageSmoothingEnabled = true
    g.drawImage(sprite, -dw * 0.48, -dh * 0.52, dw, dh)
    g.restore()
    g.save()
    const anchor = fishLetterPoint(x, y, r, face, sprite.width, sprite.height, glyph, wag)
    g.font = `800 ${Math.round(anchor.size)}px "Trebuchet MS", "Segoe UI", sans-serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.lineJoin = 'round'
    g.lineWidth = Math.max(3.5, r * 0.1)
    g.strokeStyle = '#2a160c'
    g.strokeText(glyph, anchor.x, anchor.y)
    g.fillStyle = '#fffdf6'
    g.fillText(glyph, anchor.x, anchor.y)
    g.restore()
    return
  }
  g.save()
  g.translate(x, y)
  g.rotate(Math.sin(wag * 0.35) * 0.05)
  g.scale(face < 0 ? -1 : 1, 1)
  g.fillStyle = 'rgba(16, 42, 64, 0.22)'
  g.beginPath()
  g.ellipse(8, r * 0.46, r * 1.02, r * 0.28, 0, 0, Math.PI * 2)
  g.fill()
  g.save()
  g.translate(-r * 0.9, 0)
  g.rotate(Math.sin(wag) * 0.42)
  g.fillStyle = tone.fin
  g.beginPath()
  g.moveTo(r * 0.12, 0)
  g.quadraticCurveTo(-r * 0.28, -r * 0.02, -r * 0.58, -r * 0.46)
  g.quadraticCurveTo(-r * 0.12, 0, -r * 0.52, r * 0.46)
  g.quadraticCurveTo(-r * 0.22, r * 0.04, r * 0.12, 0)
  g.fill()
  g.restore()
  g.fillStyle = tone.body
  g.beginPath()
  g.ellipse(r * 0.08, 0, r * 1.0, r * 0.56, 0, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = tone.fin
  g.beginPath()
  g.moveTo(-r * 0.02, -r * 0.4)
  g.quadraticCurveTo(r * 0.18, -r * 0.9, r * 0.5, -r * 0.34)
  g.quadraticCurveTo(r * 0.14, -r * 0.46, -r * 0.02, -r * 0.4)
  g.fill()
  g.beginPath()
  g.ellipse(r * 0.32, r * 0.3, r * 0.2, r * 0.09, 0.4, 0, Math.PI * 2)
  g.fill()
  g.strokeStyle = 'rgba(92, 52, 24, 0.4)'
  g.lineWidth = Math.max(1.5, r * 0.04)
  g.beginPath()
  g.ellipse(r * 0.08, 0, r * 1.0, r * 0.56, 0, 0, Math.PI * 2)
  g.stroke()
  g.fillStyle = '#fffaf0'
  g.beginPath()
  g.arc(r * 0.7, -r * 0.08, r * 0.13, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = '#2c2118'
  g.beginPath()
  g.arc(r * 0.74, -r * 0.08, r * 0.065, 0, Math.PI * 2)
  g.fill()
  g.restore()
  g.save()
  g.font = `800 ${Math.round(r * 0.78)}px "Trebuchet MS", "Segoe UI", sans-serif`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.lineJoin = 'round'
  g.shadowColor = 'rgba(20, 10, 6, 0.45)'
  g.shadowBlur = 3
  g.shadowOffsetY = 1
  g.lineWidth = Math.max(3, r * 0.09)
  g.strokeStyle = tone.edge
  const bodyX = x + (face < 0 ? -1 : 1) * r * 0.08
  g.strokeText(glyph, bodyX, y + 1)
  g.shadowColor = 'transparent'
  g.fillStyle = tone.ink
  g.fillText(glyph, bodyX, y + 1)
  g.restore()
}

type HuntStone = { x: number; y: number; index: number; glyph: string; wobble: number }

export class Overworld {
  map: OverMap = buildMap()
  readonly progress: Progress = newProgress()
  readonly sfx = new Sfx()
  body: Body
  onOpen: ((id: SpotId) => void) | null = null
  onHuntChoice: ((index: number) => void) | null = null
  onThrowsDone: (() => void) | null = null
  onAlphabet: ((event: AlphabetEvent) => void) | null = null
  onSpeak: ((letter: string, intro: boolean, game: RewardId) => void) | null = null
  onHut: ((event: { kind: 'ask' | 'right' | 'wrong' | 'reward'; letter: string }) => void) | null = null
  onReel: ((event: { kind: 'ask' | 'right' | 'wrong' | 'reward' | 'hear'; letter: string; picked?: string; mode: 'name' | 'sound' }) => void) | null = null
  onHud: (() => void) | null = null
  onPurse: (() => void) | null = null
  onAlmost: (() => void) | null = null
  onWrongPick: ((wanted: string) => void) | null = null
  foundCoins: string[] = []
  stickers: string[] = []
  rewardsClaimed = 0
  purse = 0
  unlockedHats: HatId[] = ['safari']
  equippedHat: HatId | '' = 'safari'
  unlockedCompanions: CompanionId[] = []
  equippedCompanion: CompanionId | '' = ''
  matchCorrect = 0
  shotsLeft = 0
  lastScore = 0
  lastGoal = 3
  level: GameLevel = 1
  place: 'lanternvale' | 'pinecrest' = 'lanternvale'
  bridgeFixed = false
  chestOpened = false
  encounter: EncounterGame | null = null
  sailWait = 0
  private sailSpan = 2.8
  private sailThen: 'travel' | 'harbor' | null = null
  private guard: GuessGuard = freshGuard()
  sailTo: 'lanternvale' | 'pinecrest' | null = null
  onEncounter: ((event: { kind: 'ask' | 'hear' | 'right' | 'wrong' | 'done'; prompt: string; encounter: EncounterKind }) => void) | null = null
  encounterBoxes: { id: string; x: number; y: number; w: number; h: number }[] = []
  level1Done = false
  level2Done = false
  level3Done = false
  level4Done = false
  level5Done = false
  level6Done = false
  level7Done = false
  level8Done = false
  level9Done = false
  level10Done = false
  level11Done = false
  level12Done = false
  level13Done = false
  level14Done = false
  level15Done = false
  level16Done = false
  level17Done = false
  level18Done = false
  level19Done = false
  level20Done = false
  level21Done = false
  level22Done = false
  level23Done = false
  levelsDone: number[] = []
  profileId = 'explorer'
  dailyDate = ''
  dailyDone: string[] = []
  dailyClaimed = false
  dailyNote = ''
  mathIndex = 0
  buildingStamps: string[] = []
  passportOpen = false
  stampBox: { x: number; y: number; w: number; h: number } | null = null
  purseBox: { x: number; y: number; w: number; h: number } | null = null
  laterTray: { x: number; y: number; w: number; h: number } | null = null
  shopOpen = false
  shopCards: { id: string; x: number; y: number; w: number; h: number }[] = []
  private mate = { x: 0, y: 0, ready: false, face: 1 }
  private shopFromDoor = false
  passportClose: { x: number; y: number; w: number; h: number } | null = null
  passportVisits: { id: string; x: number; y: number; w: number; h: number }[] = []
  digraphSpots: { n: string; x: number; y: number }[] = []
  mathSpots: { n: string; x: number; y: number }[] = []
  laterSpots: { n: string; x: number; y: number }[] = []
  pop: PopGame | null = null
  private popBoxes: { i: number; x: number; y: number; r: number }[] = []
  private popBurst: number[] = Array.from({ length: 10 }, () => 0)
  private popFinish: { x: number; y: number; w: number; h: number } | null = null
  private popLockUntil = 0
  private lightPop = false
  private gazeboPop = false
  harbor: HarborGame | null = null
  private harborBoxes: { id: string; x: number; y: number; w: number; h: number }[] = []
  private chestPop: PopGame | null = null
  soundIndex = 0
  wordIndex = 0
  wordStep = 0
  pictureIndex = 0
  pictureCool = 0
  review: ReviewItem[] = []
  reviewIndex = 0
  missedLetters: string[] = []
  missedWords: string[] = []
  twins: TwinsVisit | null = null
  builder: BuilderGame | null = null
  targets: TargetGame | null = null
  barn: BarnGame | null = null
  bakery: BakeryGame | null = null
  onBarn: ((event: { kind: 'ask' | 'hear' | 'wrong' | 'right' | 'reward'; prompt: string; mode: string }) => void) | null = null
  onBakery: ((event: { kind: 'ask' | 'hear' | 'wrong' | 'right' | 'reward'; prompt: string; mode: string }) => void) | null = null
  private targetAsked = -1
  onBuilder: ((event: { kind: 'ask' | 'hear' | 'tap' | 'wrong' | 'word' | 'reward'; word: string; letter?: string }) => void) | null = null
  onTargets: ((event: { kind: 'ask' | 'hear' | 'wrong' | 'hit' | 'reward'; label: string; mode: 'name' | 'sound' | 'math'; prompt: string }) => void) | null = null
  trace: { letter: string; marks: TraceMark[]; box: { x: number; y: number; w: number; h: number } } | null = null
  listen: ListenState = newListen(pickListenRound(() => Math.random()))
  levelCoins = 0
  onLevelComplete: ((level: GameLevel) => void) | null = null
  onPassportFull: (() => void) | null = null
  onGate: (() => void) | null = null
  demos: string[] = []

  private readonly canvas: HTMLCanvasElement
  private readonly g: CanvasRenderingContext2D
  private art: StoryArt | null = null
  private theme: StoryTheme = 'village'
  private worldLayer: HTMLCanvasElement | null = null
  private worldStamp = ''
  private readonly worldPad = 3
  private groundPx = 16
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
  private visit: HutVisit | null = null
  private reel: ReelGame | null = null
  private doorCool = 0
  private cardBoxes: { x: number; y: number; w: number; h: number }[] = []
  private exitBox: { x: number; y: number; w: number; h: number } | null = null
  private hearBox: { x: number; y: number; w: number; h: number } | null = null
  private bannerBox: { x: number; y: number; w: number; h: number } | null = null
  private traceBox: { x: number; y: number; w: number; h: number } | null = null
  private pressAt = -10
  private heroVeil = false
  private blend: { word: string; life: number } | null = null
  private hunt: { stones: HuntStone[]; answer: number; correct: number; armed: boolean; pending: number | null; cell: string } | null = null
  private rewardBlock = 0
  private lumi = { x: 20, y: 22 }
  private round: RewardRound | null = null
  private alpha: Alpha = newAlpha()
  private hop = 0
  private letterShake: Record<string, number> = {}
  private letterPop: Record<string, number> = {}
  private guide: { x: number; y: number }[] = []
  private guideShown = 0
  private guideAge = 0
  private guideLetter = ''
  private guideAnchor = { x: 0, y: 0 }
  private idleFor = 0
  private shake = 0
  private knockT = 0
  private knockX = 0
  private knockY = 0
  private misses = 0
  private gateTold = false
  private lostBits: { x: number; y: number; vx: number; vy: number; life: number }[] = []

  private constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.g = canvas.getContext('2d') as CanvasRenderingContext2D
    this.body = newBody(this.map.spawn.x, this.map.spawn.y)
  }

  static async create(canvas: HTMLCanvasElement, base: string): Promise<Overworld> {
    await loadIslandArt(base)
    const o = new Overworld(canvas)
    void o.sfx.load()
    o.bind()
    o.paintPicker()
    return o
  }

  paintPicker(): void {
    const portraits = buildStory(48)
    for (const [id, hero] of [
      ['portrait-boy', 'boy'],
      ['portrait-girl', 'girl'],
    ] as const) {
      const canvas = document.getElementById(id) as HTMLCanvasElement | null
      if (!canvas) continue
      const g = canvas.getContext('2d')
      if (!g) continue
      g.imageSmoothingEnabled = true
      canvas.width = 80
      canvas.height = 96
      g.clearRect(0, 0, canvas.width, canvas.height)
      if (drawHeroPortrait(g, hero, canvas.width, canvas.height)) continue
      const frame = portraits.hero[hero][0][0]
      g.drawImage(frame, 16, 8, 48, 60)
    }
  }

  setHero(h: Hero): void {
    this.hero = h
  }

  /** Close every mini-game overlay so a level change or reload lands on the overworld. */
  teardownPlay(): void {
    this.visit = null
    this.pop = null
    this.chestPop = null
    this.lightPop = false
    this.gazeboPop = false
    this.harbor = null
    this.builder = null
    this.targets = null
    this.barn = null
    this.bakery = null
    this.twins = null
    this.reel = null
    this.encounter = null
    this.trace = null
    this.shopOpen = false
    this.passportOpen = false
    this.sailWait = 0
    this.sailTo = null
    this.sailThen = null
    this.mode = 'roam'
    this.hunt = null
    this.round?.stop()
    this.round = null
    this.exitBox = null
    this.hearBox = null
    this.bannerBox = null
    this.laterTray = null
    this.doorCool = 0
    this.path = []
    const data = document.body.dataset
    delete data.hut
    delete data.pop
    delete data.builder
    delete data.targets
    delete data.barn
    delete data.bakery
    delete data.harbor
    delete data.shop
    delete data.encounter
    delete data.passport
    delete data.sail
    delete data.reel
    delete data.trace
    delete data.twins
  }

  /** Swap the village, the grove, or the phonics island. */
  enterLevel(level: GameLevel, fresh = false): void {
    this.teardownPlay()
    this.level = level
    this.theme = 'village'
    this.art = null
    this.worldLayer = null
    this.worldStamp = ''
    this.place = 'lanternvale'
    this.encounter = null
    this.sailWait = 0
    this.sailTo = null
    this.gazeboPop = false
    this.lightPop = false
    this.pop = null
    this.visit = null
    this.doorCool = 0
    this.map = level >= 2 ? buildPhonicsWorld() : buildMap()
    this.mate.ready = false
    this.shopOpen = false
    const spawn = level === 4 ? PHONICS_FOREST_SPAWN : level >= 5 ? PHONICS_MEADOW_SPAWN : this.map.spawn
    this.body = newBody(spawn.x, spawn.y)
    this.path = []
    this.guide = []
    this.guideLetter = ''
    this.guideShown = 0
    this.levelCoins = 0
    this.misses = 0
    this.gateTold = false
    this.cam.x = this.body.x
    this.cam.y = this.body.y
    if (level === 2 && (fresh || this.listen.order.length < 2)) this.listen = newListen(pickListenRound(() => Math.random()))
    if ((level === 3 || level === 5) && fresh) this.soundIndex = 0
    if ((level === 4 || level === 6) && fresh) {
      this.wordIndex = 0
      this.wordStep = 0
    }
    if (level === 7 && fresh) this.pictureIndex = 0
    if (level === 8 && (fresh || this.review.length === 0)) {
      this.review = buildReview(this.missedLetters, this.missedWords)
      this.reviewIndex = 0
      this.wordStep = 0
    }
    if (level >= 2 && level <= 65) {
      if (fresh) this.mathIndex = 0
      const meadow = this.map.letters.filter((cell) => cell.area === 'meadow' && canStand(this.map, cell.x + 0.5, cell.y + 0.5))
      const labels = questFindLabels(level)
      this.laterSpots = labels.map((glyph, index) => {
        const cell = meadow[index % Math.max(1, meadow.length)] ?? meadow[0]
        return { n: glyph, x: cell?.x ?? 40, y: cell?.y ?? 32 }
      })
    } else if (level === 9 || level === 10 || level === 12) {
      if (fresh) this.mathIndex = 0
      const meadow = this.map.letters.filter((cell) => cell.area === 'meadow')
      this.mathSpots = meadow.slice(0, 10).map((cell, index) => ({ n: String(index + 1), x: cell.x, y: cell.y }))
    }
    if (level === 11 && level < 9) {
      if (fresh) this.mathIndex = 0
      const meadow = this.map.letters.filter((cell) => cell.area === 'meadow')
      this.digraphSpots = ['sh', 'ch', 'th', 'ck'].map((glyph, index) => {
        const cell = meadow[index] ?? meadow[0]
        return { n: glyph, x: cell?.x ?? 40, y: cell?.y ?? 32 }
      })
    }
    if (level === 13 && level < 9) {
      if (fresh) {
        this.soundIndex = 0
        this.wordIndex = 0
        this.wordStep = 0
      }
      this.placeLevel13Spot()
    }
    if (level < 9 && (level === 14 || level === 15 || level === 16 || isQuestLevel(level))) {
      if (fresh) this.mathIndex = 0
      const meadow = this.map.letters.filter((cell) => cell.area === 'meadow')
      const labels =
        level === 14
          ? [...L14_BLENDS, 'dr', 'cr']
          : level === 15
            ? L15_ROUNDS.map((round) => String(round.answer))
            : level === 16
              ? [...new Set(L16_ROUNDS.map((round) => round.target))]
              : questFindLabels(level)
      this.laterSpots = labels.map((glyph, index) => {
        const cell = meadow[index] ?? meadow[0]
        return { n: glyph, x: cell?.x ?? 40, y: cell?.y ?? 32 }
      })
    }
    if (level === 5) this.standNear('G')
    if (level === 6) this.standNear('P')
    if (level === 8) {
      const item = this.review[this.reviewIndex]
      const letter = !item ? 'S' : item.kind === 'sound' ? item.letter : item.letters[this.wordStep]
      if (letter) this.standNear(letter)
    }
    this.blend = null
    this.syncGate()
    this.syncPop()
    this.onHud?.()
  }

  private syncPop(): void {
    const round = this.level >= 2 ? questRound(this.level, this.mathIndex) : null
    if (round?.kind === 'pop') {
      document.body.dataset.prompt = round.text
      document.body.dataset.level = String(this.level)
      this.onHud?.()
    } else if (!this.lightPop && !this.gazeboPop && !this.chestPop) {
      this.pop = null
      delete document.body.dataset.pop
    }
  }

  /** Open the counting pop round from the overworld, never as a leftover reward. */
  beginPopRound(): boolean {
    const round = this.level >= 2 ? questRound(this.level, this.mathIndex) : null
    if (!round || round.kind !== 'pop') return false
    if (this.pop && !this.pop.done) return false
    if (this.pop?.done) this.completePopRound()
    if (this.pop) return false
    this.pop = startPop(round.a)
    this.popBurst = Array.from({ length: POP_BALLOONS }, () => 0)
    this.popLockUntil = 0
    this.lightPop = false
    this.gazeboPop = false
    document.body.dataset.hut = 'play'
    document.body.dataset.pop = 'play'
    document.body.dataset.prompt = round.text
    this.onHud?.()
    return true
  }

  popSpots(): { balloons: { i: number; x: number; y: number; r: number }[]; finish: { x: number; y: number; w: number; h: number } | null } {
    const rect = this.canvas.getBoundingClientRect()
    const page = (x: number, y: number, w: number, h: number) => ({
      x: rect.left + (x / this.devW) * rect.width,
      y: rect.top + (y / this.devH) * rect.height,
      w: (w / this.devW) * rect.width,
      h: (h / this.devH) * rect.height,
    })
    if (!this.pop || this.devW <= 0) return { balloons: [], finish: null }
    return {
      balloons: this.popBoxes.map((box) => {
        const spot = page(box.x - box.r, box.y - box.r, box.r * 2, box.r * 2)
        return { i: box.i, x: spot.x + spot.w / 2, y: spot.y + spot.h / 2, r: spot.w / 2 }
      }),
      finish: this.popFinish ? page(this.popFinish.x, this.popFinish.y, this.popFinish.w, this.popFinish.h) : null,
    }
  }

  popNeed(): { need: number; popped: number; message: string; done: boolean } | null {
    const game = this.pop ?? this.chestPop
    return game ? { need: game.need, popped: poppedCount(game), message: game.message, done: game.done } : null
  }

  howmanyChoices(): { n: string; x: number; y: number }[] {
    const round = questRound(this.level, this.mathIndex)
    if (!round || round.kind !== 'howmany') return []
    const answer = Number(round.answer)
    const labels = [answer, Math.max(1, answer - 1), answer + 1].filter((n, i, all) => all.indexOf(n) === i).map(String)
    const meadow = this.map.letters.filter((cell) => cell.area === 'meadow')
    return labels.map((n, index) => {
      const cell = meadow[index] ?? meadow[0]
      return { n, x: cell?.x ?? 40, y: cell?.y ?? 32 }
    })
  }

  /** Stand a couple of steps from a meadow letter so the whole post is on screen. */
  private standNear(letter: string): void {
    const cell = this.map.letters.find((spot) => spot.area === 'meadow' && spot.letter === letter)
    if (!cell) return
    for (const [dx, dy] of [[1.8, 0.4], [2.2, 0.2], [-1.8, 0.4], [0.6, 1.8], [1.5, 1.2]] as const) {
      const x = cell.x + 0.5 + dx
      const y = cell.y + 0.5 + dy
      if (!canStand(this.map, x, y)) continue
      this.body = newBody(x, y)
      this.cam.x = x
      this.cam.y = y
      return
    }
  }

  syncGate(): void {
    if (this.level !== 1) return
    const index = VILLAGE_GATE.y * this.map.w + VILLAGE_GATE.x
    this.map.solid[index] = !this.level1Done
  }

  currentListen(): string | null {
    return this.level === 2 ? listenTarget(this.listen) : null
  }

  private soundList(): string[] {
    if (this.level === 13) return [...L13_SOUNDS]
    return this.level === 5 ? ['G', 'O', 'C', 'K', 'E', 'U', 'R', 'H', 'B', 'F', 'L'] : soundRound()
  }

  currentPictureSound(): string | null {
    return L7_ROUNDS[this.pictureIndex]?.sound ?? null
  }

  shownReview(): string | null {
    const item = this.review[this.reviewIndex]
    if (!item || item.kind !== 'sound') return null
    return item.letter
  }

  currentSound(): string | null {
    if (this.level === 13) return this.soundIndex < L13_SOUNDS.length ? (l13Sound(this.soundIndex) ?? null) : null
    if (this.level !== 3 && this.level !== 5) return null
    return this.soundList()[this.soundIndex] ?? null
  }

  private wordList(): { word: string; letters: string[] }[] {
    if (this.level === 13) return L13_WORDS
    return this.level === 6 ? L6_WORDS : CVC_WORDS
  }

  currentWordLetter(): string | null {
    if (this.level === 8) {
      const item = this.review[this.reviewIndex]
      if (!item || item.kind !== 'word') return null
      return item.letters[this.wordStep] ?? null
    }
    if (this.level === 13) {
      if (this.soundIndex < L13_SOUNDS.length) return null
      return l13Word(this.wordIndex)?.letters[this.wordStep] ?? null
    }
    if (this.level !== 4 && this.level !== 6) return null
    const word = this.wordList()[this.wordIndex]
    return word?.letters[this.wordStep] ?? null
  }

  /** The pickup the child should see and walk to. Quest levels use the spoken target, not the old listen letter. */
  activePickup(): { n: string; x: number; y: number } | null {
    if (this.level >= 2 && this.level <= 65) {
      const need = this.laterNeed()
      const spot = need ? this.laterSpots.find((item) => item.n === need) : null
      return spot ? { n: spot.n, x: spot.x, y: spot.y } : null
    }
    const letter = this.shownLetter()
    if (!letter) return null
    const cell = this.map.letters.find((item) => item.letter === letter)
    return cell ? { n: cell.letter, x: cell.x, y: cell.y } : null
  }

  private shownLetter(): string | null {
    if (this.level >= 2 && this.level <= 65) return this.laterNeed()
    if (this.level === 2) return listenTarget(this.listen)
    if (this.level === 3 || this.level === 5 || (this.level === 13 && this.soundIndex < L13_SOUNDS.length)) return this.currentSound()
    if (this.level === 4 || this.level === 6 || this.level === 13) return this.currentWordLetter()
    if (this.level === 7) return null
    if (this.level === 8) {
      const item = this.review[this.reviewIndex]
      if (!item) return null
      if (item.kind === 'sound') return item.letter
      return item.letters[this.wordStep] ?? null
    }
    if (this.level >= 9) return null
    return letterOf(this.alpha.found)
  }

  /** Hear again starts the 15 second wait over. */
  heard(): void {
    if (this.level === 2) this.listen.search = 0
  }

  replayLevel(): void {
    this.levelCoins = 0
    this.misses = 0
    if (this.level === 2) this.enterLevel(2, true)
    else if (this.level >= 3) this.enterLevel(this.level, true)
    else {
      this.alpha = newAlpha()
      this.progress.lit.letters = 0
      this.enterLevel(1)
    }
  }

  heroName(): Hero {
    return this.hero
  }

  applySave(world: WorldSave): void {
    this.progress.stars = world.stars
    this.progress.lit = { ...world.lit }
    this.foundCoins = world.coins.slice()
    this.stickers = world.stickers.slice()
    this.buildingStamps = world.buildingStamps.slice()
    this.progress.coins = world.coins.length
    this.alpha = newAlpha(world.alphabet)
    this.rewardsClaimed = world.rewardsClaimed
    const wardrobe = cleanWardrobe(world, world.purse)
    this.purse = wardrobe.purse
    this.unlockedHats = wardrobe.unlockedHats
    this.equippedHat = wardrobe.equippedHat
    this.unlockedCompanions = wardrobe.unlockedCompanions
    this.equippedCompanion = wardrobe.equippedCompanion
    this.bridgeFixed = world.bridgeFixed === true
    this.mate.ready = false
    this.matchCorrect = world.matchCorrect
    this.shotsLeft = world.shotsLeft
    this.demos = world.demos.slice()
    this.progress.lit.letters = Math.max(this.progress.lit.letters, this.alpha.found)
    if (this.level < 3) {
      const fresh = buildMap()
      this.map.coins = fresh.coins.filter((coin) => !this.foundCoins.includes(`${coin.x},${coin.y}`))
      this.map.letters = fresh.letters.map((cell) => ({ ...cell }))
    }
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
    if (this.level === 2) return false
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
    this.unlockedHats = ['safari']
    this.equippedHat = 'safari'
    this.unlockedCompanions = []
    this.equippedCompanion = ''
    this.mate.ready = false
    this.matchCorrect = 0
    this.shotsLeft = 0
    this.guide = []
    this.demos = []
    this.letterShake = {}
    this.letterPop = {}
    this.level1Done = false
    this.enterLevel(1)
  }

  private noteHit(): void {
    this.guard = noteHit(this.guard)
  }

  private noteGuessMiss(choices = 3): void {
    const stepped = noteMiss(this.guard, choices)
    this.guard = stepped.guard
    if (!stepped.reset) return
    this.toast(SLOW_DOWN, 2600)
    document.body.dataset.slowdown = '1'
    this.restartMiniGame()
  }

  private restartMiniGame(): void {
    this.guard = freshGuard()
    if (this.visit) this.visit = startVisit(this.visit.door, Math.random, this.level)
    else if (this.twins) this.twins = startTwins(Math.random, this.level)
    else if (this.reel) this.reel = startReel(this.reelLesson())
    else if (this.builder) this.builder = startBuilder(Math.random, this.level)
    else if (this.targets) this.targets = startTargets(this.reelLesson())
    else if (this.barn) this.barn = startBarn(this.level)
    else if (this.bakery) this.bakery = startBakery(this.level)
    else if (this.harbor) this.harbor = startHarbor(this.level)
    else if (this.pop) this.pop = startPop(this.pop.need)
    else if (this.chestPop) this.chestPop = startPop(this.chestPop.need)
    else if (this.encounter) this.encounter = startEncounter(this.encounter.kind, this.level)
    else if (this.mode === 'throws' && this.round) {
      const id = this.round.id
      this.round.stop()
      this.startReward(id)
    }
  }

  /** Finish the open mini-game so a test can leave after it is solved. */
  solveOpenGame(): void {
    if (this.visit) this.visit = { ...this.visit, done: true, message: 'reward', wait: 0 }
    if (this.twins) this.twins = { ...this.twins, done: true, message: 'reward', wait: 0 }
    if (this.builder) this.builder = { ...this.builder, done: true, wait: 0 }
    if (this.harbor) this.harbor = { ...this.harbor, done: true, caught: 5 }
    if (this.pop) this.pop = { ...this.pop, done: true, celebrate: 0 }
    if (this.chestPop) this.chestPop = { ...this.chestPop, done: true, celebrate: 0 }
    if (this.barn) this.barn = { ...this.barn, done: true }
    if (this.bakery) this.bakery = { ...this.bakery, done: true }
    if (this.targets) this.targets = { ...this.targets, done: true }
    if (this.reel) this.reel = { ...this.reel, done: true }
    if (this.encounter) this.encounter = { ...this.encounter, done: true }
    if (this.mode === 'throws' && this.round && !this.round.finished()) this.round.stop()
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
      hat: this.equippedHat,
      companion: this.equippedCompanion,
      place: this.place,
      level: this.level,
      bridgeFixed: this.bridgeFixed,
      mateX: this.mate.x,
      mateY: this.mate.y,
      shop: this.shopOpen,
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

  /** Door steps a test can walk onto. */
  doors(): { kind: string; x: number; y: number }[] {
    return buildingDoors(this.map).map((door) => ({ kind: door.kind, x: door.x, y: door.y }))
  }

  letterSpots(): { letter: string; x: number; y: number }[] {
    return this.map.letters.map((cell) => ({ letter: cell.letter, x: cell.x, y: cell.y }))
  }

  needLetter(): string | null {
    return this.shownLetter()
  }

  /** Exit and Trace buttons in page pixels, once the room has been drawn. */
  controls(): {
    exit: { x: number; y: number; w: number; h: number } | null
    trace: { x: number; y: number; w: number; h: number } | null
    hear: { x: number; y: number; w: number; h: number } | null
    banner: { x: number; y: number; w: number; h: number } | null
  } {
    const rect = this.canvas.getBoundingClientRect()
    const toPage = (box: { x: number; y: number; w: number; h: number } | null) => {
      if (!box || this.devW <= 0 || this.devH <= 0) return null
      return {
        x: rect.left + (box.x / this.devW) * rect.width,
        y: rect.top + (box.y / this.devH) * rect.height,
        w: (box.w / this.devW) * rect.width,
        h: (box.h / this.devH) * rect.height,
      }
    }
    return { exit: toPage(this.exitBox), trace: toPage(this.traceBox), hear: toPage(this.hearBox), banner: toPage(this.bannerBox) }
  }

  /** Letter floats in page pixels, once the treehouse has been drawn. */
  reels(): { id: number; letter: string; x: number; y: number; r: number }[] {
    if (!this.reel || this.devW <= 0) return []
    const rect = this.canvas.getBoundingClientRect()
    return reelBoxes(this.reel, this.devW, this.devH, this.t).map((box) => ({
      id: box.id,
      letter: this.reel?.floats.find((float) => float.id === box.id)?.letter ?? '',
      x: rect.left + (box.x / this.devW) * rect.width,
      y: rect.top + (box.y / this.devH) * rect.height,
      r: (box.r / this.devW) * rect.width,
    }))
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
      this.toast(next ? LISTEN_LETTER : 'Find the letters first')
      return
    }
    this.mode = 'throws'
    this.path = []
    this.keys = { left: false, right: false, up: false, down: false }
    const demo = !this.demos.includes(id)
    if (demo) this.demos.push(id)
    const game = id
    this.onHud?.()
    this.round = createReward(id, {
      known: knownLetters(this.alpha.found),
      demo,
      rng: Math.random,
      speak: (letter, intro) => this.onSpeak?.(letter, intro, game),
      hit: () => (game === 'throws' ? this.sfx.swish() : this.sfx.chime()),
      miss: () => {
        this.noteGuessMiss(3)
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
    this.onHud?.()
    this.onThrowsDone?.()
  }

  teleport(x: number, y: number): void {
    this.body.x = x
    this.body.y = y
    this.body.vx = 0
    this.body.vy = 0
    this.cam.x = x
    this.cam.y = y
    this.path = []
    this.mate.ready = false
  }

  landmarks(): { kind: string; x: number; y: number }[] {
    return this.map.props.filter((prop) => prop.kind === 'sail' || prop.kind === 'dock' || prop.kind === 'boat' || prop.kind === 'chest' || prop.kind === 'lodge' || prop.kind === 'campfire').map((prop) => ({ kind: prop.kind, x: prop.x, y: prop.y }))
  }

  encounterNeed(): { kind: EncounterKind; answer: string; done: boolean; caught: number } | null {
    if (!this.encounter) return null
    const round = currentEncounter(this.encounter)
    return { kind: this.encounter.kind, answer: round?.answer ?? '', done: this.encounter.done, caught: this.encounter.caught }
  }

  private harborDock(): { x: number; y: number } | null {
    return this.map.props.find((prop) => prop.kind === 'sail' || prop.kind === 'dock') ?? null
  }

  private nearHarbor(): boolean {
    const dock = this.harborDock()
    if (dock && Math.hypot(this.body.x - dock.x, this.body.y - dock.y) < 2.35) return true
    return this.map.props.some((prop) => prop.kind === 'boat' && Math.hypot(this.body.x - prop.x, this.body.y - prop.y) < 1.15)
  }

  private openHarbor(): void {
    this.harbor = startHarbor(this.level)
    this.doorCool = 1.2
    this.path = []
    this.keys = { left: false, right: false, up: false, down: false }
    this.sfx.door()
    document.body.dataset.hut = 'play'
    document.body.dataset.harbor = 'play'
    this.onHud?.()
    this.onHarbor?.({ kind: 'ask', prompt: harborPrompt(this.harbor), target: this.harbor.target, mode: this.harbor.mode })
  }

  onHarbor: ((event: { kind: 'ask' | 'hear' | 'right' | 'wrong' | 'reward'; prompt: string; target: string; mode: string }) => void) | null = null

  harborNeed(): { prompt: string; target: string; mode: string; caught: number; done: boolean } | null {
    if (!this.harbor) return null
    return { prompt: harborPrompt(this.harbor), target: this.harbor.target, mode: this.harbor.mode, caught: this.harbor.caught, done: this.harbor.done }
  }

  beginSail(): boolean {
    if (this.sailWait > 0 || this.encounter || this.harbor) return false
    if (this.level < 3) {
      this.sailThen = 'harbor'
      this.sailTo = null
      this.sailSpan = 2.2
      this.sailWait = this.sailSpan
      this.path = []
      this.keys = { left: false, right: false, up: false, down: false }
      document.body.dataset.sail = '1'
      document.body.dataset.hut = 'play'
      this.sfx.door()
      this.onHud?.()
      return true
    }
    this.sailThen = 'travel'
    this.sailTo = this.place === 'lanternvale' ? 'pinecrest' : 'lanternvale'
    this.sailSpan = 2.8
    this.sailWait = this.sailSpan
    this.path = []
    this.keys = { left: false, right: false, up: false, down: false }
    document.body.dataset.sail = '1'
    document.body.dataset.hut = 'play'
    this.sfx.door()
    this.onHud?.()
    return true
  }

  private finishSail(): void {
    const next = this.sailTo
    const then = this.sailThen
    this.sailWait = 0
    this.sailTo = null
    this.sailThen = null
    delete document.body.dataset.sail
    delete document.body.dataset.hut
    if (then === 'harbor') {
      this.openHarbor()
      return
    }
    if (!next) return
    this.place = next
    this.worldLayer = null
    this.worldStamp = ''
    if (next === 'pinecrest') {
      this.map = buildPinecrest(this.bridgeFixed)
      this.body = newBody(PINE_SPAWN.x, PINE_SPAWN.y)
    } else {
      this.map = buildPhonicsWorld()
      const dock = this.map.props.find((prop) => prop.kind === 'sail')
      const stand = dock ? { x: dock.x + 2.5, y: dock.y } : this.map.spawn
      this.body = newBody(stand.x, stand.y)
    }
    this.cam.x = this.body.x
    this.cam.y = this.body.y
    this.mate.ready = false
    this.doorCool = 1.6
    this.onHud?.()
  }

  private openEncounter(kind: EncounterKind): void {
    this.encounter = startEncounter(kind, this.level)
    this.path = []
    this.keys = { left: false, right: false, up: false, down: false }
    this.sfx.door()
    document.body.dataset.hut = 'play'
    document.body.dataset.encounter = kind
    const round = currentEncounter(this.encounter)
    this.chestPop = round?.pop ? startPop(round.pop) : null
    this.popBurst = Array.from({ length: POP_BALLOONS }, () => 0)
    this.popLockUntil = 0
    if (round) this.onEncounter?.({ kind: 'ask', prompt: round.prompt, encounter: kind })
    this.onHud?.()
  }

  private leaveEncounter(): void {
    if (!this.encounter) return
    const kind = this.encounter.kind
    const done = this.encounter.done
    this.encounter = null
    this.chestPop = null
    this.encounterBoxes = []
    delete document.body.dataset.encounter
    delete document.body.dataset.hut
    this.doorCool = 1.5
    if (done && kind === 'bridge') {
      this.noteDaily('bridge')
      this.bridgeFixed = true
      this.map = buildPinecrest(true)
      this.worldLayer = null
      this.worldStamp = ''
      this.body = newBody(PINE_RETURN.x, PINE_BRIDGE.y1)
      this.purse += 3
      this.sfx.cheer()
      this.onPurse?.()
    } else if (done && kind === 'chest') {
      this.noteDaily('chest')
      this.chestOpened = true
      this.purse += 5
      this.sfx.coin()
      this.onPurse?.()
      this.body = newBody(PINE_CHEST.x, PINE_CHEST.y + 1.7)
    } else if (done && kind === 'lodge') {
      this.noteDaily('lodge')
      this.purse += LODGE_COINS
      this.sfx.cheer()
      this.onPurse?.()
      this.body = newBody(PINE_LODGE_PORCH.x, PINE_LODGE_PORCH.y + 1.7)
    } else if (done && kind === 'campfire') {
      this.noteDaily('campfire')
      this.purse += CAMP_COINS
      this.sfx.coin()
      this.onPurse?.()
      this.body = newBody(PINE_CAMP_STAND.x, PINE_CAMP_STAND.y + 1.7)
    } else if (kind === 'bridge') {
      this.body = newBody(27.6, PINE_BRIDGE.y1)
    } else if (kind === 'lodge') {
      this.body = newBody(PINE_LODGE_PORCH.x, PINE_LODGE_PORCH.y + 1.7)
    } else if (kind === 'campfire') {
      this.body = newBody(PINE_CAMP_STAND.x, PINE_CAMP_STAND.y + 1.7)
    } else {
      this.body = newBody(PINE_CHEST.x, PINE_CHEST.y + 1.7)
    }
    this.cam.x = this.body.x
    this.cam.y = this.body.y
    this.onHud?.()
  }

  private pickEncounter(sx: number, sy: number): void {
    if (!this.encounter) return
    if (this.exitBox && sx >= this.exitBox.x && sx <= this.exitBox.x + this.exitBox.w && sy >= this.exitBox.y && sy <= this.exitBox.y + this.exitBox.h) {
      if (this.encounter.done) this.leaveEncounter()
      return
    }
    if (this.chestPop) {
      this.pickPop(sx, sy)
      return
    }
    if (this.hearBox && sx >= this.hearBox.x && sx <= this.hearBox.x + this.hearBox.w && sy >= this.hearBox.y && sy <= this.hearBox.y + this.hearBox.h) {
      const round = currentEncounter(this.encounter)
      if (round) this.onEncounter?.({ kind: 'hear', prompt: round.prompt, encounter: this.encounter.kind })
      return
    }
    if (this.encounter.done) {
      this.leaveEncounter()
      return
    }
    const box = this.encounterBoxes.find((item) => sx >= item.x && sx <= item.x + item.w && sy >= item.y && sy <= item.y + item.h)
    if (!box) return
    const tapped = tapEncounter(this.encounter, box.id)
    this.encounter = tapped.game
    if (tapped.event === 'wrong') {
      this.noteGuessMiss(3)
      this.sfx.bump()
      this.onEncounter?.({ kind: 'wrong', prompt: currentEncounter(this.encounter)?.prompt ?? '', encounter: this.encounter.kind })
    } else if (tapped.event === 'right') {
      this.noteHit()
      this.sfx.chime()
      this.onEncounter?.({ kind: 'right', prompt: box.id, encounter: this.encounter.kind })
    }
  }

  private stepPlace(dt: number): void {
    if (this.sailWait > 0) {
      this.sailWait -= dt
      if (this.sailWait <= 0) this.finishSail()
      return
    }
    if (this.doorCool <= 0 && this.nearHarbor()) {
      this.beginSail()
      return
    }
    if (this.place !== 'pinecrest' || this.doorCool > 0) return
    if (!this.bridgeFixed && Math.hypot(this.body.x - 28.3, this.body.y - PINE_BRIDGE.y1) < 0.95) {
      this.openEncounter('bridge')
      return
    }
    if (this.bridgeFixed && porchUnderfoot(PINE_CHEST.x, PINE_CHEST.y, this.body.x, this.body.y, 1.45, 1.3)) {
      this.openEncounter('chest')
      return
    }
    if (porchUnderfoot(PINE_LODGE_PORCH.x, PINE_LODGE_PORCH.y, this.body.x, this.body.y)) {
      this.openEncounter('lodge')
      return
    }
    if (porchUnderfoot(PINE_CAMP_STAND.x, PINE_CAMP_STAND.y, this.body.x, this.body.y, 1.45, 1.3)) this.openEncounter('campfire')
  }

  /** Open a five-round beach hut that asks only for these letters. */
  startPractice(letters: string[]): boolean {
    const door = buildingDoors(this.map).find((item) => item.kind === 'hut')
    if (!door) return false
    this.standOutside(door)
    this.visit = startPracticeVisit(door, letters)
    this.reel = null
    this.twins = null
    this.trace = null
    this.passportOpen = false
    this.shopOpen = false
    this.path = []
    this.keys = { left: false, right: false, up: false, down: false }
    this.sfx.door()
    document.body.dataset.hut = 'play'
    this.onHud?.()
    const round = currentRound(this.visit)
    if (round) this.onHut?.({ kind: 'ask', letter: round.target })
    return true
  }

  todayQuest(): DailyQuest {
    const date = localDate()
    const fresh = freshDaily(date, { dailyDate: this.dailyDate, dailyDone: this.dailyDone, dailyClaimed: this.dailyClaimed })
    this.dailyDate = fresh.dailyDate
    this.dailyDone = fresh.dailyDone
    this.dailyClaimed = fresh.dailyClaimed
    return buildDailyQuest(date, this.profileId, this.missedLetters, this.level)
  }

  noteDaily(activity: string): void {
    const quest = this.todayQuest()
    const step = quest.steps.find((item) => stepMatches(item, activity))
    if (!step || this.dailyDone.includes(step.id)) return
    const marked = markDailyStep({ dailyDate: this.dailyDate, dailyDone: this.dailyDone, dailyClaimed: this.dailyClaimed }, step.id)
    this.dailyDone = marked.dailyDone
    this.sfx.chime()
    const claimed = claimDailyBonus(quest, marked)
    this.dailyClaimed = claimed.saved.dailyClaimed
    if (claimed.bonus > 0) {
      this.purse += claimed.bonus
      this.dailyNote = "Today's Adventure Complete!"
      this.sfx.cheer()
      this.onPurse?.()
    }
    this.onHud?.()
  }

  goDaily(stepId: string): void {
    const quest = this.todayQuest()
    const step = quest.steps.find((item) => item.id === stepId)
    if (!step || this.dailyDone.includes(step.id)) return
    this.passportOpen = false
    delete document.body.dataset.passport
    if (step.go === 'practice') {
      this.startPractice(trickyFocus(this.missedLetters, this.level))
      return
    }
    if (step.go === 'bridge' || step.go === 'chest' || step.go === 'lodge' || step.go === 'campfire') {
      if (this.place !== 'pinecrest') this.beginSail()
      const spot =
        step.go === 'bridge'
          ? { x: 28.3, y: 20.2 }
          : step.go === 'chest'
            ? { x: PINE_CHEST.x, y: PINE_CHEST.y + 0.7 }
            : step.go === 'lodge'
              ? { x: PINE_LODGE_PORCH.x, y: PINE_LODGE_PORCH.y }
              : { x: PINE_CAMP_STAND.x, y: PINE_CAMP_STAND.y }
      if (this.place === 'pinecrest') this.teleport(spot.x, spot.y)
      return
    }
    this.visitFromPassport(step.go)
  }

  grantCoins(n: number): void {
    this.purse = Math.max(0, this.purse + n)
    this.onPurse?.()
  }

  wardrobe() {
    return {
      purse: this.purse,
      unlockedHats: this.unlockedHats.slice(),
      equippedHat: this.equippedHat,
      unlockedCompanions: this.unlockedCompanions.slice(),
      equippedCompanion: this.equippedCompanion,
    }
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
      if (e.code === 'Escape' && !e.repeat) {
        if (this.mode === 'throws') {
          if (this.round?.finished()) this.finishReward()
          return
        }
        if (this.encounter) {
          if (this.encounter.done) this.leaveEncounter()
          return
        }
        if (this.passportOpen) {
          this.passportOpen = false
          return
        }
        if (this.shopOpen) {
          this.leaveShop()
          return
        }
      }
      const k = KEY_MAP[e.code]
      if (!k) return
      e.preventDefault()
      this.sfx.unlock()
      if (this.twins) {
        if (k === 'act' && !e.repeat) this.confirmTwin()
        return
      }
      if (this.reel) {
        if (e.code === 'Escape' && !e.repeat && this.reel.done) this.leaveReel(true)
        return
      }
      if (this.shopOpen) {
        if (e.code === 'Escape' && !e.repeat) this.leaveShop()
        return
      }
      if (this.encounter) {
        if (e.code === 'Escape' && !e.repeat && this.encounter.done) this.leaveEncounter()
        return
      }
      if (this.harbor) {
        if (e.code === 'Escape' && !e.repeat && this.harbor.done) this.leaveHarbor(true)
        return
      }
      if (this.builder || this.targets || this.barn || this.bakery) {
        if (e.code === 'Escape' && !e.repeat) {
          if (this.builder?.done) this.leaveBuilder(true)
          else if (this.targets?.done) this.leaveTargets(true)
          else if (this.barn?.done) this.leaveBarn(true)
          else if (this.bakery?.done) this.leaveBakery(true)
        }
        return
      }
      if (this.passportOpen && e.code === 'Escape' && !e.repeat) {
        this.passportOpen = false
        return
      }
      if (this.visit) {
        if (k === 'left' && !e.repeat) this.moveCard(-1, 0)
        if (k === 'right' && !e.repeat) this.moveCard(1, 0)
        if (k === 'up' && !e.repeat) this.moveCard(0, -1)
        if (k === 'down' && !e.repeat) this.moveCard(0, 1)
        if (k === 'act' && !e.repeat) this.confirmHut()
        return
      }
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
        if (this.round?.finished()) this.finishReward()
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
      this.pressAt = this.t
      this.sfx.unlock()
      if (this.trace) {
        const rect = this.canvas.getBoundingClientRect()
        const sx = ((e.clientX - rect.left) / rect.width) * this.devW
        const sy = ((e.clientY - rect.top) / rect.height) * this.devH
        this.tracePointer(sx, sy, true)
        const move = (ev: PointerEvent) => {
          const box = this.canvas.getBoundingClientRect()
          this.tracePointer(((ev.clientX - box.left) / box.width) * this.devW, ((ev.clientY - box.top) / box.height) * this.devH, false)
        }
        const up = () => {
          window.removeEventListener('pointermove', move)
          window.removeEventListener('pointerup', up)
          this.finishTraceStroke()
        }
        window.addEventListener('pointermove', move)
        window.addEventListener('pointerup', up)
        return
      }
      if (this.harbor || this.pop || this.encounter || this.shopOpen || this.twins || this.visit || this.reel || this.builder || this.targets || this.barn || this.bakery || this.passportOpen) {
        const rect = this.canvas.getBoundingClientRect()
        const sx = ((e.clientX - rect.left) / rect.width) * this.devW
        const sy = ((e.clientY - rect.top) / rect.height) * this.devH
        if (this.harbor) this.pickHarbor(sx, sy)
        else if (this.pop) this.pickPop(sx, sy)
        else if (this.encounter) this.pickEncounter(sx, sy)
        else if (this.shopOpen) this.pickShop(sx, sy)
        else if (this.passportOpen) this.pickPassport(sx, sy)
        else if (this.twins) this.pickTwins(sx, sy)
        else if (this.reel) this.pickReel(sx, sy)
        else if (this.builder) this.pickBuilder(sx, sy)
        else if (this.targets) this.pickTargets(sx, sy)
        else if (this.barn) this.pickBarn(sx, sy)
        else if (this.bakery) this.pickBakery(sx, sy)
        else this.pickHut(sx, sy)
        return
      }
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
      if (this.stampBox && sx >= this.stampBox.x && sx <= this.stampBox.x + this.stampBox.w && sy >= this.stampBox.y && sy <= this.stampBox.y + this.stampBox.h) {
        this.passportOpen = true
        document.body.dataset.passport = 'open'
        this.onHud?.()
        return
      }
      if (this.purseBox && sx >= this.purseBox.x && sx <= this.purseBox.x + this.purseBox.w && sy >= this.purseBox.y && sy <= this.purseBox.y + this.purseBox.h) {
        this.openShop(false)
        return
      }
      if (this.laterTray && sx >= this.laterTray.x && sx <= this.laterTray.x + this.laterTray.w && sy >= this.laterTray.y && sy <= this.laterTray.y + this.laterTray.h) {
        if (this.beginPopRound()) return
      }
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
    if (this.level === 2 && id === 'reward') return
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
    if (this.shopOpen) return
    if (this.sailWait > 0) {
      this.stepPlace(dt)
      return
    }
    if (this.encounter) {
      if (this.chestPop) {
        this.popBurst = this.popBurst.map((life) => Math.max(0, life - dt))
        if (this.chestPop.done) {
          this.chestPop.celebrate = Math.max(0, this.chestPop.celebrate - dt)
          if (this.chestPop.celebrate <= 0) this.completePopRound()
        }
      }
      const before = this.encounter.index
      const wasDone = this.encounter.done
      this.encounter = tickEncounter(this.encounter, dt)
      if (!wasDone && this.encounter.done) this.onEncounter?.({ kind: 'done', prompt: '', encounter: this.encounter.kind })
      else if (this.encounter.index !== before && !this.encounter.done) {
        const round = currentEncounter(this.encounter)
        if (round) this.onEncounter?.({ kind: 'ask', prompt: round.prompt, encounter: this.encounter.kind })
      }
      return
    }
    if (this.reel) {
      const stepped = tickReel(this.reel, dt)
      this.reel = stepped.game
      if (stepped.event) this.onReelEvent(stepped.event)
      return
    }
    if (this.builder) {
      const before = this.builder.index
      const stepped = tickBuilder(this.builder, dt)
      this.builder = stepped.game
      if (stepped.event?.kind === 'reward') this.onBuilder?.({ kind: 'reward', word: '' })
      else if (this.builder.index !== before && !this.builder.done) {
        const word = currentBuilder(this.builder)
        if (word) this.onBuilder?.({ kind: 'ask', word: word.word })
      }
      return
    }
    if (this.barn) {
      const before = this.barn.index
      const wasDone = this.barn.done
      this.barn = tickBarn(this.barn, dt)
      if (!wasDone && this.barn.done) this.onBarn?.({ kind: 'reward', prompt: '', mode: this.barn.mode })
      else if (this.barn.index !== before && !this.barn.done) {
        const round = currentBarn(this.barn)
        if (round) this.onBarn?.({ kind: 'ask', prompt: round.prompt, mode: this.barn.mode })
      }
      return
    }
    if (this.harbor) {
      const before = this.harbor.caught
      this.harbor = tickHarbor(this.harbor, dt, this.level)
      if (this.harbor.done && before < this.harbor.caught) this.onHarbor?.({ kind: 'reward', prompt: '', target: '', mode: this.harbor.mode })
      else if (this.harbor.caught !== before && !this.harbor.done) this.onHarbor?.({ kind: 'ask', prompt: harborPrompt(this.harbor), target: this.harbor.target, mode: this.harbor.mode })
      return
    }
    if (this.pop) {
      this.popBurst = this.popBurst.map((life) => Math.max(0, life - dt))
      if (this.pop.done) {
        this.pop.celebrate = Math.max(0, this.pop.celebrate - dt)
        if (this.pop.celebrate <= 0) this.completePopRound()
      }
      return
    }
    if (this.bakery) {
      const before = this.bakery.index
      const wasDone = this.bakery.done
      this.bakery = tickBakery(this.bakery, dt)
      if (!wasDone && this.bakery.done) this.onBakery?.({ kind: 'reward', prompt: '', mode: this.bakery.mode })
      else if (this.bakery.index !== before && !this.bakery.done) {
        const round = currentBakery(this.bakery)
        if (round) this.onBakery?.({ kind: 'ask', prompt: round.word, mode: this.bakery.mode })
      }
      return
    }
    if (this.targets) {
      const stepped = tickTargets(this.targets, dt)
      this.targets = stepped.game
      if (stepped.event?.kind === 'reward') {
        this.sfx.cheer()
        this.onTargets?.({ kind: 'reward', label: '', mode: this.targets.mode, prompt: this.targets.prompt })
      } else if (stepped.event?.kind === 'hit') {
        this.sfx.chime()
        this.onTargets?.({ kind: 'hit', label: stepped.event.label, mode: this.targets.mode, prompt: this.targets.prompt })
      } else if (stepped.event?.kind === 'wrong') {
        this.noteGuessMiss(3)
        this.sfx.boing()
        this.onTargets?.({ kind: 'wrong', label: stepped.event.label, mode: this.targets.mode, prompt: this.targets.prompt })
      } else if (!this.targets.done && !this.targets.shot && this.targets.wait <= 0 && this.targetAsked !== this.targets.round) {
        this.targetAsked = this.targets.round
        this.onTargets?.({ kind: 'ask', label: this.targets.target, mode: this.targets.mode, prompt: this.targets.prompt })
      }
      return
    }
    if (this.visit) {
      const asking = this.visit.message
      this.visit = tickVisit(this.visit, dt)
      if (asking === 'yes' && this.visit.message === '') {
        const round = currentRound(this.visit)
        if (round) this.onHut?.({ kind: 'ask', letter: round.target })
      }
      return
    }
    if (this.twins) {
      const asking = this.twins.message
      this.twins = tickTwins(this.twins, dt)
      if (asking === 'yes' && this.twins.message === '') {
        const round = currentTwins(this.twins)
        if (round) this.onHut?.({ kind: 'ask', letter: round.target })
      }
      return
    }
    if (this.doorCool > 0) this.doorCool = Math.max(0, this.doorCool - dt)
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
      if (canStand(this.map, nx, this.body.y)) this.body.x = nx
      else this.knockT = 0
      if (this.knockT > 0 && canStand(this.map, this.body.x, ny)) this.body.y = ny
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
      this.stepPlace(dt)
      if (this.sailWait > 0 || this.encounter || this.place === 'pinecrest') {
        this.stepCompanion(dt)
      } else if (this.level >= 2 && this.level <= 65) this.stepLater()
      else if (this.level === 2) this.stepListen(dt)
      else if (this.level === 3 || this.level === 5) this.stepSound(dt)
      else if (this.level === 7) this.stepPictures(dt)
      else if (this.level === 8) this.stepReview(dt)
      else if (this.level === 9 || this.level === 10 || this.level === 12) this.stepMath()
      else if (this.level === 11) this.stepDigraph()
      else if (this.level === 14 || this.level === 15 || this.level === 16 || isQuestLevel(this.level)) this.stepLater()
      else {
        this.stepAlphabet(dt)
        this.stepGuide(dt)
      }
      if (this.blend) {
        this.blend.life -= dt
        if (this.blend.life <= 0) this.blend = null
      }
      this.stepGate()
      if (moved > 0.004 || this.passportOpen) this.idleFor = 0
      else this.idleFor += dt
      if (this.place === 'lanternvale' && this.doorCool <= 0 && moved > 0.004) {
        const door = doorUnderfoot(buildingDoors(this.map), this.body.x, this.body.y)
        if (door) this.enterDoor(door)
      }
      if (this.place === 'lanternvale') this.stepCompanion(dt)
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt)
    if (this.hop > 0) this.hop = Math.max(0, this.hop - dt)
    for (const key of Object.keys(this.letterShake)) {
      this.letterShake[key] = Math.max(0, this.letterShake[key] - dt)
    }
    for (const key of Object.keys(this.letterPop)) {
      this.letterPop[key] = Math.max(0, this.letterPop[key] - dt)
    }

    if (this.mode === 'hunt') this.stepHunt(dt)

    // Stops: standing on one for a moment opens it. Not during a mini-game.
    if (this.rewardBlock > 0) this.rewardBlock = Math.max(0, this.rewardBlock - dt)
    this.stepLumi(dt)
    if (this.mode === 'roam') {
      const under = spotUnderfoot(this.map, this.body)
      if (this.cool && under?.id !== this.cool) this.cool = null
      const locked = under?.id === 'reward' && (this.level === 2 || !this.meadowReady())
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
      this.levelCoins += 1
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

  private stepGate(): void {
    if (this.level !== 1) return
    const near = Math.hypot(this.body.x - (VILLAGE_GATE.x + 0.5), this.body.y - (VILLAGE_GATE.y + 0.5)) < 1.3
    if (!near) {
      this.gateTold = false
      return
    }
    if (!this.level1Done) {
      if (!this.gateTold) {
        this.gateTold = true
        this.toast('Finish every letter to open the grove')
      }
      return
    }
    if (Math.floor(this.body.x) === VILLAGE_GATE.x && Math.floor(this.body.y) === VILLAGE_GATE.y) this.onGate?.()
  }

  private letterArea(): 'desert' | 'forest' | 'meadow' | null {
    if (this.level === 3) return 'desert'
    if (this.level === 4) return 'forest'
    if (this.level === 5 || this.level === 6 || this.level === 8 || this.level === 13) return 'meadow'
    return null
  }

  private stepSound(_dt: number): void {
    const target = this.currentSound()
    if (!target) return
    const area = this.letterArea()
    const cell = this.map.letters.find((item) => item.area === area && item.letter === target)
    if (!cell || Math.hypot(cell.x + 0.5 - this.body.x, cell.y + 0.5 - this.body.y) > 0.72) return
    this.soundIndex += 1
    this.hop = 0.55
    this.letterPop[target] = 0.45
    this.levelCoins += 1
    this.sfx.chime()
    const finished = this.soundIndex >= this.soundList().length
    if (this.level === 13 && finished) {
      this.wordIndex = 0
      this.wordStep = 0
      this.onAlphabet?.({ kind: 'correct', letter: target, need: this.currentWordLetter() ?? target, found: this.soundIndex, finished: false, reward: false })
      return
    }
    if (finished) {
      if (this.level === 5) this.level5Done = true
      else this.level3Done = true
      this.sfx.cheer()
    }
    this.onAlphabet?.({
      kind: finished ? 'done' : 'correct',
      letter: target,
      need: target,
      found: this.soundIndex,
      finished,
      reward: false,
    })
    if (finished) this.onLevelComplete?.(this.level)
  }

  private activeWord(): { word: string; letters: string[] } | null {
    if (this.level === 8) {
      const item = this.review[this.reviewIndex]
      if (!item || item.kind !== 'word') return null
      return { word: item.word, letters: item.letters }
    }
    if (this.level === 13) {
      if (this.soundIndex < L13_SOUNDS.length) return null
      const word = l13Word(this.wordIndex)
      return word ? { word: word.word, letters: word.letters } : null
    }
    if (this.level !== 4 && this.level !== 6) return null
    return this.wordList()[this.wordIndex] ?? null
  }

  private stepWords(_dt: number): void {
    if (this.blend) return
    const word = this.activeWord()
    const target = this.currentWordLetter()
    if (!word || !target) return
    const area = this.letterArea()
    const cell = this.map.letters.find((item) => item.area === area && item.letter === target)
    if (!cell || Math.hypot(cell.x + 0.5 - this.body.x, cell.y + 0.5 - this.body.y) > 0.72) return
    this.hop = 0.55
    this.letterPop[target] = 0.45
    this.sfx.chime()
    this.wordStep += 1
    if (this.wordStep < word.letters.length) {
      this.onAlphabet?.({
        kind: 'correct',
        letter: target,
        need: word.letters[this.wordStep] ?? target,
        found: this.level === 8 ? this.reviewIndex : this.wordIndex,
        finished: false,
        reward: false,
      })
      return
    }
    this.blend = { word: word.word, life: 2.4 }
    this.wordStep = 0
    this.levelCoins += 1
    this.sfx.cheer()
    if (this.level === 8) {
      this.reviewIndex += 1
      const finished = this.reviewIndex >= this.review.length
      if (finished) this.level8Done = true
      this.onAlphabet?.({ kind: finished ? 'done' : 'correct', letter: word.word, need: word.word, found: this.reviewIndex, finished, reward: false })
      if (finished) this.onLevelComplete?.(8)
      return
    }
    this.wordIndex += 1
    const finished = this.wordIndex >= this.wordList().length
    if (finished && this.level === 6) this.level6Done = true
    if (finished && this.level === 13) this.level13Done = true
    this.onAlphabet?.({
      kind: finished ? 'done' : 'correct',
      letter: word.word,
      need: word.word,
      found: this.wordIndex,
      finished,
      reward: false,
    })
    if (finished) this.onLevelComplete?.(this.level)
  }

  private stepPictures(dt: number): void {
    if (this.pictureCool > 0) {
      this.pictureCool = Math.max(0, this.pictureCool - dt)
      return
    }
    const round = L7_ROUNDS[this.pictureIndex]
    if (!round) return
    for (let i = 0; i < round.choices.length; i++) {
      const spot = MEADOW_PICTURES[i]
      if (!spot || Math.hypot(spot.x - this.body.x, spot.y - this.body.y) > 0.9) continue
      const word = round.choices[i]
      if (word[0].toUpperCase() !== round.sound) {
        this.noteMiss('letter', round.sound)
        this.noteMiss('word', word)
        this.pictureCool = 0.7
        this.onAlphabet?.({ kind: 'wrong', letter: word, need: round.sound, found: this.pictureIndex, finished: false, reward: false })
        return
      }
      this.pictureIndex += 1
      this.hop = 0.55
      this.levelCoins += 1
      this.sfx.chime()
      const finished = this.pictureIndex >= L7_ROUNDS.length
      if (finished) {
        this.level7Done = true
        this.sfx.cheer()
      }
      this.onAlphabet?.({ kind: finished ? 'done' : 'correct', letter: round.sound, need: round.sound, found: this.pictureIndex, finished, reward: false })
      if (finished) this.onLevelComplete?.(7)
      return
    }
  }

  private stepReview(_dt: number): void {
    const item = this.review[this.reviewIndex]
    if (!item || item.kind === 'word') return
    const cell = this.map.letters.find((spot) => spot.area === 'meadow' && spot.letter === item.letter)
    if (!cell || Math.hypot(cell.x + 0.5 - this.body.x, cell.y + 0.5 - this.body.y) > 0.72) return
    this.reviewIndex += 1
    this.hop = 0.55
    this.letterPop[item.letter] = 0.45
    this.sfx.chime()
    const finished = this.reviewIndex >= this.review.length
    if (finished) this.level8Done = true
    this.onAlphabet?.({ kind: finished ? 'done' : 'correct', letter: item.letter, need: item.letter, found: this.reviewIndex, finished, reward: false })
    if (finished) this.onLevelComplete?.(8)
  }

  private stepMath(): void {
    if (this.level !== 9 && this.level !== 10 && this.level !== 12) return
    const need = mathAnswer(this.level, this.mathIndex)
    const spot = this.mathSpots.find((item) => item.n === need)
    if (!need || !spot || Math.hypot(spot.x + 0.5 - this.body.x, spot.y + 0.5 - this.body.y) > 0.72) return
    this.mathIndex += 1
    this.hop = 0.55
    this.levelCoins += 1
    this.sfx.chime()
    const finished = this.mathIndex >= mathRoundCount(this.level)
    if (finished && this.level === 9) this.level9Done = true
    if (finished && this.level === 10) this.level10Done = true
    if (finished && this.level === 12) this.level12Done = true
    this.onAlphabet?.({ kind: finished ? 'done' : 'correct', letter: need, need: mathAnswer(this.level, this.mathIndex) ?? need, found: this.mathIndex, finished, reward: false })
    if (finished) this.onLevelComplete?.(this.level)
  }

  private placeLevel13Spot(): void {
    const meadow = this.map.letters.filter((cell) => cell.area === 'meadow')
    const cell = meadow[0]
    const sound = this.soundIndex < L13_SOUNDS.length ? l13Sound(this.soundIndex) : null
    const word = sound ? null : l13Word(this.wordIndex)
    const label = sound === 'Q' ? 'Qu' : sound ?? word?.word ?? ''
    this.laterSpots = label && cell ? [{ n: label, x: cell.x, y: cell.y }] : []
  }

  private stepLevel13(): void {
    const spot = this.laterSpots[0]
    if (!spot || Math.hypot(spot.x + 0.5 - this.body.x, spot.y + 0.5 - this.body.y) > 0.72) return
    this.hop = 0.55
    this.levelCoins += 1
    this.sfx.chime()
    if (this.soundIndex < L13_SOUNDS.length) this.soundIndex += 1
    else this.wordIndex += 1
    const finished = this.soundIndex >= L13_SOUNDS.length && this.wordIndex >= L13_WORDS.length
    if (finished) this.level13Done = true
    this.placeLevel13Spot()
    this.onAlphabet?.({ kind: finished ? 'done' : 'correct', letter: spot.n, need: this.laterNeed() ?? spot.n, found: this.soundIndex + this.wordIndex, finished, reward: false })
    if (finished) this.onLevelComplete?.(13)
  }

  laterNeed(): string | null {
    if (this.level >= 2 && this.level <= 65) return questRound(this.level, this.mathIndex)?.find ?? null
    return null
  }

  laterPrompt(): { level: number; text: string; answer: string; ones: number; kind: string; a: number; b: number; story: string } | null {
    if (this.level >= 2 && this.level <= 65) {
      const round = questRound(this.level, this.mathIndex)
      if (!round) return null
      return { level: this.level, text: round.kind === 'story' ? round.story || round.text : round.text, answer: round.answer, ones: 0, kind: round.kind, a: round.a, b: round.b, story: round.story }
    }
    if (this.level === 14) {
      const round = l14Round(this.mathIndex)
      return round ? { level: 14, text: round.word, answer: round.blend, ones: 0, kind: 'word', a: 0, b: 0, story: '' } : null
    }
    if (this.level === 15) {
      const round = l15Round(this.mathIndex)
      return round ? { level: 15, text: `10 + ${round.ones} = ?`, answer: String(round.answer), ones: round.ones, kind: 'teen', a: 10, b: round.ones, story: '' } : null
    }
    if (this.level === 16) {
      const round = l16Round(this.mathIndex)
      return round ? { level: 16, text: round.sentence, answer: round.target, ones: 0, kind: 'story', a: 0, b: 0, story: round.sentence } : null
    }
    if (this.level >= 9 && this.level <= 50) {
      const round = questRound(this.level, this.mathIndex)
      if (!round) return null
      return { level: this.level, text: round.kind === 'story' ? round.story || round.text : round.text, answer: round.answer, ones: 0, kind: round.kind, a: round.a, b: round.b, story: round.story }
    }
    return null
  }

  readingTarget(): string | null {
    if (this.builder && !this.builder.done) return currentBuilder(this.builder)?.word ?? null
    if (this.level >= 26 && this.level <= 65) return questRound(this.level, this.mathIndex)?.speak ?? null
    if (this.level === 4 || this.level === 6) return this.wordList()[this.wordIndex]?.word ?? null
    if (this.level === 13 && this.soundIndex >= L13_SOUNDS.length) return l13Word(this.wordIndex)?.word ?? null
    if (this.level === 14) return l14Round(this.mathIndex)?.word ?? null
    if (this.level === 16) return l16Round(this.mathIndex)?.sentence ?? null
    if (this.level === 17 || this.level === 19 || this.level === 21 || this.level === 22) return questRound(this.level, this.mathIndex)?.speak ?? null
    if (this.level === 24) return questRound(24, this.mathIndex)?.story ?? null
    if (this.level === 11) return digraphAnswer(this.mathIndex)
    return null
  }

  /** A correct spoken reading counts the same as the tap or walk the child could already do. */
  acceptReading(): boolean {
    if (this.builder && !this.builder.done) {
      const word = currentBuilder(this.builder)
      if (!word) return false
      while (this.builder && !this.builder.done && this.builder.step < word.letters.length) {
        const letter: string | undefined = word.letters[this.builder.step]
        if (!letter) break
        this.builder = tapBuilder(this.builder, letter).game
      }
      return true
    }
    if (this.level === 6) {
      const word = this.activeWord()
      if (!word) return false
      this.wordStep = Math.max(0, word.letters.length - 1)
      const letter = word.letters[this.wordStep]
      const cell = this.map.letters.find((item) => item.area === 'meadow' && item.letter === letter)
      if (!cell) return false
      this.body.x = cell.x + 0.5
      this.body.y = cell.y + 0.5
      this.stepWords(0)
      return true
    }
    if (this.level === 13 && this.soundIndex >= L13_SOUNDS.length) {
      const spot = this.laterSpots[0]
      if (!spot) return false
      this.body.x = spot.x + 0.5
      this.body.y = spot.y + 0.5
      this.stepLevel13()
      return true
    }
    if (this.level === 14 || this.level === 16 || this.level === 17 || this.level === 19 || this.level === 21 || this.level === 22 || this.level === 24) {
      const need = this.laterNeed()
      const spot = this.laterSpots.find((item) => item.n === need)
      if (!spot) return false
      this.body.x = spot.x + 0.5
      this.body.y = spot.y + 0.5
      this.stepLater()
      return true
    }
    if (this.level === 11) {
      const need = digraphAnswer(this.mathIndex)
      const spot = this.digraphSpots.find((item) => item.n === need)
      if (!spot) return false
      this.body.x = spot.x + 0.5
      this.body.y = spot.y + 0.5
      this.stepDigraph()
      return true
    }
    return false
  }

  private stepLater(): void {
    if (this.pop) return
    const round = questRound(this.level, this.mathIndex)
    if (round?.kind === 'pop') {
      const need = this.laterNeed()
      const spot = need ? this.laterSpots.find((item) => item.n === need) : null
      if (!spot || Math.hypot(spot.x + 0.5 - this.body.x, spot.y + 0.5 - this.body.y) > 0.72) return
      this.beginPopRound()
      return
    }
    if (round?.kind === 'howmany') {
      const hit = this.howmanyChoices().find((spot) => Math.hypot(spot.x + 0.5 - this.body.x, spot.y + 0.5 - this.body.y) <= 0.72)
      if (!hit) return
      if (hit.n !== round.answer) {
        this.sfx.bump()
        return
      }
    }
    const need = this.laterNeed()
    const spot = this.laterSpots.find((item) => item.n === need)
    if (round?.kind !== 'howmany' && (!need || !spot || Math.hypot(spot.x + 0.5 - this.body.x, spot.y + 0.5 - this.body.y) > 0.72)) return
    this.mathIndex += 1
    this.hop = 0.55
    this.levelCoins += 1
    this.sfx.chime()
    const total = this.level >= 2 && this.level <= 65 ? questRounds(this.level).length : 0
    const finished = this.mathIndex >= total
    if (finished && this.level === 14) this.level14Done = true
    if (finished && this.level === 15) this.level15Done = true
    if (finished && this.level === 16) this.level16Done = true
    if (finished && this.level === 17) this.level17Done = true
    if (finished && this.level === 18) this.level18Done = true
    if (finished && this.level === 19) this.level19Done = true
    if (finished && this.level === 20) this.level20Done = true
    if (finished && this.level === 21) this.level21Done = true
    if (finished && this.level === 22) this.level22Done = true
    if (finished && this.level === 23) this.level23Done = true
    this.onAlphabet?.({ kind: finished ? 'done' : 'correct', letter: need ?? '', need: this.laterNeed() ?? need ?? '', found: this.mathIndex, finished, reward: false })
    if (finished) this.onLevelComplete?.(this.level)
    else this.syncPop()
  }

  mathPrompt(): { level: 9 | 10 | 12 | 15; answer: string; count: number; a: number; b: number; kind: string } | null {
    if (this.level >= 2 && this.level <= 65) return null
    if (this.level === 9) {
      const round = COUNT_ROUNDS[this.mathIndex]
      if (!round) return null
      return { level: 9, answer: String(round.count), count: round.count, a: round.count, b: 0, kind: round.kind }
    }
    if (this.level === 10) {
      const round = ADD_ROUNDS[this.mathIndex]
      if (!round) return null
      return { level: 10, answer: String(round.a + round.b), count: round.a + round.b, a: round.a, b: round.b, kind: round.kind }
    }
    if (this.level === 12) {
      const round = TAKE_ROUNDS[this.mathIndex]
      if (!round) return null
      return { level: 12, answer: String(round.a - round.b), count: round.a, a: round.a, b: round.b, kind: round.kind }
    }
    if (this.level === 15) {
      const round = l15Round(this.mathIndex)
      if (!round) return null
      return { level: 15, answer: String(round.answer), count: round.answer, a: 10, b: round.ones, kind: 'star' }
    }
    return null
  }

  digraphPrompt(): string | null {
    if (this.level >= 2 && this.level <= 65) return null
    if (this.level !== 11) return null
    return digraphAnswer(this.mathIndex)
  }

  private stepDigraph(): void {
    const need = digraphAnswer(this.mathIndex)
    const spot = this.digraphSpots.find((item) => item.n === need)
    if (!need || !spot || Math.hypot(spot.x + 0.5 - this.body.x, spot.y + 0.5 - this.body.y) > 0.72) return
    this.mathIndex += 1
    this.hop = 0.55
    this.levelCoins += 1
    this.sfx.chime()
    const finished = this.mathIndex >= DIGRAPH_ROUNDS.length
    if (finished) this.level11Done = true
    this.onAlphabet?.({ kind: finished ? 'done' : 'correct', letter: need, need: digraphAnswer(this.mathIndex) ?? need, found: this.mathIndex, finished, reward: false })
    if (finished) this.onLevelComplete?.(11)
  }

  stampCount(): number {
    return this.buildingStamps.length
  }

  private stampBuilding(id: string): void {
    this.noteDaily(id)
    if (this.buildingStamps.includes(id)) return
    this.buildingStamps.push(id)
    if (this.buildingStamps.length >= 8) this.onPassportFull?.()
  }

  noteMiss(kind: 'letter' | 'word', value: string): void {
    const list = kind === 'letter' ? this.missedLetters : this.missedWords
    const key = value.toLowerCase()
    if (list.some((item) => item.toLowerCase() === key)) return
    list.push(kind === 'letter' ? value.toUpperCase() : value.toLowerCase())
    if (list.length > 12) list.shift()
  }

  private stepListen(dt: number): void {
    const ticked = tickListen(this.listen, dt)
    this.listen = ticked.state
    const target = listenTarget(this.listen)
    if (ticked.replay && target) {
      this.onAlphabet?.({
        kind: 'hint',
        letter: target,
        need: target,
        found: this.listen.index,
        finished: false,
        reward: false,
      })
    }
    if (!target) return
    const found = new Set(this.listen.order.slice(0, this.listen.index))
    let best: { letter: string; x: number; y: number } | null = null
    let bestD = 0.72
    for (const cell of this.map.letters) {
      if (found.has(cell.letter)) continue
      const d = Math.hypot(cell.x + 0.5 - this.body.x, cell.y + 0.5 - this.body.y)
      if (d < bestD) {
        bestD = d
        best = cell
      }
    }
    if (!best) return
    const outcome = touchListen(this.listen, best.letter)
    if (outcome.kind === 'ignore' || outcome.kind === 'done') return
    this.listen = outcome.state
    if (outcome.kind === 'wrong') {
      this.bumpLetter(best)
      this.onAlphabet?.({
        kind: 'wrong',
        letter: outcome.letter,
        need: outcome.need,
        found: this.listen.index,
        finished: false,
        reward: false,
      })
      return
    }
    this.purse += 3
    this.levelCoins += 3
    this.hop = 0.55
    this.letterPop[best.letter] = 0.45
    this.burst(best.x + 0.5, best.y + 0.4, 24, ['#ffd84a', '#fff6c2', '#ff9bb4'])
    this.sfx.chime()
    this.sfx.cheer()
    this.onPurse?.()
    this.onAlphabet?.({
      kind: outcome.finished ? 'done' : 'correct',
      letter: outcome.letter,
      need: outcome.need,
      found: this.listen.index,
      finished: outcome.finished,
      reward: false,
    })
    if (outcome.finished) {
      this.level2Done = true
      this.onLevelComplete?.(2)
    }
  }

  private bumpLetter(cell: { letter: string; x: number; y: number }): void {
    this.letterShake[cell.letter] = 0.45
    const push = bounceVector(this.body.x, this.body.y, cell.x + 0.5, cell.y + 0.5, 1)
    this.knockX = push.vx
    this.knockY = push.vy
    this.knockT = KNOCK_TIME
    this.path = []
    const drop = loseCoins(this.purse)
    this.purse = drop.have
    this.levelCoins = Math.max(0, this.levelCoins - drop.lost)
    for (let i = 0; i < drop.lost; i++) {
      const a = (i / Math.max(1, drop.lost)) * Math.PI * 2
      this.lostBits.push({ x: this.body.x, y: this.body.y, vx: Math.cos(a) * 2.2, vy: -1.6 - i * 0.3, life: 0.85 })
    }
    this.shake = 0.22
    this.sfx.boing()
    this.onPurse?.()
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
    const cell = letterUnderfoot(this.map.letters, this.body.x, this.body.y, this.alpha.found, 0.72)
    if (!cell) return
    const outcome = touchAlpha(this.alpha, cell.letter)
    if (outcome.kind === 'ignore' || outcome.kind === 'done') return
    this.alpha = outcome.state
    if (outcome.kind === 'wrong') {
      this.misses += 1
      if (this.misses >= LEVEL1_HINT_AFTER_MISSES) this.alpha.hint = true
      this.bumpLetter(cell)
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
    this.misses = 0
    this.hop = 0.55
    this.letterPop[cell.letter] = 0.45
    this.progress.lit.letters = this.alpha.found
    this.levelCoins += 1
    this.burst(cell.x + 0.5, cell.y + 0.4, this.reduced ? 6 : 28, ['#ffd84a', '#fff6c2', '#ff9bb4', '#8fe3ff'])
    this.sfx.chime()
    if (outcome.finished) {
      if (!this.stickers.includes('alphabet')) this.stickers.push('alphabet')
      this.toast('You found every letter!')
      this.sfx.cheer()
    } else if (outcome.reward) {
      this.toast('The meadow is open!')
    }
    this.level1Done = rememberLevelClear(this.level1Done, outcome.finished)
    if (outcome.finished) this.syncGate()
    this.onAlphabet?.({
      kind: outcome.finished ? 'done' : 'correct',
      letter: outcome.letter,
      need: outcome.need,
      found: this.alpha.found,
      finished: outcome.finished,
      reward: outcome.reward,
    })
    if (outcome.finished) this.onLevelComplete?.(1)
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
    // A tall retina iPad was painting a 1536×2048 buffer. Cap it so the blit stays cheap.
    const dpr = Math.min(1.25, Math.max(1, window.devicePixelRatio || 1))
    const cssW = this.canvas.clientWidth || window.innerWidth
    const cssH = this.canvas.clientHeight || window.innerHeight
    const cap = cssH > 720 ? 720 / cssH : 1
    const w = Math.max(2, Math.round(cssW * cap * dpr))
    const h = Math.max(2, Math.round(cssH * cap * dpr))
    this.canvas.width = w
    this.canvas.height = h
    this.devW = w
    this.devH = h
    const s = Math.max(2, Math.round(w / (TILE * 13)))
    const next = TILE * s
    if (next !== this.tilePx) {
      this.art = null
      this.worldLayer = null
      this.worldStamp = ''
    }
    this.tilePx = next
    prepareIslandSprites(next)
    this.clamp()
  }

  private stamps(): StoryArt {
    if (!this.art || this.art.tile !== this.tilePx || this.art.theme !== this.theme) this.art = buildStory(this.tilePx, this.theme)
    return this.art
  }

  /** Ground only. Tall things stay out of this picture so the hero can walk behind them. */
  private ensureWorld(): HTMLCanvasElement {
    const bake = Math.min(this.tilePx, 64)
    const stamp = `${bake}|${this.theme}|${this.level}|${this.place}|${this.bridgeFixed}|${this.map.water.length}|${this.map.roads.length}`
    if (this.worldLayer && this.worldStamp === stamp) return this.worldLayer
    this.worldStamp = stamp
    this.groundPx = bake
    const tp = bake
    const pad = this.worldPad
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(2, (this.map.w + pad * 2) * tp)
    canvas.height = Math.max(2, (this.map.h + pad * 2) * tp)
    const g = canvas.getContext('2d')
    if (!g) {
      this.worldLayer = canvas
      return canvas
    }
    g.imageSmoothingEnabled = true
    paintOrganicGround(g, this.map, tp, pad, this.theme)
    if (!islandArtReady()) {
      const art = this.stamps()
      for (const decor of this.map.decor) {
        if (decor.tile !== 2 && decor.tile !== 29) continue
        const picture = decor.tile === 29 ? art.rock : art.flower
        const dw = decor.tile === 2 ? tp * 1.35 : tp * 0.85
        const dh = decor.tile === 2 ? tp * 0.95 : tp * 0.7
        g.drawImage(picture, (decor.x + pad) * tp + tp / 2 - dw / 2, (decor.y + pad) * tp, dw, dh)
      }
    }
    this.worldLayer = canvas
    return canvas
  }

  private clamp(): void {
    clampCamera(this.cam, this.devW / this.tilePx, this.devH / this.tilePx, this.map)
  }

  private screenX(wx: number): number {
    return (wx - this.cam.x) * this.tilePx + this.devW / 2
  }

  private screenY(wy: number): number {
    return (wy - this.cam.y) * this.tilePx + this.devH / 2
  }

  private reelLesson(): ReelLesson {
    const missed = this.missedLetters.map((letter) => letter.toUpperCase())
    if (this.level <= 1) {
      const focus = letterOf(this.alpha.found)
      const seen = Math.max(1, this.alpha.found + 1)
      const pool: string[] = []
      for (let i = 0; i < Math.min(26, seen); i++) {
        const letter = letterOf(i)
        if (letter) pool.push(letter)
      }
      return { level: this.level, focus, pool, missed }
    }
    if (this.level === 2) {
      return { level: 2, focus: this.currentListen(), pool: this.listen.order.map((letter) => letter.toUpperCase()), missed }
    }
    if (this.level === 3 || this.level === 5) {
      return { level: this.level, focus: this.currentSound(), pool: this.soundList(), missed }
    }
    if (this.level === 4 || this.level === 6) {
      const pool = this.wordList().flatMap((word) => word.letters)
      return { level: this.level, focus: this.currentWordLetter(), pool, missed }
    }
    if (this.level === 13) {
      return { level: 13, focus: this.laterNeed(), pool: this.laterSpots.map((spot) => spot.n), missed }
    }
    if (this.level === 14 || this.level === 15 || this.level === 16 || isQuestLevel(this.level)) {
      const need = this.laterNeed()
      return { level: this.level, focus: need, pool: this.laterSpots.map((spot) => spot.n), missed }
    }
    if (this.level === 7) {
      return { level: 7, focus: this.currentPictureSound(), pool: L7_ROUNDS.map((round) => round.sound), missed }
    }
    if (this.level === 9 || this.level === 10 || this.level === 12) {
      return { level: this.level, focus: mathAnswer(this.level, this.mathIndex), pool: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'], missed }
    }
    if (this.level === 11) {
      return { level: 11, focus: digraphAnswer(this.mathIndex), pool: ['sh', 'ch', 'th', 'ck'], missed }
    }
    const review = this.review.flatMap((item) => (item.kind === 'sound' ? [item.letter] : item.letters))
    return { level: 8, focus: this.shownLetter(), pool: review, missed }
  }

  private enterDoor(door: HutVisit['door']): void {
    if (door.kind === 'treehouse') {
      this.reel = startReel(this.reelLesson())
      this.visit = null
      this.twins = null
      this.trace = null
      this.path = []
      this.keys = { left: false, right: false, up: false, down: false }
      this.sfx.door()
      document.body.dataset.hut = 'play'
      document.body.dataset.reel = 'play'
      this.onHud?.()
      this.onReel?.({ kind: 'ask', letter: this.reel.target, mode: this.reel.mode })
      return
    }
    if (door.kind === 'lighthouse') {
      this.targets = null
      this.reel = null
      this.visit = null
      this.twins = null
      this.trace = null
      this.path = []
      this.keys = { left: false, right: false, up: false, down: false }
      this.sfx.door()
      document.body.dataset.hut = 'play'
      const countNeed = lighthouseCountNeed(this.level)
      if (countNeed) {
        this.builder = null
        this.pop = startPop(countNeed)
        this.popBurst = Array.from({ length: POP_BALLOONS }, () => 0)
        this.popLockUntil = 0
        this.lightPop = true
        this.gazeboPop = false
        document.body.dataset.pop = 'play'
        document.body.dataset.builder = 'play'
        this.onHud?.()
        return
      }
      this.lightPop = false
      this.builder = startBuilder(Math.random, this.level)
      document.body.dataset.builder = 'play'
      this.onHud?.()
      const word = currentBuilder(this.builder)
      if (word) this.onBuilder?.({ kind: 'ask', word: word.word })
      return
    }
    if (door.kind === 'targets') {
      this.targets = startTargets(this.reelLesson())
      this.targetAsked = 0
      this.builder = null
      this.reel = null
      this.visit = null
      this.twins = null
      this.trace = null
      this.path = []
      this.keys = { left: false, right: false, up: false, down: false }
      this.sfx.door()
      document.body.dataset.hut = 'play'
      document.body.dataset.targets = 'play'
      this.onHud?.()
      this.onTargets?.({ kind: 'ask', label: this.targets.target, mode: this.targets.mode, prompt: this.targets.prompt })
      return
    }
    if (door.kind === 'barn') {
      this.barn = startBarn(this.level)
      this.bakery = null
      this.builder = null
      this.targets = null
      this.reel = null
      this.visit = null
      this.twins = null
      this.trace = null
      this.path = []
      this.keys = { left: false, right: false, up: false, down: false }
      this.sfx.door()
      document.body.dataset.hut = 'play'
      document.body.dataset.barn = 'play'
      this.onHud?.()
      const round = currentBarn(this.barn)
      if (round) this.onBarn?.({ kind: 'ask', prompt: round.prompt, mode: this.barn.mode })
      return
    }
    if (door.kind === 'outpost') {
      this.openShop(true)
      return
    }
    if (door.kind === 'bakery') {
      this.bakery = startBakery(this.level)
      this.barn = null
      this.builder = null
      this.targets = null
      this.reel = null
      this.visit = null
      this.twins = null
      this.trace = null
      this.path = []
      this.keys = { left: false, right: false, up: false, down: false }
      this.sfx.door()
      document.body.dataset.hut = 'play'
      document.body.dataset.bakery = 'play'
      this.onHud?.()
      const round = currentBakery(this.bakery)
      if (round) this.onBakery?.({ kind: 'ask', prompt: round.word, mode: this.bakery.mode })
      return
    }
    if (door.kind === 'gazebo') {
      this.targets = null
      this.reel = null
      this.visit = null
      this.twins = null
      this.trace = null
      this.barn = null
      this.bakery = null
      this.builder = null
      this.path = []
      this.keys = { left: false, right: false, up: false, down: false }
      this.sfx.door()
      document.body.dataset.hut = 'play'
      const countNeed = gazeboCountNeed(this.level)
      if (countNeed) {
        this.pop = startPop(countNeed)
        this.popBurst = Array.from({ length: POP_BALLOONS }, () => 0)
        this.popLockUntil = 0
        this.lightPop = false
        this.gazeboPop = true
        document.body.dataset.pop = 'play'
        this.onHud?.()
        return
      }
      this.gazeboPop = false
      this.visit = startVisit(door, Math.random, this.level)
      this.onHud?.()
      const round = currentRound(this.visit)
      if (round) this.onHut?.({ kind: 'ask', letter: round.target })
      return
    }
    if (door.kind === 'cottage') {
      this.twins = startTwins(Math.random, this.level)
      this.visit = null
      this.trace = null
      this.path = []
      this.keys = { left: false, right: false, up: false, down: false }
      this.sfx.door()
      document.body.dataset.hut = 'play'
      this.onHud?.()
      const round = currentTwins(this.twins)
      if (round) this.onHut?.({ kind: 'ask', letter: round.target })
      return
    }
    this.visit = startVisit(door, Math.random, this.level)
    this.path = []
    this.keys = { left: false, right: false, up: false, down: false }
    this.sfx.door()
    document.body.dataset.hut = 'play'
    this.onHud?.()
    const round = currentRound(this.visit)
    if (round) this.onHut?.({ kind: 'ask', letter: round.target })
  }

  reelSpoken(): { letter: string; mode: 'name' | 'sound'; done: boolean } | null {
    if (!this.reel) return null
    return { letter: this.reel.target, mode: this.reel.mode, done: this.reel.done }
  }

  hutPrompt(): { letter: string; done: boolean } | null {
    if (!this.visit) return null
    const round = currentRound(this.visit)
    return { letter: round?.target ?? '', done: this.visit.done }
  }

  twinsNeed(): { target: string; cards: string[]; done: boolean } | null {
    if (!this.twins) return null
    const round = currentTwins(this.twins)
    return { target: round?.target ?? '', cards: round?.cards ?? [], done: this.twins.done }
  }

  private moveCard(dx: number, dy: number): void {
    if (!this.visit) return
    const round = currentRound(this.visit)
    if (!round) return
    const columns = round.cards.length > 9 ? 4 : 3
    const rows = Math.ceil(round.cards.length / columns)
    const row = Math.floor(this.visit.cursor / columns)
    const col = this.visit.cursor % columns
    const nextCol = (col + dx + columns) % columns
    const nextRow = (row + dy + rows) % rows
    const next = nextRow * columns + nextCol
    if (next < round.cards.length) this.visit = { ...this.visit, cursor: next }
  }

  private confirmHut(): void {
    if (!this.visit) return
    if (this.visit.done) {
      this.leaveHut()
      return
    }
    const before = this.visit
    const round = currentRound(before)
    this.visit = chooseCard(this.visit, this.visit.cursor)
    if (!round) return
    if (this.visit.message === 'yes') {
      this.noteHit()
      this.sfx.coin()
      this.onHut?.({ kind: 'right', letter: round.target })
    } else if (this.visit.message === 'try') {
      this.noteGuessMiss(round.cards.length)
      this.sfx.bump()
      this.onHut?.({ kind: 'wrong', letter: round.target })
    }
    if (this.visit.done) this.onHut?.({ kind: 'reward', letter: round.target })
  }

  private pickHut(sx: number, sy: number): void {
    if (!this.visit) return
    const exit = this.exitBox
    if (exit && sx >= exit.x && sx <= exit.x + exit.w && sy >= exit.y && sy <= exit.y + exit.h) {
      if (this.visit.done) this.leaveHut(true)
      return
    }
    const hear = this.hearBox
    if (hear && sx >= hear.x && sx <= hear.x + hear.w && sy >= hear.y && sy <= hear.y + hear.h) {
      const round = currentRound(this.visit)
      if (round) this.onHut?.({ kind: 'ask', letter: round.target })
      return
    }
    if (this.visit.done) {
      this.leaveHut(true)
      return
    }
    const hit = this.cardBoxes.findIndex((box) => sx >= box.x && sx <= box.x + box.w && sy >= box.y && sy <= box.y + box.h)
    if (hit < 0) return
    this.visit = { ...this.visit, cursor: hit }
    this.confirmHut()
  }

  private onReelEvent(event: ReelEvent): void {
    if (!this.reel) return
    if (event.kind === 'wrong') {
      this.sfx.bump()
      const missed = this.reel.lesson.missed
      if (!missed.includes(event.letter)) {
        this.reel = { ...this.reel, lesson: { ...this.reel.lesson, missed: [...missed, event.letter] } }
      }
      this.noteGuessMiss(4)
    } else if (event.kind === 'right') {
      this.noteHit()
      this.sfx.chime()
    } else if (event.kind === 'reward') {
      this.sfx.cheer()
    }
    this.onReel?.(event)
  }

  private standOutside(door: { x: number; y: number }): void {
    for (const dy of [1.5, 1.7, 1.35, 1.9, 1.15]) {
      if (!canStand(this.map, door.x, door.y + dy)) continue
      this.body.x = door.x
      this.body.y = door.y + dy
      this.cam.x = this.body.x
      this.cam.y = this.body.y
      return
    }
    this.body.x = door.x
    this.body.y = door.y
    this.cam.x = door.x
    this.cam.y = door.y
  }

  private leaveBuilder(reward = true): void {
    if (!this.builder) return
    const done = this.builder.done
    const door = buildingDoors(this.map).find((item) => item.kind === 'lighthouse')
    this.builder = null
    this.exitBox = null
    this.hearBox = null
    this.bannerBox = null
    if (door) this.standOutside(door)
    this.doorCool = 1.4
    delete document.body.dataset.hut
    delete document.body.dataset.builder
    if (reward && done) {
      this.stampBuilding('lighthouse')
      this.progress.stars += 1
      this.purse += 1
      this.sfx.chime()
      this.onPurse?.()
    }
    this.onHud?.()
  }

  private leaveTargets(reward = true): void {
    if (!this.targets) return
    const done = this.targets.done
    const door = buildingDoors(this.map).find((item) => item.kind === 'targets')
    this.targets = null
    this.exitBox = null
    this.hearBox = null
    this.bannerBox = null
    if (door) this.standOutside(door)
    this.doorCool = 1.4
    delete document.body.dataset.hut
    delete document.body.dataset.targets
    if (reward && done) {
      this.stampBuilding('targets')
      this.progress.stars += 1
      this.purse += 1
      this.sfx.chime()
      this.onPurse?.()
    }
    this.onHud?.()
  }

  private leaveBarn(reward = true): void {
    if (!this.barn) return
    const done = this.barn.done
    const door = buildingDoors(this.map).find((item) => item.kind === 'barn')
    this.barn = null
    this.exitBox = null
    this.hearBox = null
    this.bannerBox = null
    if (door) this.standOutside(door)
    this.doorCool = 1.4
    delete document.body.dataset.hut
    delete document.body.dataset.barn
    if (reward && done) {
      this.stampBuilding('barn')
      this.progress.stars += 1
      this.purse += 1
      this.sfx.chime()
      this.onPurse?.()
    }
    this.onHud?.()
  }

  private leaveBakery(reward = true): void {
    if (!this.bakery) return
    const done = this.bakery.done
    const door = buildingDoors(this.map).find((item) => item.kind === 'bakery')
    this.bakery = null
    this.exitBox = null
    this.hearBox = null
    this.bannerBox = null
    if (door) this.standOutside(door)
    this.doorCool = 1.4
    delete document.body.dataset.hut
    delete document.body.dataset.bakery
    if (reward && done) {
      this.stampBuilding('bakery')
      this.progress.stars += 1
      this.purse += 1
      this.sfx.chime()
      this.onPurse?.()
    }
    this.onHud?.()
  }

  private pickBarn(sx: number, sy: number): void {
    if (!this.barn) return
    const inside = (box: { x: number; y: number; w: number; h: number } | null) =>
      !!box && sx >= box.x && sx <= box.x + box.w && sy >= box.y && sy <= box.y + box.h
    if (inside(this.exitBox)) {
      if (this.barn.done) this.leaveBarn(true)
      return
    }
    if (inside(this.hearBox)) {
      const round = currentBarn(this.barn)
      if (round) this.onBarn?.({ kind: 'hear', prompt: round.prompt, mode: this.barn.mode })
      return
    }
    if (this.barn.done) {
      this.leaveBarn(true)
      return
    }
    const choice = hitBarn(this.barn, sx, sy, this.devW, this.devH)
    if (!choice) return
    const tapped = tapBarn(this.barn, choice)
    this.barn = tapped.game
    if (tapped.event === 'wrong') {
      this.noteGuessMiss(3)
      this.sfx.boing()
      this.onBarn?.({ kind: 'wrong', prompt: currentBarn(this.barn)?.prompt ?? '', mode: this.barn.mode })
    } else if (tapped.event === 'right') {
      this.noteHit()
      this.sfx.chime()
      this.onBarn?.({ kind: 'right', prompt: currentBarn(this.barn)?.prompt ?? '', mode: this.barn.mode })
    }
  }

  private pickBakery(sx: number, sy: number): void {
    if (!this.bakery) return
    const inside = (box: { x: number; y: number; w: number; h: number } | null) =>
      !!box && sx >= box.x && sx <= box.x + box.w && sy >= box.y && sy <= box.y + box.h
    if (inside(this.exitBox)) {
      if (this.bakery.done) this.leaveBakery(true)
      return
    }
    if (inside(this.hearBox)) {
      const round = currentBakery(this.bakery)
      if (round) this.onBakery?.({ kind: 'hear', prompt: round.word, mode: this.bakery.mode })
      return
    }
    if (this.bakery.done) {
      this.leaveBakery(true)
      return
    }
    const choice = hitBakery(this.bakery, sx, sy, this.devW, this.devH)
    if (!choice) return
    const tapped = tapBakery(this.bakery, choice)
    this.bakery = tapped.game
    if (tapped.event === 'wrong') {
      this.noteGuessMiss(currentBakery(this.bakery)?.choices.length ?? 3)
      this.sfx.boing()
      this.onBakery?.({ kind: 'wrong', prompt: currentBakery(this.bakery)?.word ?? '', mode: this.bakery.mode })
    } else if (tapped.event === 'right') {
      this.noteHit()
      this.sfx.chime()
      this.onBakery?.({ kind: 'right', prompt: currentBakery(this.bakery)?.word ?? '', mode: this.bakery.mode })
    }
  }

  private pickPassport(sx: number, sy: number): void {
    const box = this.passportClose
    if (box && sx >= box.x && sx <= box.x + box.w && sy >= box.y && sy <= box.y + box.h) {
      this.passportOpen = false
      delete document.body.dataset.passport
      this.onHud?.()
      return
    }
    const visit = this.passportVisits.find((item) => sx >= item.x && sx <= item.x + item.w && sy >= item.y && sy <= item.y + item.h)
    if (visit?.id.startsWith('daily:')) {
      this.goDaily(visit.id.slice(6))
      return
    }
    if (visit) {
      this.visitFromPassport(visit.id)
      return
    }
    this.passportOpen = false
    delete document.body.dataset.passport
    this.onHud?.()
  }

  private visitFromPassport(kind: string): void {
    this.passportOpen = false
    this.passportVisits = []
    delete document.body.dataset.passport
    if (kind === 'sail') {
      this.beginSail()
      return
    }
    const door = buildingDoors(this.map).find((item) => item.kind === kind)
    if (!door) {
      this.toast('That place is on the big island.')
      this.onHud?.()
      return
    }
    this.standOutside(door)
    this.doorCool = 1.6
    this.path = []
    this.mate.ready = false
    this.sfx.chime()
    this.burst(this.body.x, this.body.y - 0.4, this.reduced ? 8 : 22, ['#ffe08a', '#fff6c2', '#8fe3ff'])
    this.toast('Here you are!')
    this.onHud?.()
  }

  barnNeed(): { prompt: string; answer: string; mode: string; caught: number; done: boolean; busy: boolean } | null {
    if (!this.barn) return null
    const round = currentBarn(this.barn)
    return { prompt: round?.prompt ?? '', answer: round?.answer ?? '', mode: this.barn.mode, caught: this.barn.caught, done: this.barn.done, busy: this.barn.wait > 0 }
  }

  bakeryNeed(): { prompt: string; answer: string; mode: string; caught: number; done: boolean; busy: boolean } | null {
    if (!this.bakery) return null
    const round = currentBakery(this.bakery)
    return { prompt: round?.word ?? '', answer: round?.answer ?? '', mode: this.bakery.mode, caught: this.bakery.caught, done: this.bakery.done, busy: this.bakery.wait > 0 }
  }

  private pickBuilder(sx: number, sy: number): void {
    if (!this.builder) return
    const inside = (box: { x: number; y: number; w: number; h: number } | null) =>
      !!box && sx >= box.x && sx <= box.x + box.w && sy >= box.y && sy <= box.y + box.h
    if (inside(this.exitBox)) {
      if (this.builder.done) this.leaveBuilder(true)
      return
    }
    if (inside(this.hearBox)) {
      const word = currentBuilder(this.builder)
      if (word) this.onBuilder?.({ kind: 'hear', word: word.word })
      return
    }
    if (this.builder.done) {
      this.leaveBuilder(true)
      return
    }
    const letter = hitBuilderTile(this.builder, sx, sy, this.devW, this.devH)
    if (!letter) return
    const tapped = tapBuilder(this.builder, letter)
    this.builder = tapped.game
    if (tapped.event?.kind === 'wrong') {
      this.noteGuessMiss(this.builder.tiles.length)
      this.sfx.boing()
      this.onBuilder?.({ kind: 'wrong', word: currentBuilder(this.builder)?.word ?? '', letter })
    } else if (tapped.event?.kind === 'tap') {
      this.noteHit()
      this.sfx.chime()
      this.onBuilder?.({ kind: 'tap', word: currentBuilder(this.builder)?.word ?? '', letter })
    } else if (tapped.event?.kind === 'word') {
      this.sfx.cheer()
      this.onBuilder?.({ kind: 'word', word: tapped.event.word, letter })
    }
  }

  private pickTargets(sx: number, sy: number): void {
    if (!this.targets) return
    const inside = (box: { x: number; y: number; w: number; h: number } | null) =>
      !!box && sx >= box.x && sx <= box.x + box.w && sy >= box.y && sy <= box.y + box.h
    if (inside(this.exitBox)) {
      if (this.targets.done) this.leaveTargets(true)
      return
    }
    if (inside(this.hearBox)) {
      this.onTargets?.({ kind: 'hear', label: this.targets.target, mode: this.targets.mode, prompt: this.targets.prompt })
      return
    }
    if (this.targets.done) {
      this.leaveTargets(true)
      return
    }
    const id = hitTarget(this.targets, sx, sy, this.devW, this.devH, this.reduced ? 0 : this.t)
    if (id == null) return
    this.targets = tapTarget(this.targets, id)
    this.sfx.swish()
  }

  /** Page spots for the lighthouse tiles and the archery targets. */
  sideSpots(): { id: string; label: string; x: number; y: number; w: number; h: number }[] {
    const rect = this.canvas.getBoundingClientRect()
    const page = (x: number, y: number, w: number, h: number) => ({
      x: rect.left + (x / this.devW) * rect.width,
      y: rect.top + (y / this.devH) * rect.height,
      w: (w / this.devW) * rect.width,
      h: (h / this.devH) * rect.height,
    })
    if (this.builder && this.devW > 0) {
      return builderTileBoxes(this.builder, this.devW, this.devH).map((box) => ({ id: box.id, label: box.id, ...page(box.x, box.y, box.w, box.h) }))
    }
    if (this.targets && this.devW > 0) {
      return targetBoxes(this.targets, this.devW, this.devH, this.reduced ? 0 : this.t).map((box) => ({
        id: String(box.id),
        label: box.label,
        ...page(box.x - box.r, box.y - box.r, box.r * 2, box.r * 2),
      }))
    }
    if (this.barn && this.devW > 0) {
      return barnBoxes(this.barn, this.devW, this.devH).map((box) => ({ id: box.id, label: box.id, ...page(box.x, box.y, box.w, box.h) }))
    }
    if (this.bakery && this.devW > 0) {
      return bakeryBoxes(this.bakery, this.devW, this.devH).map((box) => ({ id: box.id, label: box.id, ...page(box.x, box.y, box.w, box.h) }))
    }
    if (this.encounter && this.devW > 0) {
      return this.encounterBoxes.map((box) => ({ id: box.id, label: box.id, ...page(box.x, box.y, box.w, box.h) }))
    }
    if (this.shopOpen && this.devW > 0) {
      return this.shopCards.map((box) => ({ id: box.id, label: box.id, ...page(box.x, box.y, box.w, box.h) }))
    }
    if (this.twins && this.devW > 0) {
      const round = currentTwins(this.twins)
      return this.cardBoxes.map((box, index) => ({ id: round?.cards[index] ?? String(index), label: round?.cards[index] ?? String(index), ...page(box.x, box.y, box.w, box.h) }))
    }
    if (this.visit && this.devW > 0) {
      const round = currentRound(this.visit)
      return this.cardBoxes.map((box, index) => ({ id: round?.cards[index] ?? String(index), label: round?.cards[index] ?? String(index), ...page(box.x, box.y, box.w, box.h) }))
    }
    if (this.passportOpen && this.devW > 0) {
      return this.passportVisits.map((box) => ({ id: box.id, label: box.id, ...page(box.x, box.y, box.w, box.h) }))
    }
    const spots: { id: string; label: string; x: number; y: number; w: number; h: number }[] = []
    if (this.stampBox && this.devW > 0) spots.push({ id: 'stamps', label: 'stamps', ...page(this.stampBox.x, this.stampBox.y, this.stampBox.w, this.stampBox.h) })
    if (this.purseBox && this.devW > 0) spots.push({ id: 'purse', label: 'purse', ...page(this.purseBox.x, this.purseBox.y, this.purseBox.w, this.purseBox.h) })
    return spots
  }

  builderNeed(): { word: string; next: string; step: number; done: boolean } | null {
    if (!this.builder) return null
    const word = currentBuilder(this.builder)
    return { word: word?.word ?? '', next: word?.letters[this.builder.step] ?? '', step: this.builder.step, done: this.builder.done }
  }

  targetNeed(): { label: string; mode: string; prompt: string; caught: number; done: boolean; busy: boolean } | null {
    if (!this.targets) return null
    return {
      label: this.targets.target,
      mode: this.targets.mode,
      prompt: this.targets.prompt,
      caught: this.targets.caught,
      done: this.targets.done,
      busy: !!this.targets.shot || this.targets.wait > 0,
    }
  }

  private pickReel(sx: number, sy: number): void {
    if (!this.reel) return
    const inside = (box: { x: number; y: number; w: number; h: number } | null) =>
      !!box && sx >= box.x && sx <= box.x + box.w && sy >= box.y && sy <= box.y + box.h
    if (inside(this.exitBox)) {
      if (this.reel.done) this.leaveReel(true)
      return
    }
    if (inside(this.hearBox)) {
      this.onReel?.({ kind: 'hear', letter: this.reel.target, mode: this.reel.mode })
      return
    }
    if (this.reel.done) {
      this.leaveReel(true)
      return
    }
    const id = hitReel(this.reel, sx, sy, this.devW, this.devH, this.t)
    if (id == null) return
    this.reel = castReel(this.reel, id)
    document.body.dataset.reelBusy = '1'
  }

  private leaveReel(reward = true): void {
    if (!this.reel) return
    const done = this.reel.done
    const door = buildingDoors(this.map).find((item) => item.kind === 'treehouse')
    this.reel = null
    this.exitBox = null
    this.hearBox = null
    this.bannerBox = null
    if (door) {
      const outY = door.y + 1.5
      const stand = canStand(this.map, door.x, outY)
      this.body.x = door.x
      this.body.y = stand ? outY : door.y
      this.cam.x = this.body.x
      this.cam.y = this.body.y
    }
    this.doorCool = 1.4
    delete document.body.dataset.hut
    delete document.body.dataset.reel
    delete document.body.dataset.need
    delete document.body.dataset.reelBusy
    if (reward && done) {
      this.stampBuilding('treehouse')
      this.progress.stars += 1
      this.purse += 1
      this.sfx.chime()
      this.onPurse?.()
    }
    this.onHud?.()
  }

  private leaveHut(reward = true): void {
    if (!this.visit) return
    const door = this.visit.door
    const won = this.visit.done
    const outX = door.x
    const outY = door.y + 1.5
    this.body.x = canStand(this.map, outX, outY) ? outX : door.x
    this.body.y = canStand(this.map, outX, outY) ? outY : door.y + 1.2
    this.cam.x = this.body.x
    this.cam.y = this.body.y
    this.visit = null
    this.exitBox = null
    this.hearBox = null
    this.doorCool = 1.4
    delete document.body.dataset.hut
    if (reward && won) {
      this.stampBuilding(door.kind === 'market' ? 'market' : door.kind === 'gazebo' ? 'gazebo' : 'hut')
      this.progress.stars += 1
    }
    if (reward) {
      this.progress.coins += 1
      this.levelCoins += 1
      this.purse += 1
      this.onPurse?.()
    }
    this.onHud?.()
  }

  private draw(): void {
    if (this.shopOpen) {
      this.drawShop()
      return
    }
    if (this.trace) {
      this.drawTrace()
      return
    }
    if (this.twins) {
      this.drawTwins()
      return
    }
    if (this.reel) {
      this.drawReel()
      return
    }
    if (this.builder) {
      this.drawBuilder()
      return
    }
    if (this.targets) {
      this.drawTargets()
      return
    }
    if (this.barn) {
      this.drawBarn()
      return
    }
    if (this.bakery) {
      this.drawBakery()
      return
    }
    if (this.harbor) {
      this.drawHarbor()
      return
    }
    if (this.pop) {
      this.drawPop(this.pop)
      return
    }
    if (this.visit) {
      this.drawHut()
      return
    }
    if (this.encounter) {
      this.drawEncounter()
      return
    }
    if (this.sailWait > 0) {
      this.drawSail()
      return
    }
    delete document.body.dataset.hut
    delete document.body.dataset.reel
    this.hearBox = null
    this.bannerBox = null
    const g = this.g
    if (this.shake > 0) {
      g.save()
      g.translate(Math.sin(this.t * 48) * 7, 0)
    }
    g.imageSmoothingEnabled = true
    g.fillStyle = this.theme === 'grove' ? '#6eaf62' : '#7dbe6a'
    g.fillRect(0, 0, this.devW, this.devH)
    if ((window as unknown as { __skipDraw?: boolean }).__skipDraw) {
      if (this.shake > 0) g.restore()
      return
    }
    const tp = this.tilePx
    const art = this.stamps()
    const layer = this.ensureWorld()
    const left = this.cam.x - this.devW / tp / 2
    const top = this.cam.y - this.devH / tp / 2
    const ground = this.groundPx
    const fit = ground / tp
    g.imageSmoothingEnabled = true
    g.drawImage(layer, (left + this.worldPad) * ground, (top + this.worldPad) * ground, this.devW * fit, this.devH * fit, 0, 0, this.devW, this.devH)
    drawAnimatedFoam(g, this.map, (x) => this.screenX(x), (y) => this.screenY(y), tp, this.t, { w: this.devW, h: this.devH })
    if (this.place === 'pinecrest') this.drawPinecrestWater(g, tp)
    this.drawClouds()
    g.imageSmoothingEnabled = false
    const x0 = Math.max(0, Math.floor(this.cam.x - this.devW / tp / 2) - 1)
    const x1 = Math.min(this.map.w - 1, Math.ceil(this.cam.x + this.devW / tp / 2) + 1)
    const y0 = Math.max(0, Math.floor(this.cam.y - this.devH / tp / 2) - 1)
    const y1 = Math.min(this.map.h - 1, Math.ceil(this.cam.y + this.devH / tp / 2) + 2)
    this.drawShimmer(x0, x1, y0, y1)
    this.drawPads()

    // Upright things sorted by their base so the hero walks behind and in front of them.
    type Item = { y: number; draw: () => void }
    const items: Item[] = []
    const inView = (x: number, y: number, pad = 1) => x >= x0 - pad && x <= x1 + pad && y >= y0 - pad && y <= y1 + pad
    for (const bush of this.map.bushes) {
      if (!inView(bush.x, bush.y)) continue
      const s = 0.82 + ((bush.x * 17 + bush.y * 9) % 5) * 0.08
      const bushName: IslandSpriteName = bush.kind === 'shrub' ? 'shrub' : (bush.x + bush.y) % 2 === 0 ? 'bush_a' : 'bush_b'
      items.push({
        y: bush.y + 0.85,
        draw: () => {
          const footX = this.screenX(bush.x + 0.5)
          const footY = this.screenY(bush.y + 0.85)
          const hx = this.screenX(this.body.x)
          const hy = this.screenY(this.body.y) - tp * 0.4
          const hidden = footY > hy && hy > footY - tp * 1.3 * s && Math.abs(hx - footX) < tp * 0.7 * s
          if (hidden) g.globalAlpha = 0.4
          if (!blitIsland(g, bushName, footX, footY, tp, s)) {
            g.drawImage(art.bush, footX - (tp * s) / 2, footY - tp * 0.8 * s, tp * s, tp * 0.8 * s)
          }
          if (hidden) g.globalAlpha = 1
        },
      })
    }
    for (const tree of this.map.trees) {
      if (!inView(tree.x, tree.y, 2)) continue
      const picture = tree.kind === 'palm' ? art.palm : tree.kind === 'leaf' ? art.leaf : tree.kind === 'pine' ? art.pine : art.autumn
      const palms: IslandSpriteName[] = ['palm_a', 'palm_b', 'palm_c']
      const leaves: IslandSpriteName[] = ['tree_a', 'tree_b']
      const painted: IslandSpriteName =
        tree.kind === 'cactus' ? 'cactus' : tree.kind === 'palm' ? palms[(tree.x * 3 + tree.y) % 3] : leaves[(tree.x + tree.y) % 2]
      const s = 0.9 + Math.min(0.25, Math.max(0, tree.scale - 0.78) * 0.4)
      const sway = tree.kind === 'palm' && !this.reduced ? Math.sin(this.t * 1.4 + tree.x) * tp * 0.07 : 0
      items.push({
        y: tree.y + 0.95,
        draw: () => {
          const cx = this.screenX(tree.x + 0.5)
          const base = this.screenY(tree.y + 0.95)
          const hidden = Math.hypot(this.body.x - (tree.x + 0.5), this.body.y - (tree.y + 0.95)) < (tree.kind === 'palm' ? 1.7 : 1.35) && this.body.y < tree.y + 1.3
          if (hidden) {
            g.globalAlpha = 0.4
            this.heroVeil = true
          }
          if (tree.kind === 'pine') {
            const pine = outpostArt('pine-tree.webp')
            const scale = 0.85 + Math.min(0.3, Math.max(0, tree.scale - 0.85))
            const h = tp * 2.7 * scale
            const w = pine ? h * (pine.width / pine.height) : tp * 1.5 * scale
            g.fillStyle = 'rgba(28, 42, 24, 0.28)'
            g.beginPath()
            g.ellipse(cx, base - tp * 0.04, w * 0.34, tp * 0.16 * scale, 0, 0, Math.PI * 2)
            g.fill()
            if (pine) g.drawImage(pine, cx - w / 2, base - h, w, h)
            else g.drawImage(picture, cx - w / 2, base - h, w, h)
          } else if (!blitIsland(g, painted, cx, base, tp, s, sway)) {
            const w = tp * 1.4 * s
            const h = tp * (tree.kind === 'palm' ? 2.4 : 2) * s
            g.drawImage(picture, cx - w / 2 + sway, base - h, w, h)
          }
          if (hidden) g.globalAlpha = 1
        },
      })
    }
    for (const prop of this.map.props) {
      if (!inView(prop.x, prop.y, 3)) continue
      const painted: IslandSpriteName =
        prop.kind === 'lighthouse'
          ? 'lighthouse'
          : prop.kind === 'treehouse'
            ? 'treehouse'
            : prop.kind === 'boat'
              ? 'sailboat'
            : prop.kind === 'dock' || prop.kind === 'sail'
              ? 'dock'
                : prop.kind === 'falls'
                  ? 'waterfall_cliff'
                  : prop.kind === 'market'
                    ? 'market'
                    : prop.kind === 'cottage'
                      ? 'cottage'
                      : prop.kind === 'targets'
                        ? 'gazebo'
                        : 'gazebo'
      const bob = prop.kind === 'boat' && !this.reduced ? Math.sin(this.t * 1.6 + prop.x) * tp * 0.05 : 0
      const foot = prop.kind === 'dock' ? prop.y - 0.15 : prop.y
      items.push({
        y: prop.kind === 'dock' ? prop.y - 0.45 : foot,
        draw: () => {
          const footX = this.screenX(prop.x)
          const footY = this.screenY(foot) + bob
          if (prop.kind === 'targets') this.drawRangeProp(footX, footY, tp)
          else if (prop.kind === 'barn') this.drawBarnProp(footX, footY, tp)
          else if (prop.kind === 'bakery') this.drawBakeryProp(footX, footY, tp)
          else if (prop.kind === 'outpost') this.drawOutpostProp(footX, footY, tp)
          else if (prop.kind === 'sail' || prop.kind === 'dock') {
            // The T-head is painted with the pier on the shared centerline.
          }
          else if (prop.kind === 'chest') this.drawChestProp(footX, footY, tp)
          else if (prop.kind === 'lodge') this.drawLodgeProp(footX, footY, tp)
          else if (prop.kind === 'campfire') this.drawCampProp(footX, footY, tp)
          else blitIsland(g, painted, footX, footY, tp, prop.kind === 'boat' ? 0.95 : 1)
        },
      })
    }
    const decorSprite: Record<number, IslandSpriteName> = {
      2: 'flowers',
      29: 'rock_a',
      30: 'rock_b',
      31: 'rock_c',
      32: 'coral',
      33: 'shell_scallop',
    }
    for (const decor of this.map.decor) {
      const painted = decorSprite[decor.tile]
      if (painted && islandArtReady()) {
        if (!inView(decor.x, decor.y, 1)) continue
        const scale = painted === 'shell_scallop' ? 0.5 : painted === 'flowers' ? 0.85 : 0.8
        items.push({
          y: decor.y + 0.7,
          draw: () => blitIsland(g, painted, this.screenX(decor.x + 0.5), this.screenY(decor.y + 0.7), tp, scale),
        })
        continue
      }
      if (decor.tile === 2 || decor.tile === 29) continue
      if (!inView(decor.x, decor.y, 1)) continue
      const tile = decor.tile
      const picture = tile === 81 ? art.fence : tile === 95 ? art.post : tile === 96 ? art.reed : art.flower
      const dw = tp
      const dh = tile === 95 ? tp * 1.3 : tp
      items.push({
        y: decor.y + 0.9,
        draw: () => g.drawImage(picture, this.screenX(decor.x + 0.5) - dw / 2, this.screenY(decor.y), dw, dh),
      })
    }
    for (const house of this.map.houses) {
      if (!inView(house.x + 1, house.y + 1, 2)) continue
      const picture = house.roof === 'red' ? art.houseRed : art.houseBlue
      const hut: IslandSpriteName = house.roof === 'red' ? 'hut_a' : 'hut_b'
      items.push({
        y: house.y + 2.95,
        draw: () => {
          const footX = this.screenX(house.x + 1.5)
          const footY = this.screenY(house.y + 2.95)
          if (!blitIsland(g, hut, footX, footY, tp, 1)) {
            g.drawImage(picture, this.screenX(house.x), this.screenY(house.y) - tp * 0.15, tp * 3, tp * 3.1)
          }
        },
      })
    }
    for (const sign of this.map.signs) {
      if (!inView(sign.x, sign.y)) continue
      items.push({ y: sign.y + 1, draw: () => g.drawImage(art.sign, this.screenX(sign.x), this.screenY(sign.y) - tp * 0.2, tp, tp * 1.2) })
    }
    if (this.level === 7) {
      const round = L7_ROUNDS[this.pictureIndex]
      round?.choices.forEach((word, index) => {
        const spot = MEADOW_PICTURES[index]
        if (!spot || !inView(spot.x, spot.y, 2)) return
        items.push({
          y: spot.y,
          draw: () => {
            drawWordPicture(g, word, this.screenX(spot.x), this.screenY(spot.y) - tp * 0.35, tp * 1.25)
          },
        })
      })
    }
    if (this.level === 1 && inView(VILLAGE_GATE.x, VILLAGE_GATE.y)) {
      items.push({
        y: VILLAGE_GATE.y + 1,
        draw: () => {
          g.drawImage(art.sign, this.screenX(VILLAGE_GATE.x), this.screenY(VILLAGE_GATE.y) - tp * 0.35, tp, tp * 1.3)
          g.fillStyle = '#24312b'
          g.font = `700 ${Math.round(tp * 0.42)}px Palatino, serif`
          g.textAlign = 'center'
          g.textBaseline = 'middle'
          g.fillText('2', this.screenX(VILLAGE_GATE.x + 0.5), this.screenY(VILLAGE_GATE.y + 0.15))
          if (!this.level1Done) g.drawImage(art.fence, this.screenX(VILLAGE_GATE.x), this.screenY(VILLAGE_GATE.y + 0.35), tp, tp)
        },
      })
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
          g.drawImage(art.coin, this.screenX(coin.x) - tp * 0.22, this.screenY(coin.y) - tp * 0.28, tp * 0.55, tp * 0.55)
          g.globalAlpha = 1
        },
      })
    }
    for (const bit of this.lostBits) {
      items.push({
        y: bit.y,
        draw: () => {
          g.globalAlpha = Math.max(0, bit.life)
          g.drawImage(art.coin, this.screenX(bit.x) - tp * 0.18, this.screenY(bit.y) - tp * 0.18, tp * 0.4, tp * 0.4)
          g.globalAlpha = 1
        },
      })
    }
    const howmany = this.howmanyChoices()
    if (howmany.length) {
      for (const spot of howmany) {
        if (!inView(spot.x, spot.y, 3)) continue
        items.push({
          y: spot.y + 0.6,
          draw: () => this.drawLetter(spot.n, spot.x, spot.y, false, tp, 'post'),
        })
      }
    } else {
      const pickup = this.activePickup()
      if (pickup && inView(pickup.x, pickup.y, 3)) {
        const theme = this.level >= 2 ? 'post' : this.map.letters.find((cell) => cell.letter === pickup.n)?.theme
        items.push({
          y: pickup.y + 0.6,
          draw: () => this.drawLetter(pickup.n, pickup.x, pickup.y, false, tp, theme),
        })
      }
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
    if (this.equippedCompanion && this.mate.ready) items.push({ y: this.mate.y, draw: () => this.drawCompanion() })
    items.push({ y: this.body.y, draw: () => this.drawHero() })
    items.sort((a, b) => a.y - b.y)
    this.heroVeil = false
    for (const it of items) it.draw()
    if (this.heroVeil) this.drawHero()
    const howmanyTop = this.howmanyChoices()
    if (howmanyTop.length) {
      for (const spot of howmanyTop) this.drawLetter(spot.n, spot.x, spot.y, false, this.tilePx, 'post')
    } else {
      const topPickup = this.activePickup()
      if (topPickup) {
        const theme = this.level >= 2 ? 'post' : this.map.letters.find((cell) => cell.letter === topPickup.n)?.theme
        this.drawLetter(topPickup.n, topPickup.x, topPickup.y, false, this.tilePx, theme)
      }
    }
    this.drawAmbience()
    this.drawLanterns()

    // Particles above everything.
    for (const p of this.particles) {
      g.globalAlpha = Math.max(0, Math.min(1, p.life / 0.4))
      g.fillStyle = p.color
      const s = p.size * (tp / 16)
      g.beginPath()
      g.arc(this.screenX(p.x), this.screenY(p.y), Math.max(2, s), 0, Math.PI * 2)
      g.fill()
    }
    g.globalAlpha = 1

    this.drawLetterGuide()
    if (this.blend) this.drawBlend()
    this.drawPrompt()
    this.drawHud()
    this.drawHintArrow()
    const round = this.round
    if (this.mode === 'throws' && round) round.draw(g, this.devW, this.devH)
    if (this.shake > 0) g.restore()
  }

  /** A few moving highlights. Their places are chosen once with the ponds. */
  private drawShimmer(x0: number, x1: number, y0: number, y1: number): void {
    const g = this.g
    const tp = this.tilePx
    g.save()
    g.lineCap = 'round'
    g.strokeStyle = 'rgba(255,255,255,0.85)'
    g.lineWidth = Math.max(1.25, tp * 0.035)
    for (const glint of this.map.glints) {
      if (glint.x < x0 - 1 || glint.x > x1 + 1 || glint.y < y0 - 1 || glint.y > y1 + 1) continue
      const phase = this.t * 1.5 + glint.phase
      g.globalAlpha = 0.22 + 0.18 * Math.sin(phase)
      const x = this.screenX(glint.x)
      const y = this.screenY(glint.y) + Math.sin(phase) * tp * 0.05
      g.beginPath()
      g.moveTo(x, y)
      g.quadraticCurveTo(x + tp * 0.22, y - tp * 0.08, x + tp * 0.44, y)
      g.stroke()
    }
    g.restore()
    if (!this.map.island.length || this.reduced) return
    const poly = this.map.island
    g.save()
    g.fillStyle = 'rgba(255,255,255,0.55)'
    for (let i = 0; i < poly.length; i += 8) {
      const p = poly[i]
      const dx = p.x - 30
      const dy = p.y - 18
      const len = Math.hypot(dx, dy) || 1
      const wave = Math.sin(i * 0.7 + this.t * 1.4) * 0.08
      const x = this.screenX(p.x + (dx / len) * (0.35 + wave))
      const y = this.screenY(p.y + (dy / len) * (0.35 + wave))
      g.globalAlpha = 0.25 + 0.2 * Math.sin(this.t * 1.5 + i)
      g.beginPath()
      g.ellipse(x, y, tp * 0.16, tp * 0.05, i * 0.2, 0, Math.PI * 2)
      g.fill()
    }
    g.restore()
    if (this.reduced) return
    g.save()
    for (const pond of this.map.ponds) {
      if (pond.cx < x0 - 2 || pond.cx > x1 + 2 || pond.cy < y0 - 2 || pond.cy > y1 + 2) continue
      for (let i = 0; i < 3; i++) {
        const phase = this.t * 1.3 + i * 1.7 + pond.salt
        const x = this.screenX(pond.cx + Math.cos(phase) * pond.rx * 0.35)
        const y = this.screenY(pond.cy + Math.sin(phase * 0.8) * pond.ry * 0.28)
        g.globalAlpha = 0.18 + 0.12 * Math.sin(phase)
        g.strokeStyle = 'rgba(255,255,255,0.9)'
        g.lineWidth = Math.max(1, tp * 0.03)
        g.beginPath()
        g.ellipse(x, y, tp * (0.22 + i * 0.06), tp * 0.06, 0, 0, Math.PI * 2)
        g.stroke()
      }
    }
    g.restore()
  }

  overviewURL(): string {
    const canvas = document.createElement('canvas')
    canvas.width = 768
    canvas.height = 1024
    const g = canvas.getContext('2d')
    if (!g) return ''
    g.fillStyle = SEA_COLOR
    g.fillRect(0, 0, canvas.width, canvas.height)
    const layer = this.ensureWorld()
    g.imageSmoothingEnabled = true
    const scale = Math.min(canvas.width / layer.width, canvas.height / layer.height)
    const dw = layer.width * scale
    const dh = layer.height * scale
    const ox = (canvas.width - dw) / 2
    const oy = (canvas.height - dh) / 2
    g.drawImage(layer, ox, oy, dw, dh)
    const tp = this.groundPx
    const pad = this.worldPad
    const mini = Math.max(8, tp * scale)
    const sx = (wx: number) => ox + (wx + pad) * tp * scale
    const sy = (wy: number) => oy + (wy + pad) * tp * scale
    const paint = (name: IslandSpriteName, x: number, y: number, spriteScale = 1) => {
      blitIsland(g, name, sx(x), sy(y), mini, spriteScale)
    }
    for (const tree of this.map.trees) {
      const palms: IslandSpriteName[] = ['palm_a', 'palm_b', 'palm_c']
      const leaves: IslandSpriteName[] = ['tree_a', 'tree_b']
      const name: IslandSpriteName =
        tree.kind === 'cactus' ? 'cactus' : tree.kind === 'palm' ? palms[(tree.x * 3 + tree.y) % 3] : leaves[(tree.x + tree.y) % 2]
      paint(name, tree.x + 0.5, tree.y + 0.95, tree.kind === 'cactus' ? 0.8 : 0.95)
    }
    for (const bush of this.map.bushes) {
      paint(bush.kind === 'shrub' ? 'shrub' : (bush.x + bush.y) % 2 === 0 ? 'bush_a' : 'bush_b', bush.x + 0.5, bush.y + 0.85, 0.7)
    }
    for (const bit of this.map.decor) {
      const name: IslandSpriteName | null = bit.tile === 2 ? 'flowers' : bit.tile === 29 ? 'rock_a' : bit.tile === 30 ? 'rock_b' : bit.tile === 31 ? 'rock_c' : null
      if (name) paint(name, bit.x + 0.5, bit.y + 0.7, 0.55)
    }
    for (const house of this.map.houses) paint(house.roof === 'red' ? 'hut_a' : 'hut_b', house.x + 1.5, house.y + 2.95)
    for (const prop of this.map.props) {
      if (prop.kind === 'targets') {
        this.drawRangeProp(sx(prop.x), sy(prop.y), mini * 1.7, g)
        continue
      }
      if (prop.kind === 'barn') {
        this.drawBarnProp(sx(prop.x), sy(prop.y), mini * 1.6, g)
        continue
      }
      if (prop.kind === 'bakery') {
        this.drawBakeryProp(sx(prop.x), sy(prop.y), mini * 1.6, g)
        continue
      }
      if (prop.kind === 'outpost') {
        this.drawOutpostProp(sx(prop.x), sy(prop.y), mini * 1.6, g)
        continue
      }
      if (prop.kind === 'dock' || prop.kind === 'sail') {
        g.fillStyle = '#c4894a'
        g.fillRect(sx(prop.x) - mini * 0.28, sy(prop.y) - mini * 1.15, mini * 0.56, mini * 2.3)
        continue
      }
      const name: IslandSpriteName =
        prop.kind === 'lighthouse' ? 'lighthouse' : prop.kind === 'treehouse' ? 'treehouse' : prop.kind === 'falls' ? 'waterfall_cliff' : prop.kind === 'boat' ? 'sailboat' : prop.kind === 'cottage' ? 'cottage' : prop.kind === 'market' ? 'market' : 'gazebo'
      paint(name, prop.x, prop.y)
    }
    const pickup = this.activePickup()
    if (pickup) paint('post', pickup.x + 0.5, pickup.y + 0.82, 0.7)
    return canvas.toDataURL('image/png')
  }

  private drawPads(): void {
    const g = this.g
    for (const s of this.map.spots) {
      const cx = this.screenX(s.x + 0.5)
      const cy = this.screenY(s.y + 0.55)
      const pulse = 1 + Math.sin(this.t * 3) * 0.06
      const locked = s.id === 'reward' && !this.meadowReady()
      const art = this.stamps()
      const tp = this.tilePx
      if (!locked) {
        g.fillStyle = `rgba(255, 214, 90, ${0.35 * pulse})`
        g.beginPath()
        g.arc(cx, cy, tp * 0.42, 0, Math.PI * 2)
        g.fill()
      }
      g.drawImage(art.sign, cx - tp * 0.42, cy - tp * 0.85, tp * 0.84, tp * 1.05)
      g.fillStyle = '#24312b'
      g.font = `700 ${Math.round(tp * 0.28)}px Palatino, serif`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(locked ? '…' : 'Aa', cx, cy - tp * 0.42)
      if (locked) g.drawImage(art.fence, cx - tp * 0.48, cy - tp * 0.05, tp * 0.96, tp * 0.62)
      if (this.dw.id === s.id && this.dw.t > 0) {
        g.strokeStyle = '#3e6b4f'
        g.lineWidth = Math.max(4, this.tilePx / 10)
        g.beginPath()
        g.arc(cx, cy, this.tilePx * 0.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, this.dw.t / DWELL_SECONDS))
        g.stroke()
      }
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
    const art = this.stamps()
    const x = this.screenX(this.lumi.x)
    const y = this.screenY(this.lumi.y + Math.sin(this.t * 4) * 0.08)
    const s = this.tilePx * 0.7
    g.drawImage(art.lumi, x - s / 2, y - s / 2, s, s)
  }

  private drawHero(): void {
    const g = this.g
    const art = this.stamps()
    const frame = this.body.walkClock > 0 ? Math.floor(this.body.walkClock) % 2 : 0
    const fx = this.screenX(this.body.x)
    const fy = this.screenY(this.body.y)
    const bob = this.reduced || this.body.walkClock <= 0 ? 0 : Math.abs(Math.sin((this.body.walkClock * Math.PI) / 2)) * -this.tilePx * 0.06
    const hop = this.hop > 0 ? -Math.sin((1 - this.hop / 0.55) * Math.PI) * this.tilePx * 0.45 : 0
    if (drawPaintedHero(g, this.hero, this.body.facing, frame, fx, fy + bob + hop, this.tilePx)) {
      this.drawHat(fx, fy + bob + hop, this.body.facing)
      return
    }
    const src = heroSource(this.body.facing, this.body.walkClock > 0 ? Math.floor(this.body.walkClock) % 4 : 0)
    const who: StoryWho = this.hero
    const picture = art.hero[who][src.sx / 16][src.sy / 16]
    const w = this.tilePx
    const h = this.tilePx * 1.45
    g.save()
    g.fillStyle = 'rgba(36, 49, 32, 0.28)'
    g.beginPath()
    g.ellipse(fx, fy, this.tilePx * 0.32, this.tilePx * 0.11, 0, 0, Math.PI * 2)
    g.fill()
    g.imageSmoothingEnabled = true
    g.drawImage(picture, fx - w / 2, fy - h + this.tilePx * 0.15 + bob + hop, w, h)
    g.restore()
    this.drawHat(fx, fy + bob + hop, this.body.facing)
  }

  private drawLetter(letter: string, x: number, y: number, found: boolean, tp: number, themeId = 'coconut'): void {
    const g = this.g
    const theme = themeById(themeId)
    const art = this.stamps()
    const cx = this.screenX(x + 0.5)
    const bob = this.reduced ? 0 : Math.sin(this.t * (theme.motion === 'shimmer' ? 2.4 : 2) + x) * tp * 0.08
    const pop = this.letterPop[letter] ?? 0
    const scale = 1 + (pop > 0 ? Math.sin((1 - pop / 0.45) * Math.PI) * 0.18 : 0)
    const footY = this.screenY(y + 0.82) + bob
    const pulse = this.reduced ? 0.34 : 0.28 + 0.14 * Math.sin(this.t * 2.1 + x * 0.7)
    g.fillStyle = `rgba(255, 236, 170, ${pulse})`
    g.beginPath()
    g.arc(cx, footY - tp * 0.32, tp * 0.48, 0, Math.PI * 2)
    g.fill()
      const token: IslandSpriteName =
      theme.id === 'shell' ? 'shell_scallop' : theme.id === 'rock' ? 'rock_a' : theme.id === 'post' ? 'post' : theme.id === 'stump' ? 'stump' : theme.id === 'stone' ? 'rock_c' : 'coconut'
    const painted = blitIsland(g, token, cx, footY, tp, scale)
    if (!painted) {
      const picture = theme.id === 'shell' ? (found ? art.shellOpen : art.shell) : found ? art.coconutOpen : art.coconut
      g.drawImage(picture, cx - tp * 0.5 * scale, footY - tp * 0.85 * scale, tp * 1.0 * scale, tp * 0.85 * scale)
    }
    if (!found) {
      const shake = (this.letterShake[letter] ?? 0) > 0 ? Math.sin(this.t * 40) * tp * 0.06 : 0
      const ly = footY - tp * (theme.id === 'post' ? 1.44 : theme.id === 'stump' ? 0.58 : 0.32)
      if (theme.contrast === 'light-on-dark') {
        const shade = g.createRadialGradient(cx, ly, tp * 0.04, cx, ly, tp * 0.5)
        shade.addColorStop(0, 'rgba(48, 24, 10, 0.5)')
        shade.addColorStop(1, 'rgba(48, 24, 10, 0)')
        g.fillStyle = shade
        g.beginPath()
        g.arc(cx, ly, tp * 0.5, 0, Math.PI * 2)
        g.fill()
      }
      drawGlyph(g, letter, cx + shake, ly, tp * theme.letter * (letter.length > 5 ? 0.42 : letter.length > 2 ? 0.55 : letter.length > 1 ? 0.78 : 1), {
        fill: theme.ink,
        stroke: theme.stroke,
        strokeWidth: Math.max(2, tp * 0.032),
        shadow: theme.contrast === 'light-on-dark',
      })
    }
  }

  private drawBlend(): void {
    const blend = this.blend
    if (!blend) return
    const g = this.g
    const w = Math.min(this.devW * 0.7, 420)
    const h = Math.min(this.devH * 0.42, 320)
    const x = (this.devW - w) / 2
    const y = (this.devH - h) / 2
    g.save()
    g.fillStyle = 'rgba(40, 24, 12, 0.35)'
    g.fillRect(0, 0, this.devW, this.devH)
    g.fillStyle = '#fff6e0'
    g.beginPath()
    g.roundRect(x, y, w, h, 18)
    g.fill()
    g.lineWidth = 5
    g.strokeStyle = '#6b3d22'
    g.stroke()
    drawWordPicture(g, blend.word, this.devW / 2, y + h * 0.38, h * 0.42)
    g.fillStyle = '#4a2810'
    g.font = `700 ${Math.round(h * 0.16)}px "Trebuchet MS", sans-serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(blend.word, this.devW / 2, y + h * 0.78)
    g.restore()
  }

  private drawClouds(): void {
    if (this.reduced) return
    const g = this.g
    g.save()
    g.fillStyle = 'rgba(255, 255, 255, 0.08)'
    for (let i = 0; i < 3; i++) {
      const drift = ((this.t * 8 + i * 280) % (this.devW + 220)) - 80
      const y = 36 + i * 28
      g.beginPath()
      g.ellipse(drift, y, 70 + i * 16, 18, 0, 0, Math.PI * 2)
      g.ellipse(drift + 36, y + 4, 46, 14, 0, 0, Math.PI * 2)
      g.fill()
    }
    g.restore()
  }

  private drawLetterGuide(): void {
    if (this.mode !== 'roam') return
    const pickup = this.activePickup()
    const cell = pickup ? { x: pickup.x, y: pickup.y } : null
    if (!cell) return
    const g = this.g
    const tp = this.tilePx
    const steps = 5
    for (let i = 1; i <= steps; i++) {
      const t = i / (steps + 1)
      const x = this.body.x + (cell.x + 0.5 - this.body.x) * t
      const y = this.body.y + (cell.y + 0.4 - this.body.y) * t
      const twinkle = 0.35 + 0.45 * Math.sin(this.t * 4 + i)
      g.globalAlpha = Math.max(0, twinkle)
      g.fillStyle = '#fff4c4'
      g.beginPath()
      g.arc(this.screenX(x), this.screenY(y), tp * 0.08, 0, Math.PI * 2)
      g.fill()
    }
    g.globalAlpha = 1
  }

  private drawReel(): void {
    const game = this.reel
    if (!game) return
    document.body.dataset.hut = game.done ? 'reward' : 'play'
    document.body.dataset.reel = game.done ? 'reward' : 'play'
    document.body.dataset.need = game.target
    document.body.dataset.reelMode = game.mode
    document.body.dataset.round = String(game.caught)
    document.body.dataset.reelBusy = game.cast || game.wait > 0 ? '1' : '0'
    document.body.dataset.floats = game.floats.map((float) => float.glyph).join('')
    const g = this.g
    const w = this.devW
    const h = this.devH
    const water = { x: w * 0.0, y: h * 0.16, w, h: h * 0.84 }
    const deckH = h * 0.18
    if (!this.paintCover(g, 'treehouse-interior.webp', w, h)) {
      g.fillStyle = '#8ec8d8'
      g.fillRect(0, 0, w, h)
      const sea = g.createLinearGradient(0, water.y, 0, h)
      sea.addColorStop(0, '#d5e7b0')
      sea.addColorStop(0.16, '#8ed0c4')
      sea.addColorStop(0.48, '#3c97be')
      sea.addColorStop(1, '#165e8c')
      g.fillStyle = sea
      g.fillRect(0, water.y, w, h - water.y)
    }
    this.paintTierPill(g, w)
    g.save()
    for (let i = 0; i < 8; i++) {
      const y = water.y + 28 + i * (h * 0.085)
      const shift = Math.sin(this.t * 0.4 + i * 0.8) * 16
      g.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.38)' : 'rgba(18, 70, 96, 0.16)'
      g.lineWidth = i % 2 === 0 ? 2 : 3
      g.beginPath()
      g.moveTo(0, y)
      g.bezierCurveTo(w * 0.28, y + 10 + shift, w * 0.62, y - 12 - shift, w, y + 3)
      g.stroke()
    }
    g.fillStyle = 'rgba(255, 248, 220, 0.35)'
    for (let i = 0; i < 14; i++) {
      const spark = (this.t * 0.15 + i * 0.37) % 1
      const sx = ((i * 97) % 100) / 100 * w
      const sy = water.y + 40 + ((i * 53) % 70) / 100 * (h * 0.55)
      g.globalAlpha = 0.15 + 0.35 * Math.sin(this.t * 1.4 + i)
      g.beginPath()
      g.ellipse(sx, sy + spark * 8, 7, 2.2, 0.2, 0, Math.PI * 2)
      g.fill()
    }
    g.restore()
    const boxes = reelBoxes(game, w, h, this.reduced ? 0 : this.t)
    const hooked = game.cast ? boxes.find((box) => box.id === game.cast?.id) : undefined
    for (const box of boxes) {
      const fish = game.floats.find((float) => float.id === box.id)
      const rising = game.cast?.kind === 'reel' && game.cast.id === box.id ? Math.min(1, game.cast.t / REEL_PULL) : 0
      const hookedWrong = game.cast?.kind === 'splash' && game.cast.id === box.id
      const flee = hookedWrong && game.cast && game.cast.t > 0.5 ? Math.min(1, (game.cast.t - 0.5) / 0.42) : 0
      const face0 = (fish?.vx ?? 1) >= 0 ? 1 : -1
      const dart = flee > 0 ? (face0 >= 0 ? 1 : -1) : 0
      const x = box.x + (hookedWrong && flee === 0 ? Math.sin((game.cast?.t ?? 0) * 36) * box.r * 0.28 : 0) + dart * flee * w * 0.72
      const y = box.y + (deckH - 8 - box.y) * rising + (hookedWrong && flee === 0 ? Math.cos((game.cast?.t ?? 0) * 30) * box.r * 0.16 : 0) - flee * 18
      const face = dart !== 0 ? dart : face0
      g.save()
      g.strokeStyle = 'rgba(255,255,255,0.45)'
      g.lineWidth = 2
      for (let ring = 0; ring < 2; ring++) {
        const wave = ((this.t * 0.28 + ring * 0.45 + box.id) % 1)
        g.globalAlpha = 0.4 * (1 - wave)
        g.beginPath()
        g.ellipse(x - face * box.r * 0.2, y + box.r * 0.55, box.r * (0.7 + wave * 0.55), box.r * (0.16 + wave * 0.08), 0, 0, Math.PI * 2)
        g.stroke()
      }
      g.restore()
      const tone = FISH_TONES[(box.id - 1) % FISH_TONES.length] ?? FISH_TONES[0]
      const spriteName = FISH_SPRITES[(box.id - 1) % FISH_SPRITES.length] ?? FISH_SPRITES[0]
      drawLetterFish(g, x, y, box.r, face, this.t * 8 + box.id, tone, fish?.glyph ?? '', spriteName)
      box.y = y
      box.x = x + face * box.r * 1.05
    }
    if (!game.cast) {
      const bobX = w * 0.5
      const bobY = deckH + 36 + Math.sin(this.t * 2.2) * 5
      g.strokeStyle = '#6b3d22'
      g.lineWidth = 3
      g.beginPath()
      g.moveTo(bobX, deckH - 8)
      g.quadraticCurveTo(bobX + 10, (deckH + bobY) / 2, bobX, bobY)
      g.stroke()
      g.fillStyle = '#d4543c'
      g.beginPath()
      g.arc(bobX, bobY, 9, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#fff6e0'
      g.beginPath()
      g.arc(bobX, bobY + 4, 7, 0, Math.PI)
      g.fill()
    }
    if (game.cast && hooked) {
      const drop = game.cast.kind === 'drop' ? Math.min(1, game.cast.t / REEL_DROP) : 1
      const hookY = deckH + (hooked.y - deckH) * drop
      g.save()
      g.strokeStyle = '#6b3d22'
      g.lineWidth = 4
      g.lineCap = 'round'
      g.beginPath()
      g.moveTo(hooked.x, deckH - 6)
      g.quadraticCurveTo(hooked.x + 16, (deckH + hookY) / 2, hooked.x, hookY)
      g.stroke()
      g.strokeStyle = '#c48b4a'
      g.lineWidth = 7
      g.beginPath()
      g.arc(hooked.x - 14, hookY + 10, 16, Math.PI * 1.2, Math.PI * 0.08, true)
      g.stroke()
      if (game.cast.kind === 'splash') {
        const spread = Math.min(1, game.cast.t / 0.5)
        g.strokeStyle = 'rgba(255,255,255,0.8)'
        g.globalAlpha = 1 - spread * 0.4
        g.beginPath()
        g.ellipse(hooked.x, hooked.y + hooked.r * 0.4, hooked.r * (0.5 + spread), hooked.r * 0.22, 0, 0, Math.PI * 2)
        g.stroke()
        if (game.cast.t > 0.5) {
          g.globalAlpha = 1 - (game.cast.t - 0.5) / 0.42
          g.beginPath()
          g.ellipse(hooked.x, hooked.y + hooked.r * 0.2, hooked.r * 0.9, hooked.r * 0.28, 0, 0, Math.PI * 2)
          g.stroke()
        }
      }
      if (game.cast.kind === 'reel') {
        g.fillStyle = '#ffd84a'
        for (let i = 0; i < 6; i++) {
          const a = this.t * 3 + i
          g.globalAlpha = 0.35 + 0.4 * Math.sin(this.t * 6 + i)
          g.beginPath()
          g.arc(hooked.x + Math.cos(a) * hooked.r * 1.2, hooked.y + Math.sin(a) * hooked.r * 0.8, 4, 0, Math.PI * 2)
          g.fill()
        }
        g.globalAlpha = 1
        g.fillStyle = '#ffe08a'
        g.font = `700 ${Math.round(hooked.r * 0.7)}px "Trebuchet MS", sans-serif`
        g.textAlign = 'center'
        g.fillText('★', hooked.x, hooked.y - hooked.r * 1.3 - game.cast.t * 28)
      }
      g.restore()
    }
    if (!outpostArt('treehouse-interior.webp')) {
      const plankH = deckH / 5
      const woods = ['#d7a15a', '#c4843c', '#e2b56e', '#b57234', '#c99248']
      for (let i = 0; i < 5; i++) {
        g.fillStyle = woods[i % woods.length] ?? '#c99248'
        g.fillRect(0, i * plankH, w, plankH - 2)
        g.strokeStyle = 'rgba(255, 236, 200, 0.28)'
        g.lineWidth = 1.5
        g.beginPath()
        g.moveTo(0, i * plankH + 5)
        g.quadraticCurveTo(w * 0.4, i * plankH + 2, w, i * plankH + 6)
        g.stroke()
        g.strokeStyle = 'rgba(90, 48, 18, 0.18)'
        g.beginPath()
        g.moveTo(0, i * plankH + plankH * 0.65)
        g.quadraticCurveTo(w * 0.55, i * plankH + plankH * 0.45, w, i * plankH + plankH * 0.7)
        g.stroke()
      }
      g.fillStyle = 'rgba(48, 24, 8, 0.35)'
      g.fillRect(0, deckH - 8, w, 22)
      g.fillStyle = '#6b3d22'
      g.fillRect(0, deckH - 18, w, 16)
      g.fillStyle = '#a56b3c'
      g.fillRect(0, deckH - 18, w, 4)
      const posts = 8
      for (let i = 0; i < posts; i++) {
        const x = 22 + i * ((w - 44) / (posts - 1))
        g.fillStyle = '#7a4a28'
        g.fillRect(x, deckH - 52, 16, 54)
        g.fillStyle = '#c48b4a'
        g.fillRect(x - 2, deckH - 58, 20, 8)
      }
      g.strokeStyle = '#e7c48a'
      g.lineWidth = 3
      g.beginPath()
      g.moveTo(20, deckH - 36)
      for (let i = 0; i < posts; i++) {
        const x = 30 + i * ((w - 44) / (posts - 1))
        g.quadraticCurveTo(x - 30, deckH - 28, x, deckH - 36)
      }
      g.stroke()
    }
    const cssW = this.canvas.clientWidth || w
    const cssH = this.canvas.clientHeight || h
    const banner = reelBanner(w, h, cssW, cssH)
    this.bannerBox = banner
    const bannerW = banner.w
    const bannerH = banner.h
    const bannerX = banner.x
    const bannerY = banner.y
    g.save()
    g.shadowColor = 'rgba(60, 30, 10, 0.28)'
    g.shadowBlur = 12
    g.shadowOffsetY = 4
    g.fillStyle = '#fff6e0'
    g.beginPath()
    g.roundRect(bannerX, bannerY, bannerW, bannerH, 18)
    g.fill()
    g.shadowColor = 'transparent'
    g.lineWidth = 4
    g.strokeStyle = '#6b3d22'
    g.stroke()
    g.fillStyle = '#4a2810'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    const bannerMid = bannerX + bannerW / 2
    g.font = `700 ${Math.round(Math.min(bannerH * 0.34, bannerW / 16))}px "Trebuchet MS", sans-serif`
    const reelLine = reelPrompt(game)
    document.body.dataset.prompt = reelLine
    g.fillText(reelLine, bannerMid, bannerY + bannerH * 0.4)
    this.paintStars(g, bannerMid, bannerY + bannerH * 0.78, game.caught)
    g.restore()
    if (game.done) this.paintCelebration(g, w, h, 'Great job! +1 Star +1 Coin')
    if (game.done) {
      g.save()
      g.fillStyle = '#ffd84a'
      g.strokeStyle = '#6b3d22'
      g.lineWidth = 4
      const cx = w / 2
      const cy = h * 0.5
      g.beginPath()
      for (let i = 0; i < 10; i++) {
        const radius = i % 2 === 0 ? 54 : 24
        const angle = -Math.PI / 2 + (i * Math.PI) / 5
        const px = cx + Math.cos(angle) * radius
        const py = cy + Math.sin(angle) * radius
        if (i === 0) g.moveTo(px, py)
        else g.lineTo(px, py)
      }
      g.closePath()
      g.fill()
      g.stroke()
      g.fillStyle = '#4a2810'
      g.font = `700 ${Math.round(h * 0.04)}px "Trebuchet MS", sans-serif`
      g.textAlign = 'center'
      g.fillText('You reeled them all in', cx, cy + 92)
      g.restore()
    }
    const buttons = reelButtons(w, h)
    this.exitBox = this.reel?.done ? buttons.exit : null
    this.hearBox = buttons.hear
    const paintButton = (box: { x: number; y: number; w: number; h: number }, label: string) => {
      g.save()
      g.shadowColor = 'rgba(40, 20, 8, 0.3)'
      g.shadowBlur = 8
      g.shadowOffsetY = 3
      g.fillStyle = '#8a5a32'
      g.beginPath()
      g.roundRect(box.x, box.y, box.w, box.h, 14)
      g.fill()
      g.shadowColor = 'transparent'
      g.lineWidth = 3
      g.strokeStyle = '#4a2810'
      g.stroke()
      g.fillStyle = '#fff6e0'
      g.font = `700 ${Math.round(box.h * 0.34)}px "Trebuchet MS", sans-serif`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(label, box.x + box.w / 2, box.y + box.h / 2)
      g.restore()
    }
    if (this.reel?.done) paintButton(buttons.exit, 'Exit')
    paintButton(buttons.hear, 'Hear again')
  }

  private paintStars(g: CanvasRenderingContext2D, cx: number, cy: number, filled: number): void {
    for (let i = 0; i < 5; i++) {
      const pop = i === filled - 1 && !this.reduced ? 1 + 0.18 * Math.max(0, Math.sin(this.t * 8)) : 1
      const r = 7 * pop
      const x = cx + (i - 2) * 22
      g.beginPath()
      for (let p = 0; p < 10; p++) {
        const radius = p % 2 === 0 ? r : r * 0.42
        const angle = -Math.PI / 2 + (p * Math.PI) / 5
        const px = x + Math.cos(angle) * radius
        const py = cy + Math.sin(angle) * radius
        if (p === 0) g.moveTo(px, py)
        else g.lineTo(px, py)
      }
      g.closePath()
      g.fillStyle = i < filled ? '#e0a020' : 'rgba(74, 40, 16, 0.22)'
      g.fill()
      if (i < filled) {
        g.strokeStyle = '#8a5a12'
        g.lineWidth = 1.5
        g.stroke()
      }
    }
  }

  private paintCelebration(g: CanvasRenderingContext2D, w: number, h: number, text: string): void {
    const cardW = Math.min(w * 0.72, 420)
    const cardH = Math.max(88, h * 0.12)
    const x = (w - cardW) / 2
    const y = h * 0.46
    g.save()
    g.shadowColor = 'rgba(60, 30, 10, 0.28)'
    g.shadowBlur = 16
    g.shadowOffsetY = 6
    g.fillStyle = '#fff6e0'
    g.beginPath()
    g.roundRect(x, y, cardW, cardH, 20)
    g.fill()
    g.shadowColor = 'transparent'
    g.lineWidth = 4
    g.strokeStyle = '#e0a020'
    g.stroke()
    g.fillStyle = '#4a2810'
    g.font = `700 ${Math.round(cardH * 0.32)}px "Trebuchet MS", sans-serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(text, w / 2, y + cardH / 2)
    g.restore()
  }

  /** Hear again stays on listening rounds and hides on math and counting. */
  hearAgain(): boolean {
    if (this.bakery) return this.bakery.mode === 'digraph' && !this.bakery.done
    if (this.barn) return this.barn.mode !== 'bond' && !this.barn.done
    if (this.targets) return this.targets.mode !== 'math' && !this.targets.done
    if (this.encounter) return this.encounter.kind !== 'chest' && this.encounter.kind !== 'campfire' && !this.encounter.done
    if (this.lightPop || this.pop) return false
    if (this.harbor) return this.harbor.mode !== 'count' && !this.harbor.done
    if (this.builder || this.reel || this.visit || this.twins) return true
    if (this.mode === 'throws') return this.round?.id === 'throws' || this.round?.id === 'targets' || this.round?.id === 'fishing'
    const later = this.laterPrompt()
    if (this.pop || this.chestPop) return false
    if (later && (later.kind === 'add' || later.kind === 'take' || later.kind === 'missing' || later.kind === 'skip' || later.kind === 'array' || later.kind === 'pop' || later.kind === 'howmany')) return false
    return true
  }

  throwsNeed(): { target: string; hoops: { letter: string; x: number; y: number; r: number }[]; phase: string; score: number; done: boolean } | null {
    return this.round?.need?.() ?? null
  }

  private paintSideButtons(prompt: string, caught: number, done: boolean, doneText: string, hear = true): void {
    const g = this.g
    const w = this.devW
    const h = this.devH
    const cssW = this.canvas.clientWidth || w
    const cssH = this.canvas.clientHeight || h
    const banner = reelBanner(w, h, cssW, cssH)
    this.bannerBox = banner
    g.save()
    g.fillStyle = '#fff6e0'
    g.strokeStyle = '#6b3d22'
    g.lineWidth = 4
    g.beginPath()
    g.roundRect(banner.x, banner.y, banner.w, banner.h, 18)
    g.fill()
    g.stroke()
    g.fillStyle = '#4a2810'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = `700 ${Math.round(Math.min(banner.h * 0.34, banner.w / 16))}px "Trebuchet MS", sans-serif`
    document.body.dataset.prompt = prompt
    g.fillText(prompt, banner.x + banner.w / 2, banner.y + banner.h * 0.4)
    this.paintStars(g, banner.x + banner.w / 2, banner.y + banner.h * 0.78, caught)
    g.restore()
    if (done) this.paintCelebration(g, w, h, doneText)
    const buttons = reelButtons(w, h)
    this.exitBox = done ? buttons.exit : null
    this.hearBox = hear ? buttons.hear : null
    const paintButton = (box: { x: number; y: number; w: number; h: number }, label: string) => {
      g.fillStyle = '#8a5a32'
      g.strokeStyle = '#4a2810'
      g.lineWidth = 3
      g.beginPath()
      g.roundRect(box.x, box.y, box.w, box.h, 14)
      g.fill()
      g.stroke()
      g.fillStyle = '#fff6e0'
      g.font = `700 ${Math.round(box.h * 0.34)}px "Trebuchet MS", sans-serif`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(label, box.x + box.w / 2, box.y + box.h / 2)
    }
    if (done) paintButton(buttons.exit, 'Exit')
    if (hear) paintButton(buttons.hear, 'Hear again')
  }

  private drawBuilder(): void {
    const game = this.builder
    if (!game) return
    document.body.dataset.hut = game.done ? 'reward' : 'play'
    document.body.dataset.builder = game.done ? 'reward' : 'play'
    const word = currentBuilder(game)
    document.body.dataset.need = word?.letters[game.step] ?? ''
    document.body.dataset.round = String(game.index)
    const g = this.g
    const w = this.devW
    const h = this.devH
    const slots = builderSlotLayout(w, h, word?.letters.length ?? 3)
    const glow = game.glow > 0 ? game.glow : game.done ? 0.85 : 0.12
    this.paintLighthouseScene(g, w, h, slots.y, glow)
    this.paintTierPill(g, w)
    for (let i = 0; i < (word?.letters.length ?? 3); i++) {
      const x = slots.x + i * (slots.size + slots.gap)
      const active = !game.done && i === game.step
      const slotTile = outpostArt('wood-tile.webp')
      if (slotTile) {
        g.imageSmoothingEnabled = true
        g.drawImage(slotTile, x, slots.y, slots.size, slots.size)
      } else {
        g.fillStyle = i < game.step ? '#ffe7a8' : '#fffaf0'
        g.strokeStyle = '#6b3d22'
        g.lineWidth = 3
        g.beginPath()
        g.roundRect(x, slots.y, slots.size, slots.size, 12)
        g.fill()
        g.stroke()
      }
      if (active) {
        const pulse = this.reduced ? 4 : 4 + Math.sin(this.t * 5) * 2
        g.strokeStyle = '#e0a020'
        g.lineWidth = pulse
        g.beginPath()
        g.roundRect(x - 6, slots.y - 6, slots.size + 12, slots.size + 12, 16)
        g.stroke()
      }
      if (word && i < game.step) {
        g.fillStyle = '#3a220e'
        g.font = `700 ${Math.round(slots.size * 0.55)}px "Trebuchet MS", sans-serif`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText(word.letters[i], x + slots.size / 2, slots.y + slots.size / 2)
      }
    }
    for (const box of builderTileBoxes(game, w, h)) {
      const shake = game.shake > 0 && game.shakeTile === box.id ? Math.sin(this.t * 40) * 6 : 0
      const tile = outpostArt('wood-tile.webp')
      if (tile) {
        g.imageSmoothingEnabled = true
        g.drawImage(tile, box.x + shake, box.y, box.w, box.h)
      } else {
        g.fillStyle = '#f6e2b4'
        g.strokeStyle = '#6b3d22'
        g.lineWidth = 4
        g.beginPath()
        g.roundRect(box.x + shake, box.y, box.w, box.h, 14)
        g.fill()
        g.stroke()
        g.fillStyle = 'rgba(255, 248, 230, 0.55)'
        g.beginPath()
        g.roundRect(box.x + shake + 8, box.y + 7, box.w - 16, box.h * 0.22, 8)
        g.fill()
      }
      g.fillStyle = '#3a220e'
      g.font = `700 ${Math.round(box.h * 0.48)}px "Trebuchet MS", sans-serif`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(box.id, box.x + box.w / 2 + shake, box.y + box.h / 2 + 2)
    }
    const prompt = game.done ? 'The lighthouse is lit!' : 'Build the word'
    this.paintSideButtons(prompt, game.done ? 5 : game.index, game.done, 'Great job! +1 Star +1 Coin')
  }

  private paintLighthouseScene(g: CanvasRenderingContext2D, w: number, h: number, shoreY: number, glow: number): void {
    if (this.paintCover(g, 'lighthouse-interior.webp', w, h)) return
    const sky = g.createLinearGradient(0, 0, 0, h * 0.62)
    sky.addColorStop(0, '#6f8fb8')
    sky.addColorStop(0.38, '#f0b27a')
    sky.addColorStop(0.72, '#f6d7a2')
    sky.addColorStop(1, '#f3c98a')
    g.fillStyle = sky
    g.fillRect(0, 0, w, h)
    g.fillStyle = 'rgba(255, 236, 196, 0.55)'
    g.beginPath()
    g.arc(w * 0.78, h * 0.2, Math.min(w, h) * 0.07, 0, Math.PI * 2)
    g.fill()
    const horizon = Math.min(shoreY - 36, h * 0.46)
    const sea = g.createLinearGradient(0, horizon, 0, shoreY + 40)
    sea.addColorStop(0, '#7eb7c8')
    sea.addColorStop(0.45, '#3e8eae')
    sea.addColorStop(1, '#2a6f8c')
    g.fillStyle = sea
    g.fillRect(0, horizon, w, h - horizon)
    g.strokeStyle = 'rgba(255, 248, 230, 0.45)'
    g.lineWidth = 2
    for (let i = 0; i < 5; i++) {
      const y = horizon + 16 + i * 14
      g.beginPath()
      g.moveTo(0, y)
      g.bezierCurveTo(w * 0.25, y + 6, w * 0.6, y - 5, w, y + 2)
      g.stroke()
    }
    g.fillStyle = '#e7c48a'
    g.beginPath()
    g.moveTo(0, shoreY + 28)
    g.quadraticCurveTo(w * 0.3, shoreY - 8, w * 0.62, shoreY + 18)
    g.quadraticCurveTo(w * 0.84, shoreY + 36, w, shoreY + 10)
    g.lineTo(w, h)
    g.lineTo(0, h)
    g.closePath()
    g.fill()
    const cx = w * 0.5
    const base = shoreY + 8
    const top = Math.max(h * 0.16, base - Math.min(h * 0.42, 280))
    const beamY = top + 28
    if (glow > 0.2) {
      g.save()
      g.globalAlpha = 0.18 + glow * 0.45
      const sweep = this.reduced ? 0 : Math.sin(this.t * 1.4) * h * 0.06
      const beam = g.createLinearGradient(cx, beamY, w * 0.08, beamY - 30)
      beam.addColorStop(0, '#ffe7a0')
      beam.addColorStop(1, 'rgba(255, 220, 120, 0)')
      g.fillStyle = beam
      g.beginPath()
      g.moveTo(cx, beamY)
      g.lineTo(w * 0.02, beamY - h * 0.08 + sweep)
      g.lineTo(w * 0.02, beamY + h * 0.05 + sweep)
      g.closePath()
      g.fill()
      g.beginPath()
      g.moveTo(cx, beamY)
      g.lineTo(w * 0.98, beamY - h * 0.06 - sweep)
      g.lineTo(w * 0.98, beamY + h * 0.07 - sweep)
      g.closePath()
      g.fill()
      g.restore()
    }
    g.fillStyle = '#8d8478'
    g.beginPath()
    g.moveTo(cx - 46, base)
    g.lineTo(cx - 34, base - 22)
    g.lineTo(cx + 34, base - 22)
    g.lineTo(cx + 48, base)
    g.closePath()
    g.fill()
    g.save()
    g.beginPath()
    g.moveTo(cx - 28, base - 18)
    g.lineTo(cx - 18, top + 36)
    g.lineTo(cx + 18, top + 36)
    g.lineTo(cx + 28, base - 18)
    g.closePath()
    g.clip()
    const towerH = base - 18 - (top + 36)
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 === 0 ? '#f7f1e6' : '#c4503a'
      g.fillRect(cx - 32, top + 36 + (towerH * i) / 6, 64, towerH / 6 + 1)
    }
    g.restore()
    g.strokeStyle = '#6b3d22'
    g.lineWidth = 3
    g.beginPath()
    g.moveTo(cx - 28, base - 18)
    g.lineTo(cx - 18, top + 36)
    g.lineTo(cx + 18, top + 36)
    g.lineTo(cx + 28, base - 18)
    g.closePath()
    g.stroke()
    g.fillStyle = '#d9c4a0'
    g.fillRect(cx - 26, top + 30, 52, 8)
    g.strokeRect(cx - 26, top + 30, 52, 8)
    g.strokeStyle = '#6b3d22'
    g.lineWidth = 2
    for (let i = 0; i < 7; i++) {
      const rx = cx - 24 + i * 8
      g.beginPath()
      g.moveTo(rx, top + 30)
      g.lineTo(rx, top + 18)
      g.stroke()
    }
    g.beginPath()
    g.moveTo(cx - 26, top + 18)
    g.lineTo(cx + 26, top + 18)
    g.stroke()
    g.fillStyle = glow > 0.35 ? '#ffe08a' : '#f3e2b0'
    g.fillRect(cx - 14, top + 4, 28, 26)
    g.strokeStyle = '#6b3d22'
    g.strokeRect(cx - 14, top + 4, 28, 26)
    g.beginPath()
    g.moveTo(cx, top + 4)
    g.lineTo(cx, top + 30)
    g.moveTo(cx - 14, top + 17)
    g.lineTo(cx + 14, top + 17)
    g.stroke()
    g.fillStyle = '#8a3b2c'
    g.beginPath()
    g.moveTo(cx - 18, top + 4)
    g.lineTo(cx, top - 14)
    g.lineTo(cx + 18, top + 4)
    g.closePath()
    g.fill()
    g.stroke()
  }

  private drawTargets(): void {
    const game = this.targets
    if (!game) return
    document.body.dataset.hut = game.done ? 'reward' : 'play'
    document.body.dataset.targets = game.done ? 'reward' : 'play'
    document.body.dataset.need = game.target
    document.body.dataset.round = String(game.caught)
    document.body.dataset.targetBusy = game.shot || game.wait > 0 ? '1' : '0'
    const g = this.g
    const w = this.devW
    const h = this.devH
    this.paintTargetRange(g, w, h)
    this.paintTierPill(g, w)
    if (game.mode === 'math') {
      const groupY = h * 0.22
      const dot = Math.max(22, Math.min(w, h) * 0.034)
      const span = (count: number) => {
        const cols = Math.min(5, Math.max(1, count))
        return (cols - 1) * dot * 2.3 + dot * 2
      }
      if (game.countB > 0) {
        const gap = Math.max(28, dot * 2.4)
        const sign = 22
        const total = span(game.countA) + gap + sign + gap + span(game.countB)
        const left = w * 0.5 - total / 2
        this.paintCountGroup(g, game.countA, left + span(game.countA) / 2, groupY, dot)
        g.fillStyle = '#4a2810'
        g.font = `700 ${Math.round(h * 0.04)}px "Trebuchet MS", sans-serif`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText(game.prompt.includes('-') ? '−' : '+', left + span(game.countA) + gap + sign / 2, groupY)
        this.paintCountGroup(g, game.countB, left + span(game.countA) + gap + sign + gap + span(game.countB) / 2, groupY, dot)
      } else {
        this.paintCountGroup(g, game.countA, w * 0.5, groupY, dot)
      }
    }
    const boxes = targetBoxes(game, w, h, this.reduced ? 0 : this.t)
    for (const box of boxes) {
      const bounce = game.bounce > 0 && game.bounceId === box.id ? Math.sin(this.t * 36) * 8 : 0
      const spin = game.burst > 0 && box.label === game.target ? (0.7 - game.burst) * 1.4 : 0
      const x = box.x + bounce
      g.fillStyle = 'rgba(48, 28, 12, 0.22)'
      g.beginPath()
      g.ellipse(x + 6, box.y + h * 0.16, box.r * 0.7, 7, 0, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#8a5a32'
      g.fillRect(x - 7, box.y + box.r * 0.2, 14, h * 0.16)
      g.fillStyle = '#c49258'
      g.fillRect(x - 7, box.y + box.r * 0.2, 5, h * 0.16)
      const targetArt = outpostArt('archery-target.webp')
      g.save()
      g.translate(x, box.y)
      g.rotate(spin)
      if (targetArt) {
        const size = box.r * 2.15
        g.imageSmoothingEnabled = true
        g.drawImage(targetArt, -size / 2, -size / 2, size, size)
      } else {
        g.fillStyle = '#fffaf0'
        g.beginPath()
        g.arc(0, 0, box.r, 0, Math.PI * 2)
        g.fill()
        g.strokeStyle = '#5a3218'
        g.lineWidth = 5
        g.stroke()
        g.fillStyle = '#c44732'
        g.beginPath()
        g.arc(0, 0, box.r * 0.68, 0, Math.PI * 2)
        g.fill()
        g.fillStyle = '#fffaf0'
        g.beginPath()
        g.arc(0, 0, box.r * 0.4, 0, Math.PI * 2)
        g.fill()
        g.fillStyle = '#c44732'
        g.beginPath()
        g.arc(0, 0, box.r * 0.16, 0, Math.PI * 2)
        g.fill()
      }
      g.font = `800 ${Math.round(box.r * (box.label.length > 2 ? 0.38 : 0.52))}px "Trebuchet MS", sans-serif`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillStyle = '#3a220e'
      g.fillText(box.label, 0, 1)
      g.restore()
      if (game.burst > 0 && box.label === game.target) {
        g.fillStyle = '#ffe08a'
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2 + this.t
          g.beginPath()
          g.arc(x + Math.cos(ang) * box.r * 1.2, box.y + Math.sin(ang) * box.r * 1.2, 4, 0, Math.PI * 2)
          g.fill()
        }
      }
    }
    if (game.shot) {
      const box = boxes.find((item) => item.id === game.shot?.id)
      if (box) {
        const t = Math.min(1, game.shot.t / 0.38)
        const ax = w * 0.5 + (box.x - w * 0.5) * t
        const ay = h * 0.86 + (box.y - h * 0.86) * t
        const ang = Math.atan2(box.y - h * 0.86, box.x - w * 0.5)
        g.save()
        g.translate(ax, ay)
        g.rotate(ang)
        g.strokeStyle = '#6b3d22'
        g.lineWidth = 5
        g.beginPath()
        g.moveTo(-22, 0)
        g.lineTo(8, 0)
        g.stroke()
        g.fillStyle = '#d4543c'
        g.beginPath()
        g.moveTo(16, 0)
        g.lineTo(4, -7)
        g.lineTo(4, 7)
        g.closePath()
        g.fill()
        g.restore()
      }
    }
    const prompt = game.done
      ? 'Five bullseyes!'
      : game.mode === 'math'
        ? game.prompt.includes('?') || game.prompt.includes(',')
          ? game.prompt
          : game.countB > 0
            ? `${game.prompt} = ?`
            : 'How many?'
        : game.mode === 'sound'
          ? 'Listen, then tap'
          : singleLetter(game.target)
            ? LISTEN_LETTER
            : 'Listen and find the word!'
    this.paintSideButtons(prompt, game.caught, game.done, 'Great job! +1 Star +1 Coin', game.mode !== 'math')
  }

  private paintTargetRange(g: CanvasRenderingContext2D, w: number, h: number): void {
    if (this.paintCover(g, 'range-interior.webp', w, h)) return
    const sky = g.createLinearGradient(0, 0, 0, h * 0.55)
    sky.addColorStop(0, '#8ec8ef')
    sky.addColorStop(0.55, '#f3d7a4')
    sky.addColorStop(1, '#f6e2b0')
    g.fillStyle = sky
    g.fillRect(0, 0, w, h)
    g.fillStyle = 'rgba(255, 250, 240, 0.88)'
    for (const cloud of [
      [w * 0.18, h * 0.16, 46],
      [w * 0.62, h * 0.12, 38],
      [w * 0.84, h * 0.2, 32],
    ] as const) {
      g.beginPath()
      g.ellipse(cloud[0], cloud[1], cloud[2], cloud[2] * 0.42, 0, 0, Math.PI * 2)
      g.ellipse(cloud[0] + cloud[2] * 0.55, cloud[1] + 4, cloud[2] * 0.62, cloud[2] * 0.34, 0, 0, Math.PI * 2)
      g.fill()
    }
    g.fillStyle = '#8fbf78'
    g.beginPath()
    g.moveTo(0, h * 0.42)
    g.quadraticCurveTo(w * 0.2, h * 0.3, w * 0.42, h * 0.4)
    g.quadraticCurveTo(w * 0.7, h * 0.28, w, h * 0.4)
    g.lineTo(w, h * 0.52)
    g.lineTo(0, h * 0.52)
    g.closePath()
    g.fill()
    g.fillStyle = '#6fa35f'
    g.beginPath()
    g.moveTo(0, h * 0.48)
    g.quadraticCurveTo(w * 0.28, h * 0.4, w * 0.55, h * 0.47)
    g.quadraticCurveTo(w * 0.8, h * 0.4, w, h * 0.46)
    g.lineTo(w, h * 0.56)
    g.lineTo(0, h * 0.56)
    g.closePath()
    g.fill()
    for (let i = 0; i < 9; i++) {
      const x = w * (0.04 + i * 0.115)
      const y = h * 0.4 + (i % 2) * 8
      g.fillStyle = '#6b3d22'
      g.fillRect(x - 3, y, 6, 28)
      g.fillStyle = i % 2 === 0 ? '#3f8a48' : '#2f7340'
      g.beginPath()
      g.ellipse(x, y - 6, 22, 18, 0, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#5aa85a'
      g.beginPath()
      g.ellipse(x - 8, y - 2, 12, 10, 0, 0, Math.PI * 2)
      g.fill()
    }
    const grass = g.createLinearGradient(0, h * 0.5, 0, h)
    grass.addColorStop(0, '#8fbf62')
    grass.addColorStop(1, '#6ea24a')
    g.fillStyle = grass
    g.fillRect(0, h * 0.5, w, h * 0.5)
    g.fillStyle = 'rgba(255, 244, 196, 0.18)'
    for (let i = 0; i < 40; i++) {
      const x = ((i * 97) % 100) / 100 * w
      const y = h * 0.54 + ((i * 53) % 40) / 100 * h * 0.4
      g.fillRect(x, y, 3, 7)
    }
    g.strokeStyle = '#8a5a32'
    g.lineWidth = 5
    g.beginPath()
    g.moveTo(w * 0.06, h * 0.5)
    g.lineTo(w * 0.94, h * 0.5)
    g.moveTo(w * 0.06, h * 0.545)
    g.lineTo(w * 0.94, h * 0.545)
    g.stroke()
    g.fillStyle = '#6b3d22'
    for (let i = 0; i < 12; i++) {
      const x = w * (0.07 + i * 0.078)
      g.fillRect(x, h * 0.475, 8, h * 0.09)
      g.fillStyle = '#c49258'
      g.fillRect(x, h * 0.475, 3, h * 0.09)
      g.fillStyle = '#6b3d22'
    }
  }

  private paintCottageDesk(g: CanvasRenderingContext2D, w: number, h: number): void {
    g.fillStyle = 'rgba(138, 90, 50, 0.28)'
    g.fillRect(0, h * 0.78, w, h * 0.22)
  }

  private paintHayApples(g: CanvasRenderingContext2D, count: number, cx: number, cy: number): void {
    for (let i = 0; i < count; i++) {
      const x = cx + (i - (count - 1) / 2) * 60
      this.paintToken(g, 'apple', x, cy, 52)
    }
  }

  /** Big, spaced treats for counting. One row up to 5, then two rows. */
  private paintCountTray(g: CanvasRenderingContext2D, count: number, cx: number, cy: number, trayW: number): void {
    const cookie = outpostArt('bakery-cookie.webp') ?? outpostArt('bakery-muffin.webp')
    const cols = Math.min(5, Math.max(1, count))
    const rows = Math.ceil(count / cols)
    const gap = 14
    const size = Math.max(52, Math.min(64, (trayW - gap * (cols + 1)) / cols))
    const trayH = rows * size + (rows + 1) * gap
    g.fillStyle = '#fff8ea'
    g.strokeStyle = '#8a5a32'
    g.lineWidth = 3
    g.beginPath()
    g.roundRect(cx - trayW / 2, cy - trayH / 2, trayW, trayH, 16)
    g.fill()
    g.stroke()
    for (let i = 0; i < count; i++) {
      const col = i % cols
      const row = Math.floor(i / cols)
      const rowCount = row === rows - 1 ? count - row * cols : cols
      const x = cx + (col - (rowCount - 1) / 2) * (size + gap)
      const y = cy - trayH / 2 + gap + size / 2 + row * (size + gap)
      if (cookie) {
        g.imageSmoothingEnabled = true
        g.drawImage(cookie, x - size / 2, y - size / 2, size, size)
      } else {
        g.fillStyle = '#c9843a'
        g.beginPath()
        g.arc(x, y, size * 0.42, 0, Math.PI * 2)
        g.fill()
      }
    }
  }

  private paintToken(g: CanvasRenderingContext2D, kind: 'apple' | 'star', x: number, y: number, size: number, dim = false): void {
    const art = outpostArt(kind === 'star' ? 'math-star-gem.webp' : 'math-apple.webp')
    g.save()
    if (dim) g.globalAlpha = 0.38
    if (art) {
      g.imageSmoothingEnabled = true
      g.drawImage(art, x - size / 2, y - size / 2, size, size)
    } else {
      g.fillStyle = kind === 'star' ? '#e0a020' : '#e25b4a'
      g.beginPath()
      g.arc(x, y, size * 0.42, 0, Math.PI * 2)
      g.fill()
    }
    g.restore()
  }

  private paintCountGroup(g: CanvasRenderingContext2D, count: number, cx: number, cy: number, r: number, kind: 'apple' | 'star' = 'apple', crossed = 0): void {
    const cols = Math.min(5, Math.max(1, count))
    for (let i = 0; i < count; i++) {
      const col = i % cols
      const row = Math.floor(i / cols)
      const x = cx + (col - (cols - 1) / 2) * r * 2.3
      const y = cy + row * r * 2.3
      this.paintToken(g, kind, x, y, r * 2.4, i >= count - crossed)
    }
  }

  private drawBarn(): void {
    const game = this.barn
    if (!game) return
    document.body.dataset.hut = game.done ? 'reward' : 'play'
    document.body.dataset.barn = game.done ? 'reward' : 'play'
    const round = currentBarn(game)
    document.body.dataset.need = round?.answer ?? ''
    document.body.dataset.round = String(game.caught)
    document.body.dataset.barnBusy = game.wait > 0 ? '1' : '0'
    const g = this.g
    const w = this.devW
    const h = this.devH
    this.paintBarnInterior(g, w, h)
    this.paintTierPill(g, w)
    const cardY = h * 0.2
    if (round && !game.done) {
      const cardW = Math.min(game.mode === 'bond' ? 420 : 240, w * (game.mode === 'bond' ? 0.56 : 0.3))
      const cardH = game.mode === 'bond' ? 128 : 68
      g.fillStyle = '#8a5a32'
      g.beginPath()
      g.roundRect(w / 2 - cardW / 2 - 6, cardY - 6, cardW + 12, cardH + 12, 16)
      g.fill()
      g.fillStyle = '#fff6e0'
      g.strokeStyle = '#6b3d22'
      g.lineWidth = 3
      g.beginPath()
      g.roundRect(w / 2 - cardW / 2, cardY, cardW, cardH, 12)
      g.fill()
      g.stroke()
      g.fillStyle = '#4a2810'
      g.font = '700 32px "Trebuchet MS", sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(game.mode === 'bond' ? `Make ${round.total}` : 'Listen', w / 2, cardY + (game.mode === 'bond' ? 28 : cardH / 2))
      if (game.mode === 'bond') this.paintHayApples(g, round.shown, w / 2, cardY + 82)
    }
    for (const box of barnBoxes(game, w, h)) {
      const shake = game.shake > 0 ? Math.sin(this.t * 36) * 5 : 0
      const crate = outpostArt('barn-crate.webp')
      if (crate) {
        g.imageSmoothingEnabled = true
        g.drawImage(crate, box.x + shake, box.y, box.w, box.h)
      } else {
        g.fillStyle = '#6b3d22'
        g.fillRect(box.x + 10, box.y - 18, 12, 22)
        g.fillRect(box.x + box.w - 22, box.y - 18, 12, 22)
        g.fillStyle = '#c49258'
        g.strokeStyle = '#5a3218'
        g.lineWidth = 4
        g.beginPath()
        g.roundRect(box.x + shake, box.y, box.w, box.h, 10)
        g.fill()
        g.stroke()
        g.strokeStyle = 'rgba(90, 50, 24, 0.35)'
        g.lineWidth = 2
        for (let i = 1; i < 4; i++) {
          g.beginPath()
          g.moveTo(box.x + shake + 8, box.y + (box.h * i) / 4)
          g.lineTo(box.x + shake + box.w - 8, box.y + (box.h * i) / 4)
          g.stroke()
        }
      }
      this.paintHaloLabel(g, box.label, box.x + box.w / 2 + shake, box.y + box.h * 0.52, box.h * 0.28)
      if (game.message === 'yes' && box.label === round?.answer) {
        const slide = Math.min(1, (0.7 - game.wait) / 0.45)
        g.fillStyle = '#fff1c9'
        g.beginPath()
        g.roundRect(w / 2 - 36 + (box.x + box.w / 2 - w / 2) * slide, cardY + (box.y - cardY) * slide, 72, 36, 8)
        g.fill()
      }
    }
    const prompt = game.done ? 'The barn is sorted!' : game.mode === 'bond' ? 'Which crate finishes it?' : 'Which stall rhymes?'
    this.paintSideButtons(prompt, game.caught, game.done, 'Great job! +1 Star +1 Coin', game.mode !== 'bond')
  }

  private drawBakery(): void {
    const game = this.bakery
    if (!game) return
    document.body.dataset.hut = game.done ? 'reward' : 'play'
    document.body.dataset.bakery = game.done ? 'reward' : 'play'
    const round = currentBakery(game)
    document.body.dataset.need = round?.answer ?? ''
    document.body.dataset.round = String(game.caught)
    document.body.dataset.bakeryBusy = game.wait > 0 ? '1' : '0'
    const g = this.g
    const w = this.devW
    const h = this.devH
    this.paintBakeryInterior(g, w, h)
    this.paintTierPill(g, w)
    if (round && !game.done) {
      g.fillStyle = '#f3e0b5'
      g.strokeStyle = '#8a5a32'
      g.lineWidth = 3
      const counting = game.mode !== 'digraph'
      const orderW = counting ? Math.min(w * 0.72, 640) : Math.min(w * 0.42, 340)
      const orderH = counting ? Math.min(h * 0.42, 280) : h * 0.2
      const orderX = w / 2 - orderW / 2
      const orderY = counting ? h * 0.14 : h * 0.16
      g.beginPath()
      g.roundRect(orderX, orderY, orderW, orderH, 8)
      g.fill()
      g.stroke()
      g.fillStyle = '#4a2810'
      g.font = '700 34px "Trebuchet MS", sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      if (game.mode === 'digraph') {
        const [before, after] = round.clue.split('__')
        const gap = 10
        const blankW = 44
        const beforeW = g.measureText(before ?? '').width
        const afterW = g.measureText(after ?? '').width
        const total = beforeW + (before ? gap : 0) + blankW + (after ? gap : 0) + afterW
        let cursor = w / 2 - total / 2
        g.textAlign = 'left'
        if (before) {
          g.fillText(before, cursor, orderY + orderH * 0.48)
          cursor += beforeW + gap
        }
        const pulse = this.reduced ? 3 : 3 + Math.sin(this.t * 5) * 1.5
        g.strokeStyle = '#e0a020'
        g.lineWidth = pulse
        g.strokeRect(cursor, orderY + orderH * 0.48 - 22, blankW, 44)
        cursor += blankW + (after ? gap : 0)
        if (after) g.fillText(after, cursor, orderY + orderH * 0.48)
        g.textAlign = 'center'
      } else {
        g.fillText(round.take === 0 || round.word.includes('+') || round.word.includes('?') || round.word.includes('many') ? round.word : `${round.start} - ${round.take} = ?`, w / 2, orderY + orderH * 0.22)
        this.paintCountTray(g, round.start, w / 2, orderY + orderH * 0.62, orderW * 0.9)
      }
    }
    for (const box of bakeryBoxes(game, w, h)) {
      const shake = game.shake > 0 ? Math.sin(this.t * 36) * 5 : 0
      const bounce = game.wait > 0 && box.label === round?.answer ? Math.abs(Math.sin((0.7 - game.wait) * 14)) * 12 : 0
      const cx = box.x + box.w / 2 + shake
      const cy = box.y + box.h / 2 - bounce
      const r = Math.min(box.w, box.h) * 0.48
      const treat = outpostArt(game.mode === 'subtract' ? 'bakery-muffin.webp' : 'bakery-cookie.webp')
      if (treat) {
        const size = r * 2.15
        g.imageSmoothingEnabled = true
        g.drawImage(treat, cx - size / 2, cy - size / 2, size, size)
      } else {
        g.fillStyle = '#c9843a'
        g.beginPath()
        g.arc(cx, cy, r, 0, Math.PI * 2)
        g.fill()
        g.strokeStyle = '#6b3d22'
        g.lineWidth = 3
        g.stroke()
        g.fillStyle = '#e8b86a'
        g.beginPath()
        g.arc(cx - r * 0.15, cy - r * 0.18, r * 0.72, 0, Math.PI * 2)
        g.fill()
      }
      this.paintHaloLabel(g, box.label, cx, game.mode === 'subtract' ? cy + r * 0.16 : cy + 1, r * 0.62)
      if (game.wait > 0 && box.label === round?.answer) {
        const pop = 1 + Math.sin(Math.min(1, game.wait) * Math.PI) * 0.12
        g.strokeStyle = '#e0a020'
        g.lineWidth = 4
        g.beginPath()
        g.arc(cx, cy - 8, r * pop, 0, Math.PI * 2)
        g.stroke()
      }
    }
    const prompt = game.done ? 'Order complete!' : game.mode === 'digraph' ? 'Which cookie fits?' : round?.word || 'How many are left?'
    this.paintSideButtons(prompt, game.caught, game.done, 'Great job! +1 Star +1 Coin', game.mode === 'digraph')
  }

  private drawRangeProp(footX: number, footY: number, tp: number, g: CanvasRenderingContext2D = this.g): void {
    g.fillStyle = 'rgba(48, 28, 12, 0.24)'
    g.beginPath()
    g.ellipse(footX + tp * 0.08, footY + tp * 0.1, tp * 1.7, tp * 0.32, 0, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#a56b3c'
    g.fillRect(footX - tp * 1.45, footY - tp * 0.28, tp * 2.9, tp * 0.28)
    g.fillStyle = '#8a5a32'
    g.fillRect(footX - tp * 1.28, footY - tp * 1.62, tp * 0.2, tp * 1.4)
    g.fillRect(footX + tp * 1.08, footY - tp * 1.62, tp * 0.2, tp * 1.4)
    g.fillStyle = '#c49258'
    g.fillRect(footX - tp * 1.28, footY - tp * 1.62, tp * 0.07, tp * 1.4)
    g.fillRect(footX + tp * 1.08, footY - tp * 1.62, tp * 0.07, tp * 1.4)
    g.fillStyle = '#7a4a28'
    g.beginPath()
    g.moveTo(footX - tp * 1.85, footY - tp * 1.48)
    g.lineTo(footX, footY - tp * 2.55)
    g.lineTo(footX + tp * 1.85, footY - tp * 1.48)
    g.closePath()
    g.fill()
    g.save()
    g.clip()
    for (let row = 0; row < 5; row++) {
      const y = footY - tp * 2.45 + row * tp * 0.2
      g.fillStyle = row % 2 === 0 ? '#c46a45' : '#a65338'
      g.fillRect(footX - tp * 1.9, y, tp * 3.8, tp * 0.18)
      g.strokeStyle = 'rgba(74, 40, 16, 0.35)'
      g.lineWidth = 1
      for (let col = 0; col < 8; col++) {
        const x = footX - tp * 1.7 + col * tp * 0.46 + (row % 2) * tp * 0.18
        g.strokeRect(x, y, tp * 0.4, tp * 0.16)
      }
    }
    g.restore()
    g.strokeStyle = '#5a3218'
    g.lineWidth = Math.max(2, tp * 0.06)
    g.beginPath()
    g.moveTo(footX - tp * 1.85, footY - tp * 1.48)
    g.lineTo(footX, footY - tp * 2.55)
    g.lineTo(footX + tp * 1.85, footY - tp * 1.48)
    g.closePath()
    g.stroke()
    g.fillStyle = '#6b3d22'
    g.fillRect(footX - tp * 1.55, footY - tp * 1.52, tp * 3.1, tp * 0.1)
    g.fillStyle = '#fffaf0'
    g.beginPath()
    g.arc(footX, footY - tp * 0.95, tp * 0.46, 0, Math.PI * 2)
    g.fill()
    g.stroke()
    g.fillStyle = '#c44732'
    g.beginPath()
    g.arc(footX, footY - tp * 0.95, tp * 0.3, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#fffaf0'
    g.beginPath()
    g.arc(footX, footY - tp * 0.95, tp * 0.16, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#c44732'
    g.beginPath()
    g.arc(footX, footY - tp * 0.95, tp * 0.07, 0, Math.PI * 2)
    g.fill()
  }

  private drawHut(): void {
    const visit = this.visit
    if (!visit) return
    document.body.dataset.hut = visit.done ? 'reward' : 'play'
    const g = this.g
    const w = this.devW
    const h = this.devH
    if (visit.door.kind === 'market') this.paintMarketRoom(g, w, h)
    else if (visit.door.kind === 'gazebo') this.paintGazeboRoom(g, w, h)
    else this.paintHutRoom(g, w, h)
    this.paintTierPill(g, w)
    const round = currentRound(visit)
    document.body.dataset.need = round?.target ?? ''
    document.body.dataset.cards = round?.cards.join('') ?? ''
    const bannerW = Math.min(w * 0.72, 520)
    const bannerH = Math.max(72, h * 0.09)
    const bannerX = (w - bannerW) / 2
    const bannerY = Math.max(78, h * 0.1)
    g.save()
    g.shadowColor = 'rgba(60, 30, 10, 0.28)'
    g.shadowBlur = 12
    g.shadowOffsetY = 4
    g.fillStyle = '#fff6e0'
    g.beginPath()
    g.roundRect(bannerX, bannerY, bannerW, bannerH, 18)
    g.fill()
    g.shadowColor = 'transparent'
    g.lineWidth = 4
    g.strokeStyle = '#6b3d22'
    g.stroke()
    g.fillStyle = '#4a2810'
    g.font = `700 ${Math.round(bannerH * 0.38)}px "Trebuchet MS", sans-serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    const prompt = visit.done ? 'Great job!' : visit.message === 'try' ? 'Try again' : (round?.target.length ?? 0) > 1 ? 'Listen and find the word!' : LISTEN_LETTER
    document.body.dataset.prompt = prompt
    document.body.dataset.tier = String(this.level <= 12 ? 1 : this.level <= 25 ? 2 : this.level <= 38 ? 3 : 4)
    g.fillText(prompt, w / 2, bannerY + bannerH * 0.42)
    this.paintStars(g, w / 2, bannerY + bannerH * 0.78, visit.done ? 5 : visit.index)
    g.restore()
    if (visit.message === 'yes') this.paintCheer(g, w * 0.5, bannerY + bannerH + 8)
    const buttons = reelButtons(w, h)
    this.exitBox = visit.done ? buttons.exit : null
    this.hearBox = buttons.hear
    const paintHutButton = (box: { x: number; y: number; w: number; h: number }, label: string) => {
      g.save()
      g.shadowColor = 'rgba(40, 20, 8, 0.3)'
      g.shadowBlur = 8
      g.shadowOffsetY = 3
      g.fillStyle = '#8a5a32'
      g.beginPath()
      g.roundRect(box.x, box.y, box.w, box.h, 14)
      g.fill()
      g.shadowColor = 'transparent'
      g.lineWidth = 3
      g.strokeStyle = '#4a2810'
      g.stroke()
      g.fillStyle = '#fff6e0'
      g.font = `700 ${Math.round(box.h * 0.34)}px "Trebuchet MS", sans-serif`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(label, box.x + box.w / 2, box.y + box.h / 2)
      g.restore()
    }
    if (visit.done) paintHutButton(buttons.exit, 'Exit')
    paintHutButton(buttons.hear, 'Hear again')
    if (visit.done || !round) {
      this.cardBoxes = []
      if (visit.done) this.paintCelebration(g, w, h, 'Great job! +1 Star +1 Coin')
      return
    }
    const cssW = this.canvas.clientWidth || w
    const top = bannerY + bannerH + 18
    const fit = gridCardSize(w, cssW, round.cards.length, top, buttons.exit.y)
    const { columns, gap } = fit
    const cardW = fit.w
    const cardH = fit.h
    const total = cardW * columns + gap * (columns - 1)
    const left = (w - total) / 2
    this.cardBoxes = round.cards.map((_, index) => ({
      x: left + (index % columns) * (cardW + gap),
      y: top + Math.floor(index / columns) * (cardH + gap),
      w: cardW,
      h: cardH,
    }))
    round.cards.forEach((letter, index) => {
      const box = this.cardBoxes[index]
      const pressed = index === visit.cursor && this.t - this.pressAt < 0.14
      const wiggle = visit.message === 'try' && index === visit.cursor ? Math.sin(this.t * 28) * 5 : 0
      const lift = pressed ? 4 : 0
      g.save()
      if (visit.faded === index) g.globalAlpha = 0.28
      const frame = outpostArt(visit.door.kind === 'market' ? 'market-tile.webp' : 'hut-card.webp')
      if (frame) {
        g.imageSmoothingEnabled = true
        g.drawImage(frame, box.x + wiggle, box.y + lift, box.w, box.h)
        if (index === visit.cursor) {
          g.strokeStyle = '#e0a020'
          g.lineWidth = 5
          g.strokeRect(box.x + wiggle + 3, box.y + lift + 3, box.w - 6, box.h - 6)
        }
      } else {
        g.shadowColor = 'rgba(50, 28, 10, 0.38)'
        g.shadowBlur = pressed ? 6 : 16
        g.shadowOffsetY = pressed ? 2 : 8
        g.fillStyle = '#a56b3c'
        g.beginPath()
        g.roundRect(box.x + wiggle, box.y + lift, box.w, box.h, 16)
        g.fill()
        g.shadowColor = 'transparent'
        g.fillStyle = index === visit.cursor ? '#fff1c9' : '#fffaf0'
        g.beginPath()
        g.roundRect(box.x + 8 + wiggle, box.y + 8 + lift, box.w - 16, box.h - 16, 10)
        g.fill()
        g.lineWidth = index === visit.cursor ? 6 : 3
        g.strokeStyle = index === visit.cursor ? '#e0a020' : '#6b3d22'
        g.stroke()
      }
      const letterY = box.y + box.h / 2 + lift - (visit.door.kind === 'market' ? cardH * 0.06 : 0)
      drawGlyph(g, letter, box.x + box.w / 2 + wiggle, letterY, cardH * (letter.length > 6 ? 0.15 : letter.length > 3 ? 0.22 : letter.length > 1 ? 0.3 : visit.door.kind === 'market' ? 0.42 : 0.5), {
        fill: '#3a220e',
        stroke: '#fff8ee',
        strokeWidth: Math.max(2, cardH * 0.02),
      })
      g.restore()
    })
  }

  private paintHutRoom(g: CanvasRenderingContext2D, w: number, h: number): void {
    if (this.paintCover(g, 'hut-interior.webp', w, h)) return
    g.fillStyle = '#c9a36a'
    g.fillRect(0, 0, w, h)
    g.strokeStyle = 'rgba(120, 78, 32, 0.35)'
    g.lineWidth = 2
    for (let y = 8; y < h; y += 16) {
      g.beginPath()
      g.moveTo(0, y)
      for (let x = 0; x <= w; x += 18) g.lineTo(x, y + ((x / 18) % 2 === 0 ? 3 : -2))
      g.stroke()
    }
    g.strokeStyle = 'rgba(90, 58, 24, 0.22)'
    for (let x = 10; x < w; x += 28) {
      g.beginPath()
      g.moveTo(x, 0)
      g.lineTo(x + 6, h)
      g.stroke()
    }
    const glow = g.createRadialGradient(w * 0.5, h * 0.08, 8, w * 0.5, h * 0.22, Math.min(w, h) * 0.42)
    glow.addColorStop(0, 'rgba(255, 214, 120, 0.55)')
    glow.addColorStop(1, 'rgba(255, 214, 120, 0)')
    g.fillStyle = glow
    g.fillRect(0, 0, w, h * 0.55)
    g.fillStyle = '#6b3d22'
    g.fillRect(w * 0.86 - 3, 0, 6, h * 0.08)
    g.fillStyle = '#f0c15a'
    g.beginPath()
    g.ellipse(w * 0.86, h * 0.12, 18, 22, 0, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = 'rgba(255, 220, 120, 0.35)'
    g.beginPath()
    g.arc(w * 0.86, h * 0.16, 46, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#8a5a32'
    g.fillRect(0, h * 0.86, w, h * 0.14)
  }

  private paintGazeboRoom(g: CanvasRenderingContext2D, w: number, h: number): void {
    const sky = g.createLinearGradient(0, 0, 0, h * 0.62)
    sky.addColorStop(0, '#7ec8f0')
    sky.addColorStop(1, '#d7f0c4')
    g.fillStyle = sky
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#8fbf62'
    g.fillRect(0, h * 0.58, w, h * 0.42)
    g.fillStyle = '#c9a36a'
    g.beginPath()
    g.ellipse(w * 0.5, h * 0.78, w * 0.42, h * 0.16, 0, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#6b3d22'
    g.fillRect(w * 0.08, h * 0.18, w * 0.045, h * 0.62)
    g.fillRect(w * 0.875, h * 0.18, w * 0.045, h * 0.62)
    g.fillStyle = '#8a5a32'
    g.beginPath()
    g.moveTo(w * 0.04, h * 0.22)
    g.lineTo(w * 0.5, h * 0.04)
    g.lineTo(w * 0.96, h * 0.22)
    g.closePath()
    g.fill()
    g.fillStyle = '#c46a45'
    g.beginPath()
    g.moveTo(w * 0.06, h * 0.2)
    g.lineTo(w * 0.5, h * 0.06)
    g.lineTo(w * 0.94, h * 0.2)
    g.lineTo(w * 0.9, h * 0.24)
    g.lineTo(w * 0.5, h * 0.1)
    g.lineTo(w * 0.1, h * 0.24)
    g.closePath()
    g.fill()
    g.fillStyle = '#a56b3c'
    g.fillRect(0, h * 0.86, w, h * 0.14)
  }

  private paintMarketRoom(g: CanvasRenderingContext2D, w: number, h: number): void {
    if (this.paintCover(g, 'market-interior.webp', w, h)) return
    g.fillStyle = '#f0d2a0'
    g.fillRect(0, 0, w, h)
    const stripe = Math.max(28, w * 0.06)
    for (let x = 0; x < w; x += stripe) {
      g.fillStyle = Math.floor(x / stripe) % 2 === 0 ? '#d4543c' : '#f6e2b4'
      g.fillRect(x, 0, stripe, Math.max(36, h * 0.07))
    }
    g.fillStyle = '#e2b56a'
    g.beginPath()
    g.moveTo(0, h * 0.07)
    g.lineTo(w, h * 0.07)
    g.lineTo(w, h * 0.1)
    g.quadraticCurveTo(w * 0.5, h * 0.13, 0, h * 0.1)
    g.closePath()
    g.fill()
    g.fillStyle = '#d8b07a'
    g.fillRect(0, h * 0.72, w, h * 0.28)
    g.strokeStyle = 'rgba(120, 78, 32, 0.2)'
    g.lineWidth = 2
    for (let i = 0; i < 6; i++) {
      g.beginPath()
      g.moveTo(0, h * 0.76 + i * 18)
      g.lineTo(w, h * 0.75 + i * 18)
      g.stroke()
    }
  }

  private paintCheer(g: CanvasRenderingContext2D, x: number, y: number): void {
    g.save()
    g.fillStyle = '#ffe08a'
    for (let i = 0; i < 7; i++) {
      const ang = this.t * 2 + (i / 7) * Math.PI * 2
      g.globalAlpha = 0.45 + 0.4 * Math.sin(this.t * 6 + i)
      g.beginPath()
      g.arc(x + Math.cos(ang) * 28, y + Math.sin(ang) * 12, 4, 0, Math.PI * 2)
      g.fill()
    }
    g.restore()
  }

  private drawHintArrow(): void {
    if (this.mode !== 'roam' || this.visit || this.passportOpen) return
    const pickup = this.activePickup()
    if (!pickup) return
    const sx = this.screenX(pickup.x + 0.5)
    const sy = this.screenY(pickup.y + 0.45)
    const margin = this.tilePx
    const idle = this.idleFor >= 6 && !this.reduced
    if (!idle && sx > margin && sy > margin && sx < this.devW - margin && sy < this.devH - margin) return
    const edge = Math.max(56, this.tilePx * 1.1)
    const dx = sx - this.devW / 2
    const dy = sy - this.devH / 2
    if (!idle && Math.abs(dx) < this.devW / 2 - edge && Math.abs(dy) < this.devH / 2 - edge) return
    const hw = this.devW / 2 - edge
    const hh = this.devH / 2 - edge
    const fit = 1 / Math.max(Math.abs(dx) / hw, Math.abs(dy) / hh, 1e-6)
    let x = this.devW / 2 + dx * Math.min(1, fit)
    let y = this.devH / 2 + dy * Math.min(1, fit)
    const ang = Math.atan2(dy, dx)
    if (idle) {
      const reach = this.tilePx * 1.15
      x = this.devW / 2 + Math.cos(ang) * reach
      y = this.devH / 2 + Math.sin(ang) * reach
    }
    const g = this.g
    const pulse = idle ? 1 + Math.sin(this.t * 3.2) * 0.08 : 1
    const nudge = idle ? Math.sin(this.t * 3.2) * 5 : 0
    g.save()
    g.translate(x + Math.cos(ang) * nudge, y + Math.sin(ang) * nudge)
    g.rotate(ang)
    g.scale(pulse, pulse)
    if (idle) {
      g.shadowColor = 'rgba(240, 193, 74, 0.9)'
      g.shadowBlur = 16
    }
    g.fillStyle = '#ffe08a'
    g.strokeStyle = '#4a2810'
    g.lineWidth = 4
    g.lineJoin = 'round'
    g.beginPath()
    g.moveTo(26, 0)
    g.lineTo(-8, 16)
    g.lineTo(-2, 0)
    g.lineTo(-8, -16)
    g.closePath()
    g.fill()
    g.stroke()
    g.restore()
  }

  /** Sounds say listen. Word levels show the picture and the letters already collected. */
  private drawMathTray(): void {
    const prompt = this.mathPrompt()
    if (!prompt) return
    const g = this.g
    const tp = this.tilePx
    const cssW = this.canvas.clientWidth || this.devW
    const cssH = this.canvas.clientHeight || this.devH
    const sx = this.devW / Math.max(1, cssW)
    const sy = this.devH / Math.max(1, cssH)
    const grown = { x: 16 * sx, y: 6 * sy, w: 196 * sx, h: 74 * sy }
    const purse = { x: this.devW - tp * 3.35, y: tp * 0.25, w: tp * 3.1, h: tp * 0.8 }
    const rows = prompt.level === 9 && prompt.count > 5 ? 2 : 1
    const leftLimit = grown.x + grown.w + 12
    const rightLimit = purse.x - 12
    const w =
      prompt.level === 15
        ? Math.min(Math.max(240, rightLimit - leftLimit), Math.max(280, tp * 6.2))
        : Math.min(this.devW * 0.4, Math.max(200, tp * (prompt.level === 9 ? 4.2 : 4.8)))
    const tall = (prompt.level === 10 && (prompt.a > 5 || prompt.b > 5)) || (prompt.level === 12 && prompt.a > 5) || prompt.level === 15
    const h = (prompt.level === 9 ? (rows === 2 ? 92 : 74) : tall ? 108 : 84) * Math.min(1.15, sy)
    let x = this.devW / 2 - w / 2
    let y = Math.max(10 * sy, 8)
    const hits = (box: { x: number; y: number; w: number; h: number }) =>
      !(x + w + 10 <= box.x || box.x + box.w + 10 <= x || y + h + 8 <= box.y || box.y + box.h + 8 <= y)
    if (prompt.level === 15) {
      if (x < leftLimit) x = leftLimit
      if (x + w > rightLimit) x = Math.max(leftLimit, rightLimit - w)
    } else {
      if (hits(grown) || hits(purse)) y = Math.max(grown.y + grown.h, purse.y + purse.h) + 10
      if (x < grown.x + grown.w + 10) x = grown.x + grown.w + 10
      if (x + w > purse.x - 10) x = purse.x - 10 - w
    }
    g.fillStyle = '#fff6e0'
    g.strokeStyle = '#6b3d22'
    g.lineWidth = 3
    g.beginPath()
    g.roundRect(x, y, w, h, 14)
    g.fill()
    g.stroke()
    const mid = x + w / 2
    if (prompt.level === 15) {
      this.paintTenFrame(g, prompt.b, x + 12, y + 10, w - 24, h - 40)
      g.fillStyle = '#4a2810'
      g.font = `700 ${Math.round(h * 0.22)}px "Trebuchet MS", sans-serif`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(`10 + ${prompt.b} = ?`, mid, y + h - 16)
    } else if (prompt.level === 9) {
      this.paintCountGroup(g, prompt.count, mid, y + h * (rows === 2 ? 0.42 : 0.5), 22)
    } else if (prompt.level === 12) {
      const r = Math.max(18, Math.min(24, h * 0.18))
      this.paintCountGroup(g, prompt.a, mid, y + h * 0.38, r, 'apple', prompt.b)
      g.strokeStyle = '#8a3b2c'
      g.lineWidth = 3
      const cols = Math.min(5, prompt.a)
      for (let i = 0; i < prompt.b; i++) {
        const col = (prompt.a - 1 - i) % cols
        const row = Math.floor((prompt.a - 1 - i) / cols)
        const dx = mid + (col - (cols - 1) / 2) * r * 2.3
        const dy = y + h * 0.38 + row * r * 2.3
        g.beginPath()
        g.moveTo(dx - r, dy - r)
        g.lineTo(dx + r, dy + r)
        g.stroke()
      }
      g.fillStyle = '#4a2810'
      g.font = `700 ${Math.round(h * 0.26)}px "Trebuchet MS", sans-serif`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(`${prompt.a} - ${prompt.b}`, mid, y + h * 0.78)
    } else {
      const r = Math.max(18, Math.min(26, h * 0.2))
      this.paintCountGroup(g, prompt.a, mid - w * 0.28, y + h * 0.38, r)
      g.fillStyle = '#4a2810'
      g.font = `700 ${Math.round(h * 0.28)}px "Trebuchet MS", sans-serif`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText('+', mid, y + h * 0.36)
      this.paintCountGroup(g, prompt.b, mid + w * 0.28, y + h * 0.38, r, 'star')
      g.fillStyle = '#4a2810'
      g.fillText(`${prompt.a} + ${prompt.b}`, mid, y + h * 0.74)
    }
  }

  private paintTenFrame(g: CanvasRenderingContext2D, ones: number, x: number, y: number, w: number, h: number): void {
    const extraCols = Math.min(5, Math.max(1, ones))
    const gapCells = 0.55
    const cell = Math.min(h / 2 - 2, (w - 8) / (5 + gapCells + extraCols))
    const frameW = cell * 5
    const frameH = cell * 2
    const groupW = cell * (5 + gapCells + extraCols)
    const left = x + (w - groupW) / 2
    g.strokeStyle = '#6b3d22'
    g.lineWidth = 2
    for (let i = 0; i < 10; i++) {
      const cx = left + (i % 5) * cell
      const cy = y + Math.floor(i / 5) * cell
      g.strokeRect(cx, cy, cell, cell)
      this.paintToken(g, 'apple', cx + cell / 2, cy + cell / 2, cell * 0.78)
    }
    const extraX = left + frameW + cell * gapCells
    for (let i = 0; i < ones; i++) {
      const cx = extraX + (i % 5) * cell
      const cy = y + Math.floor(i / 5) * cell
      g.strokeStyle = '#6b3d22'
      g.strokeRect(cx, cy, cell, cell)
      this.paintToken(g, 'star', cx + cell / 2, cy + cell / 2, cell * 0.78)
    }
    void frameH
  }

  private drawLaterTray(): void {
    const prompt = this.laterPrompt()
    if (!prompt) return
    const g = this.g
    const tp = this.tilePx
    const cssW = this.canvas.clientWidth || this.devW
    const sx = this.devW / Math.max(1, cssW)
    const grownRight = 16 * sx + 196 * sx
    const purseLeft = this.devW - tp * 3.6
    const gap = purseLeft - grownRight - 24
    const story = prompt.kind === 'story'
    const math = prompt.kind === 'add' || prompt.kind === 'take' || prompt.kind === 'missing' || prompt.kind === 'skip' || prompt.kind === 'array' || prompt.kind === 'howmany'
    const bigMath = prompt.kind === 'add' || prompt.kind === 'take' || prompt.kind === 'array' || prompt.kind === 'howmany'
    const listen = !story && !math && visibleQuestPrompt(prompt.text, prompt.answer) === LISTEN_LETTER
    const want = story ? 520 : math ? (bigMath ? 520 : 460) : listen ? 420 : 280
    const fits = gap >= 240
    const w = Math.min(fits ? gap : this.devW - 32, want)
    const h = story ? 96 : prompt.kind === 'howmany' ? 112 : bigMath ? 148 : math ? 132 : 72
    let x = this.devW / 2 - w / 2
    if (fits) {
      if (x < grownRight + 10) x = grownRight + 10
      if (x + w > purseLeft - 10) x = Math.max(grownRight + 10, purseLeft - 10 - w)
    }
    const y = 10
    this.laterTray = { x, y, w, h }
    g.fillStyle = '#fff6e0'
    g.strokeStyle = '#6b3d22'
    g.lineWidth = 3
    g.beginPath()
    g.roundRect(x, y, w, h, 14)
    g.fill()
    g.stroke()
    const mid = x + w / 2
    if (prompt.level === 50 || prompt.level === 51) {
      this.paintSilentE(g, prompt.text, mid, y + 30)
      g.fillStyle = '#4a2810'
      g.font = '700 15px "Trebuchet MS", sans-serif'
      g.textAlign = 'center'
      g.fillText('silent e', mid, y + 56)
      return
    }
    if (math) {
      document.body.dataset.prompt = prompt.text
      this.paintQuestMath(g, prompt, x, y, w, h)
      return
    }
    g.fillStyle = '#4a2810'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    if (story) {
      const lines = prompt.text.split(/(?<=\.)\s+/).filter(Boolean)
      g.font = '700 18px "Trebuchet MS", sans-serif'
      lines.slice(0, 2).forEach((line, index) => g.fillText(line, mid, y + 26 + index * 24))
      g.font = '700 15px "Trebuchet MS", sans-serif'
      g.fillText('Listen and find the word!', mid, y + h - 16)
      document.body.dataset.prompt = prompt.text
      return
    }
    const shown = visibleQuestPrompt(prompt.text, prompt.answer)
    document.body.dataset.prompt = shown
    g.font = `700 ${shown === LISTEN_LETTER ? 22 : 30}px "Trebuchet MS", sans-serif`
    g.fillText(shown, mid, y + h / 2)
  }

  private paintSilentE(g: CanvasRenderingContext2D, word: string, cx: number, cy: number): void {
    g.font = '700 32px "Trebuchet MS", sans-serif'
    g.textAlign = 'left'
    g.textBaseline = 'middle'
    const width = g.measureText(word).width
    let x = cx - width / 2
    for (let i = 0; i < word.length; i++) {
      const ch = word[i] ?? ''
      g.fillStyle = i === word.length - 1 ? '#b7a48c' : '#4a2810'
      g.fillText(ch, x, cy)
      x += g.measureText(ch).width
    }
  }

  private paintQuestMath(
    g: CanvasRenderingContext2D,
    prompt: { text: string; kind: string; a: number; b: number },
    x: number,
    y: number,
    w: number,
    h: number,
  ): void {
    const mid = x + w / 2
    if (prompt.kind === 'add' && prompt.b > 0) {
      this.paintCountGroup(g, prompt.a, mid - w * 0.22, y + 58, 22)
      g.fillStyle = '#4a2810'
      g.font = '700 28px "Trebuchet MS", sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText('+', mid, y + 58)
      this.paintCountGroup(g, prompt.b, mid + w * 0.22, y + 58, 22, 'star')
    } else if (prompt.kind === 'take') {
      this.paintCountGroup(g, prompt.a, mid, y + 58, 22, 'apple', prompt.b)
    } else if (prompt.kind === 'array') {
      const cell = 52
      const left = mid - (prompt.b * cell) / 2
      for (let row = 0; row < prompt.a; row++) {
        for (let col = 0; col < prompt.b; col++) {
          this.paintToken(g, row % 2 === 0 ? 'apple' : 'star', left + col * cell + 26, y + 36 + row * cell, 48)
        }
      }
    } else if (prompt.kind === 'skip') {
      g.fillStyle = '#4a2810'
      g.font = '700 22px "Trebuchet MS", sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(prompt.text, mid, y + 32)
    } else {
      this.paintCountGroup(g, Math.min(prompt.a, 10), mid, y + (prompt.kind === 'howmany' ? 46 : 58), 22)
    }
    if (prompt.kind !== 'skip') {
      g.fillStyle = '#4a2810'
      g.font = '700 20px "Trebuchet MS", sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(prompt.text, mid, y + h - 18)
    }
  }

  private drawDigraphTray(): void {
    const glyph = this.digraphPrompt()
    if (!glyph) return
    const g = this.g
    const w = Math.min(this.devW * 0.28, 180)
    const h = 64
    const x = this.devW / 2 - w / 2
    const y = 12
    g.fillStyle = '#fff6e0'
    g.strokeStyle = '#6b3d22'
    g.lineWidth = 3
    g.beginPath()
    g.roundRect(x, y, w, h, 14)
    g.fill()
    g.stroke()
    g.fillStyle = '#4a2810'
    g.font = '700 32px "Trebuchet MS", sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(glyph, this.devW / 2, y + h / 2 + 1)
  }

  private drawStampPill(): void {
    const g = this.g
    const tp = this.tilePx
    const w = Math.max(72, tp * 1.7)
    const h = Math.max(32, tp * 0.52)
    const x = this.devW - w - tp * 0.25
    const y = tp * 0.25 + tp * 0.8 + 8
    this.stampBox = { x, y, w, h }
    g.fillStyle = '#fff6e0'
    g.strokeStyle = '#6b3d22'
    g.lineWidth = 2
    g.beginPath()
    g.roundRect(x, y, w, h, 12)
    g.fill()
    g.stroke()
    g.fillStyle = '#4a2810'
    g.font = `700 ${Math.round(h * 0.42)}px "Trebuchet MS", sans-serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(`${this.buildingStamps.length}/8`, x + w / 2, y + h / 2 + 1)
    const quest = this.todayQuest()
    if (!dailyComplete(quest, { dailyDate: this.dailyDate, dailyDone: this.dailyDone, dailyClaimed: this.dailyClaimed })) {
      g.fillStyle = '#f0c14a'
      g.beginPath()
      g.arc(x + w - 16, y + h / 2, 4, 0, Math.PI * 2)
      g.fill()
    }
    document.body.dataset.stamps = `${this.buildingStamps.length}/8`
    document.body.dataset.daily = `${this.dailyDone.length}/3`
  }

  private drawPassport(): void {
    const g = this.g
    const w = this.devW
    const h = this.devH
    g.fillStyle = 'rgba(42, 24, 12, 0.45)'
    g.fillRect(0, 0, w, h)
    const cardW = Math.min(w * 0.92, 720)
    const cardH = Math.min(h * 0.94, 680)
    const x = (w - cardW) / 2
    const y = (h - cardH) / 2
    g.fillStyle = '#fff6e0'
    g.strokeStyle = '#6b3d22'
    g.lineWidth = 4
    g.beginPath()
    g.roundRect(x, y, cardW, cardH, 22)
    g.fill()
    g.stroke()
    g.fillStyle = '#4a2810'
    g.font = `700 ${Math.round(cardH * 0.07)}px "Trebuchet MS", sans-serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText('Island Passport', w / 2, y + cardH * 0.055)
    const names = [
      ['hut', 'Hut'],
      ['treehouse', 'Treehouse'],
      ['market', 'Market'],
      ['cottage', 'Cottage'],
      ['lighthouse', 'Lighthouse'],
      ['targets', 'Targets'],
      ['barn', 'Barn'],
      ['bakery', 'Bakery'],
    ] as const
    this.passportVisits = []
    this.paintDailyCard(g, x, y, cardW, cardH)
    this.paintPassportMap(g, x, y, cardW, cardH)
    names.forEach((item, index) => {
      const col = index % 4
      const row = Math.floor(index / 4)
      const cx = x + cardW * (0.16 + col * 0.23)
      const cy = y + cardH * (0.49 + row * 0.175)
      const stamped = this.buildingStamps.includes(item[0])
      const radius = Math.min(cardW, cardH) * 0.04
      g.fillStyle = stamped ? '#f0c14a' : '#f3e2c4'
      g.beginPath()
      g.arc(cx, cy, radius, 0, Math.PI * 2)
      g.fill()
      g.strokeStyle = stamped ? '#a87412' : '#6b3d22'
      g.lineWidth = 3
      g.stroke()
      this.drawStampEmblem(g, item[0], cx, cy, radius * 0.72, stamped)
      if (stamped) {
        g.fillStyle = '#c44732'
        g.beginPath()
        g.moveTo(cx - radius * 0.35, cy + radius * 0.55)
        g.lineTo(cx, cy + radius * 1.05)
        g.lineTo(cx + radius * 0.35, cy + radius * 0.55)
        g.closePath()
        g.fill()
        g.fillStyle = '#fff6d0'
        g.font = `700 ${Math.round(radius * 0.7)}px "Trebuchet MS", sans-serif`
        g.fillText('★', cx + radius * 0.55, cy - radius * 0.45)
      }
      g.fillStyle = '#4a2810'
      g.globalAlpha = 1
      g.font = `700 ${Math.round(cardH * 0.04)}px "Trebuchet MS", sans-serif`
      g.fillText(item[1], cx, cy + radius + 12)
      const visit = { id: item[0], x: cx - 34, y: cy + radius + 22, w: 68, h: 22 }
      this.passportVisits.push(visit)
      g.fillStyle = '#3e6b4f'
      g.beginPath()
      g.roundRect(visit.x, visit.y, visit.w, visit.h, 12)
      g.fill()
      g.fillStyle = '#f7f1e6'
      g.font = '700 14px "Trebuchet MS", sans-serif'
      g.fillText('Visit', cx, visit.y + 14)
    })
    const sail = { id: 'sail', x: w / 2 - 130, y: y + cardH - 148, w: 260, h: 34 }
    this.passportVisits.push(sail)
    g.fillStyle = '#3e6b4f'
    g.beginPath()
    g.roundRect(sail.x, sail.y, sail.w, sail.h, 14)
    g.fill()
    g.fillStyle = '#fff6e0'
    g.font = '700 15px "Trebuchet MS", sans-serif'
    g.fillText(this.place === 'pinecrest' ? 'Sail to Lanternvale' : 'Sail to Pinecrest Ridge', w / 2, sail.y + 18)
    const outpost = { id: 'outpost', x: w / 2 - 110, y: y + cardH - 104, w: 220, h: 36 }
    this.passportVisits.push(outpost)
    g.fillStyle = '#8a5a32'
    g.beginPath()
    g.roundRect(outpost.x, outpost.y, outpost.w, outpost.h, 14)
    g.fill()
    g.fillStyle = '#fff6e0'
    g.font = '700 16px "Trebuchet MS", sans-serif'
    g.fillText("Explorer's Outpost", w / 2, outpost.y + 19)
    const close = { x: w / 2 - 70, y: y + cardH - 58, w: 140, h: 42 }
    this.passportClose = close
    g.fillStyle = '#8a5a32'
    g.beginPath()
    g.roundRect(close.x, close.y, close.w, close.h, 12)
    g.fill()
    g.fillStyle = '#fff6e0'
    g.font = '700 20px "Trebuchet MS", sans-serif'
    g.fillText('Close', w / 2, close.y + 22)
  }

  private paintDailyCard(g: CanvasRenderingContext2D, x: number, y: number, cardW: number, cardH: number): void {
    const quest = this.todayQuest()
    const top = y + cardH * 0.09
    g.fillStyle = '#fffaf0'
    g.strokeStyle = '#c4a46a'
    g.lineWidth = 2
    g.beginPath()
    g.roundRect(x + 16, top, cardW - 32, cardH * 0.18, 12)
    g.fill()
    g.stroke()
    g.fillStyle = '#4a2810'
    g.font = '700 15px "Trebuchet MS", sans-serif'
    g.textAlign = 'left'
    g.fillText(`Daily Adventure  ${this.dailyDone.length}/3`, x + 28, top + 16)
    if (this.dailyClaimed) {
      g.fillStyle = '#a87412'
      g.font = '700 13px "Trebuchet MS", sans-serif'
      g.fillText("Today's Adventure Complete!", x + cardW - 250, top + 16)
    }
    quest.steps.forEach((step, index) => {
      const rowY = top + 28 + index * 22
      const done = this.dailyDone.includes(step.id)
      g.fillStyle = '#4a2810'
      g.font = '600 13px "Trebuchet MS", sans-serif'
      g.textAlign = 'left'
      g.fillText(`${done ? '✓' : '○'}  ${step.label}`, x + 28, rowY + 12)
      const go = { id: `daily:${step.id}`, x: x + cardW - 92, y: rowY, w: 56, h: 20 }
      if (!done) this.passportVisits.push(go)
      g.fillStyle = done ? '#f0c14a' : '#3e6b4f'
      g.beginPath()
      g.roundRect(go.x, go.y, go.w, go.h, 10)
      g.fill()
      g.fillStyle = done ? '#4a2810' : '#f7f1e6'
      g.font = '700 12px "Trebuchet MS", sans-serif'
      g.textAlign = 'center'
      g.fillText(done ? 'Done' : 'Go', go.x + go.w / 2, go.y + 11)
    })
  }

  private paintPassportMap(g: CanvasRenderingContext2D, x: number, y: number, cardW: number, cardH: number): void {
    const mapW = cardW * 0.86
    const mapH = cardH * 0.16
    const mx = x + (cardW - mapW) / 2
    const my = y + cardH * 0.28
    g.fillStyle = '#7ec8e8'
    g.beginPath()
    g.roundRect(mx, my, mapW, mapH, 16)
    g.fill()
    const island = this.map.island
    if (island.length > 2) {
      let minX = island[0]!.x
      let maxX = minX
      let minY = island[0]!.y
      let maxY = minY
      for (const point of island) {
        minX = Math.min(minX, point.x)
        maxX = Math.max(maxX, point.x)
        minY = Math.min(minY, point.y)
        maxY = Math.max(maxY, point.y)
      }
      const sx = (mapW - 16) / Math.max(1, maxX - minX)
      const sy = (mapH - 16) / Math.max(1, maxY - minY)
      const scale = Math.min(sx, sy)
      const ox = mx + (mapW - (maxX - minX) * scale) / 2
      const oy = my + (mapH - (maxY - minY) * scale) / 2
      const px = (wx: number) => ox + (wx - minX) * scale
      const py = (wy: number) => oy + (wy - minY) * scale
      g.fillStyle = '#f0d48a'
      g.beginPath()
      island.forEach((point, index) => {
        if (index === 0) g.moveTo(px(point.x), py(point.y))
        else g.lineTo(px(point.x), py(point.y))
      })
      g.closePath()
      g.fill()
      g.fillStyle = '#8fbf62'
      g.beginPath()
      island.forEach((point, index) => {
        const ix = minX + (point.x - minX) * 0.92 + (maxX - minX) * 0.04
        const iy = minY + (point.y - minY) * 0.92 + (maxY - minY) * 0.04
        if (index === 0) g.moveTo(px(ix), py(iy))
        else g.lineTo(px(ix), py(iy))
      })
      g.closePath()
      g.fill()
      g.fillStyle = '#e2b15a'
      g.beginPath()
      g.ellipse(px(minX + (maxX - minX) * 0.78), py(minY + (maxY - minY) * 0.62), (maxX - minX) * scale * 0.12, (maxY - minY) * scale * 0.1, 0, 0, Math.PI * 2)
      g.fill()
      for (const pond of this.map.ponds) {
        g.fillStyle = '#4aa3c7'
        g.beginPath()
        g.ellipse(px(pond.cx), py(pond.cy), Math.max(4, pond.rx * scale), Math.max(3, pond.ry * scale), 0, 0, Math.PI * 2)
        g.fill()
      }
      const pins: { id: string; x: number; y: number; stamp: string }[] = []
      const hut = this.map.houses[0]
      if (hut) pins.push({ id: 'hut', x: hut.x + 1.5, y: hut.y + 1.5, stamp: 'hut' })
      for (const prop of this.map.props) {
        if (prop.kind === 'treehouse' || prop.kind === 'market' || prop.kind === 'cottage' || prop.kind === 'lighthouse' || prop.kind === 'targets' || prop.kind === 'barn' || prop.kind === 'bakery' || prop.kind === 'outpost' || prop.kind === 'gazebo') {
          pins.push({ id: prop.kind, x: prop.x, y: prop.y, stamp: prop.kind === 'outpost' ? '' : prop.kind })
        }
      }
      for (const pin of pins) {
        const stamped = pin.stamp !== '' && this.buildingStamps.includes(pin.stamp)
        const gold = pin.id === 'outpost' || stamped
        g.fillStyle = gold ? '#f0c14a' : '#fff6e0'
        g.strokeStyle = gold ? '#a87412' : '#6b3d22'
        g.lineWidth = 2
        g.beginPath()
        g.arc(px(pin.x), py(pin.y), 8, 0, Math.PI * 2)
        g.fill()
        g.stroke()
        if (stamped) {
          g.fillStyle = '#fff6d0'
          g.font = '700 11px "Trebuchet MS", sans-serif'
          g.fillText('★', px(pin.x), py(pin.y) + 1)
        }
        this.passportVisits.push({ id: pin.id, x: px(pin.x) - 12, y: py(pin.y) - 12, w: 24, h: 24 })
      }
    }
  }

  private paintTierPill(g: CanvasRenderingContext2D, _w: number, ridge = false): void {
    const tier = ridge ? ridgeStage(this.level) : this.level <= 25 ? 1 : this.level <= 38 ? 2 : this.level <= 52 ? 3 : 4
    document.body.dataset.tier = String(tier)
    const label = `Stage ${tier}`
    g.save()
    g.font = '700 16px "Trebuchet MS", sans-serif'
    const tw = g.measureText(label).width + 22
    const x = 16
    const y = 78
    g.fillStyle = 'rgba(255, 246, 224, 0.92)'
    g.strokeStyle = '#6b3d22'
    g.lineWidth = 2
    g.beginPath()
    g.roundRect(x, y, tw, 26, 12)
    g.fill()
    g.stroke()
    g.fillStyle = '#4a2810'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(label, x + tw / 2, y + 14)
    g.restore()
  }

  private drawLodgeProp(footX: number, footY: number, tp: number): void {
    const g = this.g
    const picture = outpostArt('ranger-lodge.webp')
    g.fillStyle = 'rgba(28, 36, 22, 0.28)'
    g.beginPath()
    g.ellipse(footX, footY + tp * 0.04, tp * 1.15, tp * 0.28, 0, 0, Math.PI * 2)
    g.fill()
    if (picture) {
      const h = tp * 2.7
      const w = h * (picture.width / picture.height)
      g.drawImage(picture, footX - w / 2, footY - h + tp * 0.15, w, h)
      return
    }
    g.fillStyle = '#6b3d22'
    g.fillRect(footX - tp * 0.8, footY - tp * 1.2, tp * 1.6, tp * 1.1)
  }

  private drawCampProp(footX: number, footY: number, tp: number): void {
    const g = this.g
    const picture = outpostArt('campfire-landmark.webp')
    const glow = this.reduced ? 0.28 : 0.22 + Math.sin(this.t * 3.1) * 0.1
    g.fillStyle = `rgba(255, 146, 48, ${glow})`
    g.beginPath()
    g.ellipse(footX, footY - tp * 0.2, tp * 0.9, tp * 0.42, 0, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = 'rgba(28, 36, 22, 0.26)'
    g.beginPath()
    g.ellipse(footX, footY + tp * 0.02, tp * 0.85, tp * 0.2, 0, 0, Math.PI * 2)
    g.fill()
    if (picture) {
      const h = tp * 1.7
      const w = h * (picture.width / picture.height)
      g.drawImage(picture, footX - w / 2, footY - h + tp * 0.1, w, h)
      return
    }
    g.fillStyle = '#c45a22'
    g.beginPath()
    g.arc(footX, footY - tp * 0.3, tp * 0.28, 0, Math.PI * 2)
    g.fill()
  }

  private drawChestProp(footX: number, footY: number, tp: number): void {
    const g = this.g
    const picture = outpostArt('chest-landmark.webp')
    g.fillStyle = 'rgba(28, 36, 22, 0.28)'
    g.beginPath()
    g.ellipse(footX, footY + tp * 0.02, tp * 0.62, tp * 0.16, 0, 0, Math.PI * 2)
    g.fill()
    if (!this.chestOpened) {
      const pulse = this.reduced ? 0.28 : 0.22 + Math.sin(this.t * 2.4) * 0.1
      g.fillStyle = `rgba(255, 214, 96, ${pulse})`
      g.beginPath()
      g.ellipse(footX, footY - tp * 0.35, tp * 0.85, tp * 0.55, 0, 0, Math.PI * 2)
      g.fill()
    }
    if (picture) {
      const h = tp * 1.35
      const w = h * (picture.width / picture.height)
      g.drawImage(picture, footX - w / 2, footY - h + tp * 0.08, w, h)
      return
    }
    g.fillStyle = '#6b3d22'
    g.fillRect(footX - tp * 0.42, footY - tp * 0.55, tp * 0.84, tp * 0.5)
  }

  private drawPinecrestWater(g: CanvasRenderingContext2D, tp: number): void {
    const pond = this.map.ponds[0]
    if (!pond?.outline) return
    g.save()
    g.strokeStyle = 'rgba(255,255,255,0.38)'
    g.lineWidth = Math.max(1.2, tp * 0.035)
    for (let i = 0; i < pond.outline.length; i += 3) {
      const p = pond.outline[i]!
      const wobble = this.reduced ? 0 : Math.sin(this.t * 2.2 + i) * 0.12
      const x = this.screenX(pond.cx + wobble)
      const y = this.screenY(p.y)
      if (y < -20 || y > this.devH + 20) continue
      g.beginPath()
      g.ellipse(x, y, tp * 0.28, tp * 0.07, 0, 0, Math.PI * 2)
      g.stroke()
    }
    g.restore()
    this.drawPinecrestBridge(g, tp)
  }

  private drawPinecrestBridge(g: CanvasRenderingContext2D, tp: number): void {
    const y = this.screenY(PINE_BRIDGE.y1)
    const left = this.screenX(PINE_BRIDGE.x1)
    const right = this.screenX(PINE_BRIDGE.x2)
    if (this.bridgeFixed) return
    const post = (x: number) => {
      g.fillStyle = '#5a381f'
      g.fillRect(x - tp * 0.08, y - tp * 0.42, tp * 0.16, tp * 0.7)
      g.fillStyle = '#8a5a32'
      g.fillRect(x - tp * 0.05, y - tp * 0.42, tp * 0.06, tp * 0.7)
    }
    const gap = (right - left) * 0.28
    const mid = (left + right) / 2
    g.fillStyle = 'rgba(20, 32, 24, 0.25)'
    g.fillRect(left, y + tp * 0.16, right - left, tp * 0.12)
    g.fillStyle = '#6b4428'
    g.fillRect(left, y - tp * 0.18, mid - gap - left, tp * 0.38)
    g.fillRect(mid + gap, y - tp * 0.18, right - (mid + gap), tp * 0.38)
    g.strokeStyle = '#c49258'
    g.lineWidth = Math.max(2, tp * 0.045)
    for (const start of [left, mid + gap]) {
      const end = start === left ? mid - gap : right
      for (let x = start + tp * 0.16; x < end; x += tp * 0.26) {
        g.beginPath()
        g.moveTo(x, y - tp * 0.16)
        g.lineTo(x, y + tp * 0.18)
        g.stroke()
      }
    }
    post(left)
    post(mid - gap)
    post(mid + gap)
    post(right)
  }

  private paintOceanBackdrop(g: CanvasRenderingContext2D, w: number, h: number): void {
    const picture = outpostArt('sailing-ocean-backdrop.jpg')
    if (!picture) {
      g.fillStyle = '#3e8eae'
      g.fillRect(0, 0, w, h)
      return
    }
    const pan = Math.sin(this.t * 0.32) * 22
    const bob = Math.sin(this.t * 0.58) * 7
    const scale = Math.max((w + 64) / picture.width, (h + 28) / picture.height)
    const dw = picture.width * scale
    const dh = picture.height * scale
    g.imageSmoothingEnabled = true
    g.drawImage(picture, (w - dw) / 2 + pan, (h - dh) / 2 + bob, dw, dh)
  }

  private drawSail(): void {
    const g = this.g
    const w = this.devW
    const h = this.devH
    const span = Math.max(0.2, this.sailSpan)
    const u = Math.max(0, Math.min(1, 1 - this.sailWait / span))
    this.paintOceanBackdrop(g, w, h)
    const boatX = w * (0.18 + u * 0.62)
    const boatY = h * 0.62 + Math.sin(this.t * 3.2) * 8
    if (!blitIsland(g, 'sailboat', boatX, boatY + 28, Math.max(28, h * 0.08), 1.15)) {
      g.fillStyle = '#8a5a32'
      g.beginPath()
      g.ellipse(boatX, boatY + 16, 54, 16, 0, 0, Math.PI * 2)
      g.fill()
    }
    drawPaintedHero(g, this.hero, 'right', 0, boatX - 6, boatY + 10, Math.max(28, h * 0.07))
    for (let i = 0; i < 10; i++) {
      const age = i / 10
      g.fillStyle = `rgba(236, 248, 255, ${0.62 - age * 0.5})`
      g.beginPath()
      g.ellipse(boatX - 48 - i * 16, boatY + 26 + Math.sin(this.t * 4 + i) * 2.4, 24 - i * 1.1, 8.5, -0.08, 0, Math.PI * 2)
      g.fill()
    }
    const caption = this.sailThen === 'harbor' ? 'Sailing out of the harbor' : this.sailTo === 'pinecrest' ? 'Sailing to Pinecrest Ridge' : 'Sailing to Lanternvale'
    g.save()
    g.font = '700 32px "Trebuchet MS", sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    const textW = Math.min(w * 0.72, Math.max(280, g.measureText(caption).width + 56))
    const pillH = 58
    const pillX = w / 2 - textW / 2
    const pillY = h * 0.16 - pillH / 2
    g.shadowColor = 'rgba(20, 40, 60, 0.35)'
    g.shadowBlur = 12
    g.shadowOffsetY = 3
    g.fillStyle = '#fff6e0'
    g.strokeStyle = '#6b3d22'
    g.lineWidth = 4
    g.beginPath()
    g.roundRect(pillX, pillY, textW, pillH, 18)
    g.fill()
    g.shadowColor = 'transparent'
    g.stroke()
    g.fillStyle = '#4a2810'
    g.fillText(caption, w / 2, h * 0.16)
    g.restore()
    document.body.dataset.sail = '1'
    document.body.dataset.hut = 'play'
  }

  private leaveLightPop(reward = true): void {
    if (!this.lightPop) return
    const done = !!this.pop?.done
    const door = buildingDoors(this.map).find((item) => item.kind === 'lighthouse')
    this.pop = null
    this.lightPop = false
    this.exitBox = null
    if (door) this.standOutside(door)
    this.doorCool = 1.4
    delete document.body.dataset.hut
    delete document.body.dataset.pop
    delete document.body.dataset.builder
    if (reward && done) {
      this.stampBuilding('lighthouse')
      this.progress.stars += 1
      this.purse += 1
      this.sfx.chime()
      this.onPurse?.()
    }
    this.onHud?.()
  }

  private leaveGazeboPop(reward = true): void {
    if (!this.gazeboPop) return
    const done = !!this.pop?.done
    const door = buildingDoors(this.map).find((item) => item.kind === 'gazebo')
    this.pop = null
    this.gazeboPop = false
    this.exitBox = null
    if (door) this.standOutside(door)
    this.doorCool = 1.4
    delete document.body.dataset.hut
    delete document.body.dataset.pop
    if (reward && done) {
      this.stampBuilding('gazebo')
      this.progress.stars += 1
      this.purse += 1
      this.sfx.chime()
      this.onPurse?.()
    }
    this.onHud?.()
  }

  private leaveHarbor(reward = true): void {
    if (!this.harbor) return
    const done = this.harbor.done
    const dock = this.harborDock()
    this.harbor = null
    this.exitBox = null
    this.hearBox = null
    if (dock) {
      this.body.x = dock.x + 2.5
      this.body.y = dock.y
      this.cam.x = this.body.x
      this.cam.y = this.body.y
    }
    this.doorCool = 1.6
    delete document.body.dataset.hut
    delete document.body.dataset.harbor
    if (reward && done) {
      this.progress.stars += 1
      this.purse += 1
      this.sfx.chime()
      this.onPurse?.()
    }
    this.onHud?.()
  }

  private pickHarbor(sx: number, sy: number): void {
    if (!this.harbor) return
    const inside = (box: { x: number; y: number; w: number; h: number } | null) =>
      !!box && sx >= box.x && sx <= box.x + box.w && sy >= box.y && sy <= box.y + box.h
    if (inside(this.exitBox)) {
      if (this.harbor.done) this.leaveHarbor(true)
      return
    }
    if (inside(this.hearBox)) {
      this.onHarbor?.({ kind: 'hear', prompt: harborPrompt(this.harbor), target: this.harbor.target, mode: this.harbor.mode })
      return
    }
    if (this.harbor.done) {
      this.leaveHarbor(true)
      return
    }
    const hit = this.harborBoxes.find((box) => sx >= box.x && sx <= box.x + box.w && sy >= box.y && sy <= box.y + box.h)
    if (!hit) return
    if (this.harbor.mode === 'count' && hit.id === 'finish') {
      const next = finishHarborCount(this.harbor)
      this.harbor = next
      if (next.message === 'Yes!') this.noteHit()
      else this.noteGuessMiss(3)
      return
    }
    const before = this.harbor
    this.harbor = tapHarbor(this.harbor, hit.id)
    if (this.harbor.mode === 'letter') {
      if (hit.id === before.target) {
        this.noteHit()
        this.sfx.chime()
        this.onHarbor?.({ kind: 'right', prompt: harborPrompt(this.harbor), target: before.target, mode: 'letter' })
      } else {
        this.noteGuessMiss(before.choices.length)
        this.sfx.bump()
        this.onHarbor?.({ kind: 'wrong', prompt: harborPrompt(this.harbor), target: before.target, mode: 'letter' })
      }
    }
  }

  private drawHarbor(): void {
    const game = this.harbor
    if (!game) return
    const g = this.g
    const w = this.devW
    const h = this.devH
    document.body.dataset.hut = game.done ? 'reward' : 'play'
    document.body.dataset.harbor = game.done ? 'reward' : 'play'
    document.body.dataset.need = game.mode === 'letter' ? game.target : ''
    this.paintOceanBackdrop(g, w, h)
    this.harborBoxes = []
    if (game.mode === 'letter') {
      game.choices.forEach((letter, index) => {
        const x = w * (0.22 + index * 0.28)
        const y = h * 0.58 + Math.sin(this.t * 2.2 + index) * 6
        const bob = game.shake > 0 ? Math.sin(this.t * 28) * 4 : 0
        blitIsland(g, 'sailboat', x + bob, y + 36, 42, 1)
        g.fillStyle = '#fff6e0'
        g.strokeStyle = '#6b3d22'
        g.lineWidth = 3
        g.beginPath()
        g.roundRect(x - 34, y - 78, 68, 52, 12)
        g.fill()
        g.stroke()
        g.fillStyle = '#24312b'
        g.font = '700 32px "Trebuchet MS", sans-serif'
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText(letter, x, y - 52)
        this.harborBoxes.push({ id: letter, x: x - 50, y: y - 86, w: 100, h: 130 })
      })
    } else {
      game.crates.forEach((on, index) => {
        const col = index % 4
        const row = Math.floor(index / 4)
        const x = w * 0.22 + col * w * 0.18
        const y = h * 0.42 + row * h * 0.16
        g.fillStyle = on ? '#e0a020' : '#c49258'
        g.strokeStyle = '#6b3d22'
        g.lineWidth = 3
        g.beginPath()
        g.roundRect(x, y, 72, 56, 8)
        g.fill()
        g.stroke()
        this.harborBoxes.push({ id: String(index), x, y, w: 72, h: 56 })
      })
      const finish = { id: 'finish', x: w / 2 - 90, y: h - 92, w: 180, h: 58 }
      this.harborBoxes.push(finish)
      g.fillStyle = '#3e6b4f'
      g.beginPath()
      g.roundRect(finish.x, finish.y, finish.w, finish.h, 16)
      g.fill()
      g.fillStyle = '#fffaf0'
      g.font = '700 26px "Trebuchet MS", sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText('Finish', w / 2, finish.y + 29)
    }
    if (game.message) {
      g.fillStyle = '#24312b'
      g.font = '700 28px "Trebuchet MS", sans-serif'
      g.textAlign = 'center'
      g.fillText(game.message, w / 2, h * 0.28)
    }
    this.paintSideButtons(harborPrompt(game), game.caught, game.done, 'Great job! +1 Star +1 Coin', game.mode !== 'count')
  }

  private drawEncounter(): void {
    const game = this.encounter
    if (!game) return
    const g = this.g
    const w = this.devW
    const h = this.devH
    document.body.dataset.hut = game.done ? 'reward' : 'play'
    document.body.dataset.encounter = game.kind
    const picture = outpostArt(game.kind === 'bridge' ? 'fp-bridge.webp' : game.kind === 'chest' ? 'fp-chest.webp' : game.kind === 'lodge' ? 'fp-lodge.webp' : 'fp-campfire.webp')
    if (picture) {
      const scale = Math.max(w / picture.width, h / picture.height)
      const dw = picture.width * scale
      const dh = picture.height * scale
      g.drawImage(picture, (w - dw) / 2, (h - dh) / 2, dw, dh)
    } else {
      g.fillStyle = '#7eb7c8'
      g.fillRect(0, 0, w, h)
    }
    if (game.kind === 'campfire' && !game.done) {
      const count = campCount(this.level, game.index)
      for (let i = 0; i < count; i++) this.paintToken(g, i % 2 === 0 ? 'apple' : 'star', w * 0.2 + (i % 5) * 68, h * 0.56 + Math.floor(i / 5) * 66, 56)
    }
    if (game.kind === 'bridge') {
      for (let i = 0; i < game.caught; i++) {
        g.fillStyle = '#c49258'
        g.strokeStyle = '#6b3d22'
        g.lineWidth = 3
        const plankW = w * 0.16
        const plankH = 18
        const x = w * 0.42 + i * (plankW * 0.15)
        const y = h * 0.58
        g.beginPath()
        g.roundRect(x, y, plankW, plankH, 6)
        g.fill()
        g.stroke()
      }
    } else {
      for (let i = 0; i < 3; i++) {
        g.beginPath()
        g.fillStyle = i < game.caught ? '#f0c14a' : '#d8c49a'
        g.arc(w / 2 + (i - 1) * 28, h * 0.28, 10, 0, Math.PI * 2)
        g.fill()
      }
    }
    const round = currentEncounter(game)
    const doneLine =
      game.kind === 'bridge' ? 'The bridge is ready!' : game.kind === 'chest' ? 'The chest is open!' : game.kind === 'lodge' ? 'The trail lanterns are lit!' : 'The campfire stories are done!'
    const rewardLine =
      game.kind === 'bridge' ? 'Bridge repaired! +3 Coins' : game.kind === 'chest' ? 'Treasure! +5 Coins' : game.kind === 'lodge' ? 'Lanterns lit! +3 Coins' : 'Campfire! +4 Coins'
    if (this.chestPop) {
      this.drawPop(this.chestPop)
      return
    }
    const prompt = game.done ? doneLine : game.message === 'try' ? 'Try again' : round && singleLetter(round.answer) ? LISTEN_LETTER : round?.prompt ?? ''
    this.paintSideButtons(prompt, game.caught, game.done, rewardLine, game.kind !== 'chest' && game.kind !== 'campfire')
    this.paintTierPill(g, w, game.kind === 'lodge' || game.kind === 'campfire')
    this.encounterBoxes = encounterBoxes(game, w, h)
    for (const box of this.encounterBoxes) {
      g.fillStyle = '#f3e0b8'
      g.strokeStyle = '#6b3d22'
      g.lineWidth = 3
      g.beginPath()
      g.roundRect(box.x, box.y, box.w, box.h, 12)
      g.fill()
      g.stroke()
      g.fillStyle = '#3a220e'
      g.font = `700 ${Math.round(Math.min(28, box.h * 0.42))}px "Trebuchet MS", sans-serif`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(box.id, box.x + box.w / 2, box.y + box.h / 2)
    }
  }

  private paintHaloLabel(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number): void {
    g.save()
    g.font = `800 ${Math.round(size)}px "Trebuchet MS", sans-serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.lineJoin = 'round'
    g.shadowColor = 'rgba(255, 255, 255, 0.95)'
    g.shadowBlur = Math.max(4, size * 0.2)
    g.lineWidth = Math.max(5, size * 0.24)
    g.strokeStyle = 'rgba(255, 255, 255, 0.96)'
    g.strokeText(text, x, y)
    g.shadowColor = 'transparent'
    g.fillStyle = '#3a220e'
    g.fillText(text, x, y)
    g.restore()
  }

  private paintCover(g: CanvasRenderingContext2D, file: string, w: number, h: number): boolean {
    const picture = outpostArt(file)
    if (!picture) return false
    const scale = Math.max(w / picture.width, h / picture.height)
    const dw = picture.width * scale
    const dh = picture.height * scale
    g.imageSmoothingEnabled = true
    g.drawImage(picture, (w - dw) / 2, (h - dh) / 2, dw, dh)
    return true
  }

  private paintBarnInterior(g: CanvasRenderingContext2D, w: number, h: number): void {
    if (this.paintCover(g, 'barn-interior.webp', w, h)) return
    g.fillStyle = '#a86a3c'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 14; i++) {
      g.fillStyle = i % 2 === 0 ? '#b87545' : '#9a5c34'
      g.fillRect((w * i) / 14, h * 0.16, w / 14 + 1, h * 0.58)
    }
    g.fillStyle = '#6e3c22'
    g.beginPath()
    g.moveTo(0, h * 0.2)
    g.lineTo(w * 0.5, h * 0.02)
    g.lineTo(w, h * 0.2)
    g.lineTo(w, h * 0.28)
    g.lineTo(w * 0.5, h * 0.12)
    g.lineTo(0, h * 0.28)
    g.closePath()
    g.fill()
    g.strokeStyle = '#4a2810'
    g.lineWidth = 6
    g.beginPath()
    g.moveTo(w * 0.08, h * 0.26)
    g.lineTo(w * 0.5, h * 0.1)
    g.lineTo(w * 0.92, h * 0.26)
    g.stroke()
    g.fillStyle = '#f6e2a8'
    g.fillRect(w * 0.78, h * 0.2, w * 0.12, h * 0.14)
    g.strokeStyle = '#5a3218'
    g.lineWidth = 4
    g.strokeRect(w * 0.78, h * 0.2, w * 0.12, h * 0.14)
    g.save()
    g.globalAlpha = 0.28
    g.fillStyle = '#ffe7a0'
    g.beginPath()
    g.moveTo(w * 0.8, h * 0.34)
    g.lineTo(w * 0.62, h * 0.78)
    g.lineTo(w * 0.98, h * 0.78)
    g.closePath()
    g.fill()
    g.restore()
    g.fillStyle = '#e2c27a'
    g.fillRect(0, h * 0.72, w, h * 0.28)
    g.fillStyle = '#f0d48a'
    for (let i = 0; i < 18; i++) {
      const x = ((i * 73) % 100) / 100 * w
      g.beginPath()
      g.ellipse(x, h * 0.78 + (i % 3) * 8, 16, 5, 0.4, 0, Math.PI * 2)
      g.fill()
    }
  }

  private paintBakeryInterior(g: CanvasRenderingContext2D, w: number, h: number): void {
    if (this.paintCover(g, 'bakery-interior.webp', w, h)) return
    g.fillStyle = '#f3d7b0'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#e7c49a'
    g.fillRect(0, h * 0.62, w, h * 0.38)
    const ox = w * 0.1
    const oy = h * 0.2
    const ow = w * 0.26
    const oh = h * 0.36
    g.fillStyle = '#a85a3a'
    g.beginPath()
    g.moveTo(ox, oy + oh)
    g.lineTo(ox, oy + oh * 0.38)
    g.quadraticCurveTo(ox + ow / 2, oy - oh * 0.08, ox + ow, oy + oh * 0.38)
    g.lineTo(ox + ow, oy + oh)
    g.closePath()
    g.fill()
    g.strokeStyle = '#6e3424'
    g.lineWidth = 3
    g.stroke()
    g.fillStyle = '#3a2218'
    g.beginPath()
    g.moveTo(ox + ow * 0.18, oy + oh * 0.92)
    g.lineTo(ox + ow * 0.18, oy + oh * 0.5)
    g.quadraticCurveTo(ox + ow / 2, oy + oh * 0.22, ox + ow * 0.82, oy + oh * 0.5)
    g.lineTo(ox + ow * 0.82, oy + oh * 0.92)
    g.closePath()
    g.fill()
    const fire = g.createRadialGradient(ox + ow / 2, oy + oh * 0.72, 4, ox + ow / 2, oy + oh * 0.72, ow * 0.28)
    fire.addColorStop(0, '#ffe08a')
    fire.addColorStop(0.55, '#f08a32')
    fire.addColorStop(1, 'rgba(160, 40, 16, 0)')
    g.fillStyle = fire
    g.beginPath()
    g.arc(ox + ow / 2, oy + oh * 0.72, ow * 0.26, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#8a5a32'
    g.fillRect(w * 0.4, h * 0.16, w * 0.5, 10)
    g.fillRect(w * 0.4, h * 0.16, 8, h * 0.08)
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i % 2 === 0 ? '#e8b86a' : '#d9a05a'
      g.beginPath()
      g.ellipse(w * 0.48 + i * w * 0.1, h * 0.15, 16, 9, 0, 0, Math.PI * 2)
      g.fill()
    }
    g.fillStyle = '#8a5a32'
    g.fillRect(0, h * 0.56, w, h * 0.1)
    g.fillStyle = '#c49258'
    g.fillRect(0, h * 0.56, w, 8)
  }

  private drawStampEmblem(g: CanvasRenderingContext2D, id: string, cx: number, cy: number, s: number, stamped: boolean): void {
    g.save()
    g.globalAlpha = stamped ? 0.95 : 0.55
    g.fillStyle = stamped ? '#6b3d22' : '#8a6848'
    g.strokeStyle = g.fillStyle
    g.lineWidth = 2
    if (id === 'hut' || id === 'cottage') {
      g.fillRect(cx - s * 0.55, cy - s * 0.05, s * 1.1, s * 0.7)
      g.beginPath()
      g.moveTo(cx - s * 0.7, cy)
      g.lineTo(cx, cy - s * 0.7)
      g.lineTo(cx + s * 0.7, cy)
      g.closePath()
      g.fill()
    } else if (id === 'treehouse') {
      g.fillRect(cx - s * 0.12, cy - s * 0.1, s * 0.24, s * 0.8)
      g.beginPath()
      g.arc(cx, cy - s * 0.25, s * 0.55, 0, Math.PI * 2)
      g.fill()
    } else if (id === 'market') {
      g.fillRect(cx - s * 0.6, cy - s * 0.05, s * 1.2, s * 0.55)
      g.beginPath()
      g.moveTo(cx - s * 0.7, cy - s * 0.05)
      g.lineTo(cx, cy - s * 0.55)
      g.lineTo(cx + s * 0.7, cy - s * 0.05)
      g.closePath()
      g.fill()
    } else if (id === 'lighthouse') {
      g.beginPath()
      g.moveTo(cx - s * 0.28, cy + s * 0.7)
      g.lineTo(cx - s * 0.16, cy - s * 0.35)
      g.lineTo(cx + s * 0.16, cy - s * 0.35)
      g.lineTo(cx + s * 0.28, cy + s * 0.7)
      g.closePath()
      g.fill()
      g.fillRect(cx - s * 0.22, cy - s * 0.62, s * 0.44, s * 0.28)
    } else if (id === 'targets') {
      g.beginPath()
      g.arc(cx, cy, s * 0.62, 0, Math.PI * 2)
      g.stroke()
      g.beginPath()
      g.arc(cx, cy, s * 0.28, 0, Math.PI * 2)
      g.fill()
    } else if (id === 'barn') {
      g.fillRect(cx - s * 0.55, cy - s * 0.05, s * 1.1, s * 0.7)
      g.beginPath()
      g.moveTo(cx - s * 0.7, cy)
      g.lineTo(cx - s * 0.35, cy - s * 0.45)
      g.lineTo(cx, cy - s * 0.7)
      g.lineTo(cx + s * 0.35, cy - s * 0.45)
      g.lineTo(cx + s * 0.7, cy)
      g.closePath()
      g.fill()
    } else {
      g.fillRect(cx - s * 0.32, cy - s * 0.15, s * 0.64, s * 0.85)
      g.beginPath()
      g.moveTo(cx, cy - s * 0.15)
      g.lineTo(cx, cy - s * 0.75)
      g.moveTo(cx - s * 0.45, cy - s * 0.45)
      g.lineTo(cx + s * 0.45, cy - s * 0.45)
      g.stroke()
    }
    g.restore()
  }

  private drawBarnProp(footX: number, footY: number, tp: number, g: CanvasRenderingContext2D = this.g): void {
    g.fillStyle = 'rgba(48, 24, 12, 0.24)'
    g.beginPath()
    g.ellipse(footX + tp * 0.1, footY + tp * 0.08, tp * 1.7, tp * 0.3, 0, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#8a3328'
    g.beginPath()
    g.moveTo(footX + tp * 0.85, footY)
    g.lineTo(footX + tp * 1.25, footY - tp * 0.15)
    g.lineTo(footX + tp * 1.25, footY - tp * 1.35)
    g.lineTo(footX + tp * 0.85, footY - tp * 1.2)
    g.closePath()
    g.fill()
    g.fillStyle = '#c4503a'
    g.fillRect(footX - tp * 1.15, footY - tp * 1.45, tp * 2.05, tp * 1.45)
    g.strokeStyle = 'rgba(90, 32, 22, 0.45)'
    g.lineWidth = Math.max(1, tp * 0.04)
    for (let i = 0; i < 6; i++) {
      const x = footX - tp * 1.05 + i * tp * 0.32
      g.beginPath()
      g.moveTo(x, footY - tp * 1.4)
      g.lineTo(x, footY - tp * 0.05)
      g.stroke()
    }
    g.fillStyle = '#e8b0a0'
    g.fillRect(footX - tp * 1.15, footY - tp * 1.45, tp * 0.18, tp * 1.45)
    g.fillStyle = '#8f3428'
    g.beginPath()
    g.moveTo(footX - tp * 1.5, footY - tp * 1.28)
    g.lineTo(footX - tp * 1.15, footY - tp * 1.72)
    g.lineTo(footX - tp * 0.2, footY - tp * 2.55)
    g.lineTo(footX + tp * 0.85, footY - tp * 1.72)
    g.lineTo(footX + tp * 1.45, footY - tp * 1.28)
    g.lineTo(footX + tp * 1.15, footY - tp * 1.12)
    g.lineTo(footX - tp * 1.2, footY - tp * 1.12)
    g.closePath()
    g.fill()
    g.strokeStyle = '#5a2418'
    g.lineWidth = Math.max(1.5, tp * 0.05)
    g.stroke()
    g.fillStyle = '#f7f1e6'
    g.fillRect(footX - tp * 0.42, footY - tp * 0.95, tp * 0.84, tp * 0.95)
    g.strokeStyle = '#c4503a'
    g.lineWidth = Math.max(2.5, tp * 0.09)
    g.beginPath()
    g.moveTo(footX - tp * 0.32, footY - tp * 0.86)
    g.lineTo(footX + tp * 0.32, footY - tp * 0.1)
    g.moveTo(footX + tp * 0.32, footY - tp * 0.86)
    g.lineTo(footX - tp * 0.32, footY - tp * 0.1)
    g.stroke()
    g.strokeStyle = '#5a2418'
    g.strokeRect(footX - tp * 0.42, footY - tp * 0.95, tp * 0.84, tp * 0.95)
    g.fillStyle = '#3a2418'
    g.fillRect(footX - tp * 0.2, footY - tp * 1.85, tp * 0.4, tp * 0.32)
    g.fillStyle = '#f6d98a'
    g.fillRect(footX - tp * 0.14, footY - tp * 1.78, tp * 0.28, tp * 0.2)
  }

  private drawBakeryProp(footX: number, footY: number, tp: number, g: CanvasRenderingContext2D = this.g): void {
    g.fillStyle = 'rgba(48, 28, 12, 0.24)'
    g.beginPath()
    g.ellipse(footX + tp * 0.08, footY + tp * 0.1, tp * 1.45, tp * 0.28, 0, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#b7a48c'
    g.beginPath()
    g.moveTo(footX - tp * 0.95, footY)
    g.lineTo(footX - tp * 0.7, footY - tp * 1.85)
    g.lineTo(footX + tp * 0.7, footY - tp * 1.85)
    g.lineTo(footX + tp * 0.95, footY)
    g.closePath()
    g.fill()
    g.fillStyle = '#8d7a64'
    g.beginPath()
    g.moveTo(footX + tp * 0.35, footY)
    g.lineTo(footX + tp * 0.28, footY - tp * 1.85)
    g.lineTo(footX + tp * 0.7, footY - tp * 1.85)
    g.lineTo(footX + tp * 0.95, footY)
    g.closePath()
    g.fill()
    g.strokeStyle = 'rgba(80, 60, 42, 0.4)'
    g.lineWidth = 1
    for (let i = 0; i < 4; i++) {
      g.beginPath()
      g.moveTo(footX - tp * 0.8, footY - tp * 0.35 - i * tp * 0.35)
      g.lineTo(footX + tp * 0.8, footY - tp * 0.4 - i * tp * 0.35)
      g.stroke()
    }
    g.fillStyle = '#6b3d22'
    g.beginPath()
    g.ellipse(footX, footY - tp * 1.95, tp * 0.85, tp * 0.42, 0, Math.PI, 0)
    g.fill()
    g.fillStyle = '#8a5a32'
    g.beginPath()
    g.ellipse(footX - tp * 0.1, footY - tp * 2.05, tp * 0.55, tp * 0.22, 0, Math.PI, 0)
    g.fill()
    const sail = (angle: number) => {
      g.save()
      g.translate(footX, footY - tp * 1.7)
      g.rotate(angle)
      g.fillStyle = '#f4efe4'
      g.strokeStyle = '#6b3d22'
      g.lineWidth = Math.max(1.5, tp * 0.05)
      g.beginPath()
      g.moveTo(0, 0)
      g.lineTo(tp * 0.18, -tp * 1.15)
      g.lineTo(tp * 0.42, -tp * 1.05)
      g.lineTo(tp * 0.12, 0)
      g.closePath()
      g.fill()
      g.stroke()
      g.restore()
    }
    sail(-0.5)
    sail(1.1)
    sail(2.6)
    sail(4.2)
    g.fillStyle = '#5a3218'
    g.beginPath()
    g.arc(footX, footY - tp * 1.7, tp * 0.12, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#6b3d22'
    g.beginPath()
    g.moveTo(footX - tp * 0.28, footY)
    g.lineTo(footX - tp * 0.28, footY - tp * 0.55)
    g.quadraticCurveTo(footX, footY - tp * 0.95, footX + tp * 0.28, footY - tp * 0.55)
    g.lineTo(footX + tp * 0.28, footY)
    g.closePath()
    g.fill()
    g.fillStyle = '#c44732'
    g.beginPath()
    g.moveTo(footX - tp * 0.42, footY - tp * 0.62)
    g.lineTo(footX, footY - tp * 0.82)
    g.lineTo(footX + tp * 0.42, footY - tp * 0.62)
    g.lineTo(footX + tp * 0.36, footY - tp * 0.52)
    g.lineTo(footX - tp * 0.36, footY - tp * 0.52)
    g.closePath()
    g.fill()
  }

  private drawPhonicsTray(): void {
    const g = this.g
    const tp = this.tilePx
    const wordLevel = this.level === 4 || this.level === 6 || (this.level === 13 && this.soundIndex >= L13_SOUNDS.length) || (this.level === 8 && this.review[this.reviewIndex]?.kind === 'word')
    if (!wordLevel) {
      const label = 'Listen'
      g.font = `700 ${Math.round(tp * 0.46)}px "Trebuchet MS", sans-serif`
      const tw = g.measureText(label).width + tp * 0.7
      const th = tp * 0.7
      const tx = this.devW / 2 - tw / 2
      const ty = tp * 0.2
      g.fillStyle = '#fff6e0'
      g.strokeStyle = '#6b3d22'
      g.lineWidth = 3
      g.beginPath()
      g.roundRect(tx, ty, tw, th, 12)
      g.fill()
      g.stroke()
      g.fillStyle = '#4a2810'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(label, this.devW / 2, ty + th / 2 + 1)
      if (this.level === 3 || this.level === 5 || this.level === 13) {
        const count = this.soundList().length
        const alpha = mnemonicAlpha(this.soundIndex, count)
        const letter = this.currentSound()
        if (letter && alpha > 0.04) {
          const card = tp * 1.35
          const cy = ty + th + 10 + card / 2
          g.save()
          g.globalAlpha = Math.min(1, alpha + 0.15)
          g.fillStyle = '#fff6e0'
          g.strokeStyle = '#6b3d22'
          g.lineWidth = 3
          g.beginPath()
          g.roundRect(this.devW / 2 - card / 2, cy - card / 2, card, card, 12)
          g.fill()
          g.stroke()
          g.globalAlpha = alpha
          drawHint(g, letter, this.devW / 2, cy, card * 0.82)
          g.restore()
        }
      }
      return
    }
    const reviewWord = this.level === 8 && this.review[this.reviewIndex]?.kind === 'word' ? this.review[this.reviewIndex] : null
    const word = reviewWord && reviewWord.kind === 'word' ? reviewWord : this.wordList()[this.wordIndex]
    if (!word || !('letters' in word)) return
    const slot = Math.max(tp * 0.85, 36)
    const gap = tp * 0.14
    const pic = slot * 1.25
    const total = pic + gap + slot * 3 + gap * 2
    const x0 = this.devW / 2 - total / 2
    const y = tp * 0.18
    g.fillStyle = '#fff6e0'
    g.strokeStyle = '#6b3d22'
    g.lineWidth = 3
    g.beginPath()
    g.roundRect(x0, y, pic, slot, 10)
    g.fill()
    g.stroke()
    drawWordPicture(g, word.word, x0 + pic / 2, y + slot / 2, slot * 0.82)
    g.font = `700 ${Math.round(slot * 0.62)}px "Trebuchet MS", sans-serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    for (let i = 0; i < 3; i++) {
      const x = x0 + pic + gap + i * (slot + gap)
      g.fillStyle = '#fff6e0'
      g.strokeStyle = '#6b3d22'
      g.lineWidth = 3
      g.beginPath()
      g.roundRect(x, y, slot, slot, 10)
      g.fill()
      g.stroke()
      if (i < this.wordStep) {
        g.fillStyle = '#4a2810'
        g.fillText(word.letters[i], x + slot / 2, y + slot / 2 + 1)
      }
    }
  }

  private drawTwins(): void {
    const visit = this.twins
    if (!visit) return
    document.body.dataset.hut = visit.done ? 'reward' : 'play'
    const g = this.g
    const w = this.devW
    const h = this.devH
    if (!this.paintCover(g, 'cottage-interior.webp', w, h) && !drawRoom(g, 'cottage', w, h)) {
      drawRoom(g, 'hut', w, h)
    }
    this.paintCottageDesk(g, w, h)
    this.paintTierPill(g, w)
    const round = currentTwins(visit)
    document.body.dataset.need = round?.target ?? ''
    document.body.dataset.cards = round?.cards.join('') ?? ''
    const bannerW = Math.min(w * 0.72, 520)
    const bannerH = Math.max(120, h * 0.16)
    const bannerY = Math.max(78, h * 0.08)
    g.fillStyle = '#fff6e0'
    g.strokeStyle = '#6b3d22'
    g.lineWidth = 4
    g.beginPath()
    g.roundRect((w - bannerW) / 2, bannerY, bannerW, bannerH, 18)
    g.fill()
    g.stroke()
      g.fillStyle = '#3a220e'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      if (visit.done) {
        g.font = `700 ${Math.round(bannerH * 0.28)}px "Trebuchet MS", sans-serif`
        g.fillText('Great job!', w / 2, bannerY + bannerH * 0.38)
      } else {
        const targetCard = outpostArt('cottage-card.webp')
        const card = Math.min(bannerH * 0.5, 64)
        const cardY = bannerY + 10
        if (targetCard) {
          g.imageSmoothingEnabled = true
          g.drawImage(targetCard, w / 2 - card / 2, cardY, card, card)
        }
        g.fillStyle = '#3a220e'
        g.font = `800 ${Math.round(card * 0.46)}px Palatino, "Times New Roman", serif`
        g.font = `700 ${Math.round(card * 0.28)}px "Trebuchet MS", sans-serif`
        g.fillText('Listen', w / 2, cardY + card / 2)
        document.body.dataset.prompt = LISTEN_LETTER
      }
    this.paintStars(g, w / 2, bannerY + bannerH - 16, visit.done ? 5 : visit.index)
    if (visit.done) this.paintCelebration(g, w, h, 'Great job! +1 Star +1 Coin')
    const exitH = Math.max(64, h * 0.08)
    this.exitBox = visit.done ? { x: 18, y: h - exitH - 28, w: Math.max(120, w * 0.18), h: exitH } : null
    this.traceBox = { x: 18, y: h - exitH * 2 - 46, w: Math.max(140, w * 0.22), h: exitH }
    const hear = { x: w - Math.max(148, w * 0.22) - 18, y: h - exitH - 28, w: Math.max(148, w * 0.22), h: exitH }
    this.hearBox = hear
    const paintButton = (box: { x: number; y: number; w: number; h: number }, label: string) => {
      g.fillStyle = '#8a5a32'
      g.strokeStyle = '#4a2810'
      g.lineWidth = 3
      g.beginPath()
      g.roundRect(box.x, box.y, box.w, box.h, 14)
      g.fill()
      g.stroke()
      g.fillStyle = '#fff6e0'
      g.font = `700 ${Math.round(box.h * 0.36)}px "Trebuchet MS", sans-serif`
      g.fillText(label, box.x + box.w / 2, box.y + box.h / 2)
    }
    if (this.exitBox) paintButton(this.exitBox, 'Exit')
    paintButton(this.traceBox, 'Trace')
    paintButton(hear, 'Hear again')
    if (!round || visit.done) {
      this.cardBoxes = []
      return
    }
    const columns = 2
    const gap = 16
    const top = bannerY + bannerH + 20
    const bottom = (this.exitBox?.y ?? h - 28) - 16
    const roomy = Math.min(w * 0.28, (w - 80 - gap) / 2, (bottom - top - gap) / 2)
    const besideButtons = top + roomy * 2 + gap > this.traceBox.y
    const side = besideButtons ? Math.max(this.traceBox.w, hear.w) + 36 : 40
    const cardW = Math.max(72, Math.min(w * 0.28, (w - side * 2 - gap) / 2, (bottom - top - gap) / 2))
    const cardH = cardW
    const left = (w - (cardW * 2 + gap)) / 2
    this.cardBoxes = round.cards.map((_, index) => ({
      x: left + (index % columns) * (cardW + gap),
      y: top + Math.floor(index / columns) * (cardH + gap),
      w: cardW,
      h: cardH,
    }))
    g.save()
    g.strokeStyle = 'rgba(224, 160, 32, 0.7)'
    g.lineWidth = 4
    g.setLineDash([8, 8])
    for (const box of this.cardBoxes) {
      g.beginPath()
      g.moveTo(w / 2, bannerY + bannerH)
      g.quadraticCurveTo((w / 2 + box.x + box.w / 2) / 2, (bannerY + bannerH + box.y) / 2, box.x + box.w / 2, box.y)
      g.stroke()
    }
    g.restore()
    round.cards.forEach((letter, index) => {
      const box = this.cardBoxes[index]
      const glow = true
      g.save()
      if (visit.faded === index) g.globalAlpha = 0.28
      const frame = outpostArt('cottage-card.webp')
      if (frame) {
        g.imageSmoothingEnabled = true
        g.drawImage(frame, box.x, box.y, box.w, box.h)
      } else {
        g.shadowColor = glow ? 'rgba(224, 160, 32, 0.7)' : 'rgba(50, 28, 10, 0.35)'
        g.shadowBlur = glow ? 18 : 12
        g.shadowOffsetY = 6
        g.fillStyle = '#a56b3c'
        g.beginPath()
        g.roundRect(box.x, box.y, box.w, box.h, 16)
        g.fill()
        g.shadowColor = 'transparent'
        g.fillStyle = '#fffaf0'
        g.beginPath()
        g.roundRect(box.x + 8, box.y + 8, box.w - 16, box.h - 16, 10)
        g.fill()
        g.lineWidth = glow ? 5 : 3
        g.strokeStyle = glow ? '#e0a020' : '#6b3d22'
        g.stroke()
      }
      g.fillStyle = '#3a220e'
      g.font = `700 ${Math.round(cardH * 0.42)}px Palatino, "Times New Roman", serif`
      g.fillText(letter, box.x + box.w / 2, box.y + box.h / 2)
      g.restore()
    })
  }

  private pickTwins(sx: number, sy: number): void {
    const visit = this.twins
    if (!visit) return
    const hit = (box: { x: number; y: number; w: number; h: number } | null) => !!box && sx >= box.x && sx <= box.x + box.w && sy >= box.y && sy <= box.y + box.h
    if (hit(this.exitBox)) {
      this.leaveTwins(visit.done)
      return
    }
    if (hit(this.hearBox)) {
      const letter = currentTwins(visit)?.target
      if (letter) this.onHut?.({ kind: 'ask', letter })
      return
    }
    if (hit(this.traceBox)) {
      const letter = currentTwins(visit)?.target ?? 'C'
      this.trace = { letter, marks: [], box: { x: this.devW * 0.2, y: this.devH * 0.16, w: this.devW * 0.6, h: this.devH * 0.62 } }
      this.onHud?.()
      return
    }
    const card = this.cardBoxes.findIndex((box) => hit(box))
    if (card < 0) return
    const before = visit
    this.twins = chooseTwin(visit, card)
    if (this.twins.message === 'try') {
      this.noteGuessMiss(before.rounds[before.index]?.cards.length ?? 4)
      this.sfx.bump()
      this.onHut?.({ kind: 'wrong', letter: before.rounds[before.index]?.target ?? '' })
    } else if (this.twins.message === 'yes') {
      this.sfx.coin()
      this.onHut?.({ kind: 'right', letter: before.rounds[before.index]?.target ?? '' })
    }
    if (this.twins.done) this.onHut?.({ kind: 'reward', letter: before.rounds[before.index]?.target ?? '' })
  }

  private confirmTwin(): void {
    if (!this.twins) return
    this.pickTwins(this.cardBoxes[this.twins.cursor]?.x ?? -1, this.cardBoxes[this.twins.cursor]?.y ?? -1)
  }

  private leaveTwins(reward = true): void {
    const door = buildingDoors(this.map).find((item) => item.kind === 'cottage')
    this.twins = null
    this.trace = null
    this.cardBoxes = []
    this.exitBox = null
    this.hearBox = null
    this.traceBox = null
    if (door) {
      const outY = door.y + 1.5
      this.body.x = canStand(this.map, door.x, outY) ? door.x : door.x
      this.body.y = canStand(this.map, door.x, outY) ? outY : door.y
      this.cam.x = this.body.x
      this.cam.y = this.body.y
    }
    this.doorCool = 1.4
    delete document.body.dataset.hut
    if (reward) {
      this.stampBuilding('cottage')
      this.progress.stars += 1
      this.purse += 1
      this.onPurse?.()
    }
    this.onHud?.()
  }

  private drawTrace(): void {
    const trace = this.trace
    if (!trace) return
    document.body.dataset.trace = '1'
    const g = this.g
    const w = this.devW
    const h = this.devH
    if (!this.paintCover(g, 'cottage-interior.webp', w, h) && !drawRoom(g, 'cottage', w, h)) drawRoom(g, 'hut', w, h)
    this.paintCottageDesk(g, w, h)
    const box = trace.box
    g.save()
    g.shadowColor = 'rgba(60, 30, 10, 0.28)'
    g.shadowBlur = 16
    g.shadowOffsetY = 6
    g.fillStyle = '#fffaf0'
    g.strokeStyle = '#6b3d22'
    g.lineWidth = 6
    g.beginPath()
    g.roundRect(box.x, box.y, box.w, box.h, 24)
    g.fill()
    g.shadowColor = 'transparent'
    g.stroke()
    g.restore()
    const path = tracePath(trace.letter)
    const filled = traceCursor(path, trace.marks, 0.2)
    const radius = Math.max(8, box.w * 0.022)
    path.forEach((point, index) => {
      const x = box.x + point[0] * box.w
      const y = box.y + point[1] * box.h
      const pulse = index === 0 && filled === 0 && !this.reduced ? 1 + 0.22 * Math.sin(this.t * 5) : 1
      g.beginPath()
      g.fillStyle = index < filled ? '#e0a020' : index === 0 ? '#2f9a4a' : '#c4a574'
      g.arc(x, y, (index === 0 ? radius * 1.7 : radius) * pulse, 0, Math.PI * 2)
      g.fill()
      if (index === 0) {
        g.lineWidth = 3
        g.strokeStyle = '#1d5c30'
        g.stroke()
      }
    })
    if (filled === 0 && path.length > 2) {
      const start = traceStart(trace.letter)
      const x = box.x + start.point[0] * box.w
      const y = box.y + start.point[1] * box.h
      const ang = Math.atan2(start.dir[1], start.dir[0])
      g.save()
      g.translate(x + Math.cos(ang) * radius * 3.2, y + Math.sin(ang) * radius * 3.2)
      g.rotate(ang)
      g.fillStyle = '#2f9a4a'
      g.beginPath()
      g.moveTo(16, 0)
      g.lineTo(-8, 10)
      g.lineTo(-8, -10)
      g.closePath()
      g.fill()
      g.restore()
    }
    g.fillStyle = '#4a2810'
    g.font = `700 ${Math.round(h * 0.045)}px "Trebuchet MS", sans-serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(`Trace ${trace.letter}`, w / 2, box.y + 28)
    const exitH = 64
    this.exitBox = { x: 18, y: h - exitH - 24, w: 140, h: exitH }
    g.fillStyle = '#8a5a32'
    g.beginPath()
    g.roundRect(this.exitBox.x, this.exitBox.y, this.exitBox.w, this.exitBox.h, 14)
    g.fill()
    g.fillStyle = '#fff6e0'
    g.fillText('Back', this.exitBox.x + 70, this.exitBox.y + 32)
  }

  private tracePointer(sx: number, sy: number, down: boolean): void {
    const trace = this.trace
    if (!trace) return
    if (down && this.exitBox && sx >= this.exitBox.x && sx <= this.exitBox.x + this.exitBox.w && sy >= this.exitBox.y && sy <= this.exitBox.y + this.exitBox.h) {
      this.trace = null
      delete document.body.dataset.trace
      this.onHud?.()
      return
    }
    const box = trace.box
    if (sx < box.x || sy < box.y || sx > box.x + box.w || sy > box.y + box.h) return
    trace.marks.push({ x: (sx - box.x) / box.w, y: (sy - box.y) / box.h })
  }

  private finishTraceStroke(): void {
    const trace = this.trace
    if (!trace) return
    const path = tracePath(trace.letter)
    if (traceDone(path, trace.marks, 0.2)) {
      this.purse += 1
      this.levelCoins += 1
      this.sfx.coin()
      this.sfx.cheer()
      this.toast('A coin for you!')
      this.onPurse?.()
      this.trace = null
      delete document.body.dataset.trace
      this.onHud?.()
      return
    }
    if (trace.marks.length > 8 && traceCoverage(path, trace.marks, 0.2) < 0.3) this.noteMiss('letter', trace.letter)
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
    const text = near.id === 'reward' ? (locked ? (next ? 'Listen' : 'Done') : 'Match') : near.icon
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

  private drawPop(game: PopGame): void {
    const g = this.g
    const w = this.devW
    const h = this.devH
    g.fillStyle = '#8ec8ea'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#fff6e0'
    g.strokeStyle = '#6b3d22'
    g.lineWidth = 4
    g.beginPath()
    g.roundRect(w * 0.18, 16, w * 0.64, 64, 16)
    g.fill()
    g.stroke()
    g.fillStyle = '#4a2810'
    g.font = '700 28px "Trebuchet MS", sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    const prompt = this.lightPop ? (game.need === 1 ? 'Light 1 lantern!' : `Light ${game.need} lanterns!`) : popPrompt(game.need)
    g.fillText(prompt, w / 2, 48)
    document.body.dataset.prompt = prompt
    const colors = ['#e25b4a', '#f0a020', '#3e8f6a', '#4d7fd6', '#c45bb0']
    this.popBoxes = []
    for (let i = 0; i < POP_BALLOONS; i++) {
      const col = i % 5
      const row = Math.floor(i / 5)
      const x = w * 0.16 + col * (w * 0.17)
      const y = h * 0.32 + row * (h * 0.26)
      const r = Math.max(28, Math.min(w, h) * 0.07)
      this.popBoxes.push({ i, x, y, r })
      const wobble = this.reduced ? 0 : Math.sin(this.t * 2.4 + i) * 5
      const bx = x + wobble
      if (this.popBurst[i]! > 0) {
        const colors = ['#e25b4a', '#f0a020', '#3e8f6a', '#4d7fd6', '#c45bb0']
        for (let p = 0; p < 8; p++) {
          const ang = (p / 8) * Math.PI * 2
          const dist = (0.35 - this.popBurst[i]!) * 80
          g.fillStyle = colors[p % colors.length]!
          g.globalAlpha = this.popBurst[i]! / 0.35
          g.beginPath()
          g.arc(bx + Math.cos(ang) * dist, y + Math.sin(ang) * dist, 3.5, 0, Math.PI * 2)
          g.fill()
        }
        g.globalAlpha = 1
      }
      if (game.popped[i]) {
        g.strokeStyle = '#6b3d22'
        g.lineWidth = 3
        g.beginPath()
        g.moveTo(x, y + r)
        g.lineTo(x, y + r + 28)
        g.stroke()
        g.fillStyle = 'rgba(255,255,255,0.35)'
        g.beginPath()
        g.arc(x, y, r * 0.35, 0, Math.PI * 2)
        g.fill()
        continue
      }
      g.fillStyle = colors[i % colors.length]!
      g.beginPath()
      g.ellipse(bx, y, r * 0.82, r, 0, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = 'rgba(255,255,255,0.45)'
      g.beginPath()
      g.ellipse(bx - r * 0.22, y - r * 0.28, r * 0.18, r * 0.28, -0.4, 0, Math.PI * 2)
      g.fill()
      g.strokeStyle = '#6b3d22'
      g.beginPath()
      g.moveTo(bx, y + r)
      g.lineTo(bx, y + r + 26)
      g.stroke()
    }
    if (game.message) {
      g.fillStyle = '#4a2810'
      g.font = '700 24px "Trebuchet MS", sans-serif'
      g.fillText(game.message, w / 2, h * 0.78)
    }
    this.popFinish = { x: w / 2 - 90, y: h - 92, w: 180, h: 58 }
    g.fillStyle = '#3e6b4f'
    g.beginPath()
    g.roundRect(this.popFinish.x, this.popFinish.y, this.popFinish.w, this.popFinish.h, 16)
    g.fill()
    g.fillStyle = '#fffaf0'
    g.font = '700 26px "Trebuchet MS", sans-serif'
    g.fillText('Finish', w / 2, this.popFinish.y + this.popFinish.h / 2)
    this.hearBox = null
    this.exitBox = game.done ? { x: 18, y: h - 86, w: 120, h: 52 } : null
    if (this.exitBox) {
      g.fillStyle = '#8a5a32'
      g.beginPath()
      g.roundRect(this.exitBox.x, this.exitBox.y, this.exitBox.w, this.exitBox.h, 14)
      g.fill()
      g.fillStyle = '#fff6e0'
      g.font = '700 20px "Trebuchet MS", sans-serif'
      g.fillText('Exit', this.exitBox.x + this.exitBox.w / 2, this.exitBox.y + this.exitBox.h / 2)
    }
  }

  /** Leave a finished pop round immediately so Finish never sits unresponsive. */
  private completePopRound(): void {
    if (this.chestPop?.done && this.encounter) {
      const tapped = tapEncounter(this.encounter, String(this.chestPop.need))
      this.encounter = tapped.game
      const round = currentEncounter(this.encounter)
      this.chestPop = round?.pop ? startPop(round.pop) : null
      this.popBurst = Array.from({ length: POP_BALLOONS }, () => 0)
      this.popLockUntil = performance.now() + 280
      return
    }
    if (!this.pop?.done) return
    if (this.lightPop) {
      this.leaveLightPop(true)
      this.popLockUntil = performance.now() + 280
      return
    }
    if (this.gazeboPop) {
      this.leaveGazeboPop(true)
      this.popLockUntil = performance.now() + 280
      return
    }
    this.mathIndex += 1
    this.pop = null
    this.popFinish = null
    this.exitBox = null
    delete document.body.dataset.pop
    delete document.body.dataset.hut
    const total = questRounds(this.level).length
    if (this.mathIndex >= total) this.onLevelComplete?.(this.level)
    else this.syncPop()
    this.onHud?.()
    this.popLockUntil = performance.now() + 280
  }

  private pickPop(sx: number, sy: number): void {
    const game = this.pop ?? this.chestPop
    if (!game) return
    if (performance.now() < this.popLockUntil) return
    const onFinish = !!this.popFinish && sx >= this.popFinish.x && sx <= this.popFinish.x + this.popFinish.w && sy >= this.popFinish.y && sy <= this.popFinish.y + this.popFinish.h
    if (this.exitBox && sx >= this.exitBox.x && sx <= this.exitBox.x + this.exitBox.w && sy >= this.exitBox.y && sy <= this.exitBox.y + this.exitBox.h) {
      if (this.chestPop) {
        if (this.encounter?.done) this.leaveEncounter()
      } else if (this.pop?.done) {
        this.completePopRound()
      }
      return
    }
    if (game.done) {
      if (onFinish) this.completePopRound()
      return
    }
    if (onFinish) {
      const next = finishPop(game)
      if (this.chestPop) this.chestPop = next
      else this.pop = next
      if (next.done) {
        this.sfx.cheer()
        this.popLockUntil = performance.now() + 220
      } else {
        this.noteGuessMiss(3)
        this.sfx.bump()
        this.popBurst = Array.from({ length: POP_BALLOONS }, () => 0)
        this.popLockUntil = performance.now() + 180
      }
      return
    }
    const hit = this.popBoxes.find((box) => Math.hypot(box.x - sx, box.y - sy) <= box.r * 1.15)
    if (!hit) return
    const wasPopped = game.popped[hit.i]
    const next = tapBalloon(game, hit.i)
    if (!wasPopped && next.popped[hit.i]) this.popBurst[hit.i] = 0.35
    if (this.chestPop) this.chestPop = next
    else this.pop = next
    this.sfx.boing()
  }

  private drawMinimap(): void {
    const g = this.g
    const w = Math.min(148, this.devW * 0.22)
    const h = Math.min(108, this.devH * 0.2)
    const x = 12
    const y = 86
    g.save()
    g.fillStyle = 'rgba(255,250,240,0.92)'
    g.strokeStyle = '#6b3d22'
    g.lineWidth = 3
    g.beginPath()
    g.roundRect(x, y, w, h, 12)
    g.fill()
    g.stroke()
    const sx = (wx: number) => x + 8 + (wx / this.map.w) * (w - 16)
    const sy = (wy: number) => y + 8 + (wy / this.map.h) * (h - 16)
    if (this.map.island.length) {
      g.fillStyle = '#8fbf6a'
      g.beginPath()
      this.map.island.forEach((point, index) => {
        if (index === 0) g.moveTo(sx(point.x), sy(point.y))
        else g.lineTo(sx(point.x), sy(point.y))
      })
      g.closePath()
      g.fill()
    } else {
      g.fillStyle = '#8fbf6a'
      g.fillRect(x + 8, y + 8, w - 16, h - 16)
    }
    g.strokeStyle = '#c4a574'
    g.lineWidth = 2
    for (const road of this.map.roads) {
      if (!road.points.length) continue
      g.beginPath()
      road.points.forEach((point, index) => {
        if (index === 0) g.moveTo(sx(point.x), sy(point.y))
        else g.lineTo(sx(point.x), sy(point.y))
      })
      g.stroke()
    }
    g.fillStyle = '#8a5a32'
    for (const house of this.map.houses) g.fillRect(sx(house.x + 1), sy(house.y + 1), 5, 5)
    for (const prop of this.map.props) {
      if (['bakery', 'barn', 'lighthouse', 'cottage', 'market', 'targets', 'treehouse', 'outpost', 'lodge', 'campfire', 'chest'].includes(prop.kind)) {
        g.fillRect(sx(prop.x) - 2, sy(prop.y) - 2, 5, 5)
      }
    }
    const pickup = this.activePickup()
    if (pickup) {
      g.strokeStyle = '#e0a020'
      g.lineWidth = 2
      g.beginPath()
      g.arc(sx(pickup.x + 0.5), sy(pickup.y + 0.5), 4, 0, Math.PI * 2)
      g.stroke()
    }
    g.fillStyle = '#e23b3b'
    g.beginPath()
    g.arc(sx(this.body.x), sy(this.body.y), 4.5, 0, Math.PI * 2)
    g.fill()
    g.restore()
    document.body.dataset.minimap = '1'
  }

  private drawHud(): void {
    this.laterTray = null
    const g = this.g
    const tp = this.tilePx
    const pad = tp * 0.25
    const w = tp * 3.1
    const h = tp * 0.8
    const x = this.devW - w - pad
    const y = pad
    this.purseBox = { x, y, w, h }
    g.fillStyle = 'rgba(255,250,240,0.94)'
    g.strokeStyle = '#6b3d22'
    g.lineWidth = 2
    g.beginPath()
    g.roundRect(x, y, w, h, 12)
    g.fill()
    g.stroke()
    g.fillStyle = '#e0a800'
    g.font = `bold ${Math.round(tp * 0.4)}px "Trebuchet MS", sans-serif`
    g.textAlign = 'left'
    g.textBaseline = 'middle'
    g.fillText(`★ ${this.progress.stars}`, x + tp * 0.22, y + h / 2 + 1)
    g.fillStyle = '#e0a800'
    g.beginPath()
    g.arc(x + tp * 1.72, y + h / 2, tp * 0.16, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#fff4c2'
    g.beginPath()
    g.arc(x + tp * 1.72, y + h / 2, tp * 0.08, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#24312b'
    g.fillText(String(this.purse), x + tp * 1.98, y + h / 2 + 1)
    this.drawStampPill()
    if (this.place === 'pinecrest') {
      /* Pinecrest keeps the overworld clear of lesson trays. */
    } else if (this.level === 1) {
      document.body.dataset.prompt = this.targetLetter() ? 'Listen' : ''
    } else if (this.level >= 2 && this.level <= 65) this.drawLaterTray()
    else if (this.mathPrompt()) this.drawMathTray()
    else if (this.digraphPrompt()) this.drawDigraphTray()
    else if (this.level >= 3) this.drawPhonicsTray()
    if (this.passportOpen) this.drawPassport()
    else if (this.mode === 'roam' && !this.pop && !this.visit && !this.shopOpen && !this.encounter && !this.bakery && !this.barn && !this.targets && !this.reel && !this.builder && !this.twins) this.drawMinimap()
    document.body.dataset.level = String(this.level)
    this.drawToast()
  }

  private drawToast(): void {
    if (performance.now() >= this.toastUntil) return
    const g = this.g
    const tp = this.tilePx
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

  private openShop(fromDoor = false): void {
    this.shopOpen = true
    this.shopFromDoor = fromDoor
    this.path = []
    this.keys = { left: false, right: false, up: false, down: false }
    this.sfx.door()
    document.body.dataset.hut = 'play'
    document.body.dataset.shop = 'open'
    this.onHud?.()
  }

  private leaveShop(): void {
    if (!this.shopOpen) return
    this.shopOpen = false
    this.exitBox = null
    this.shopCards = []
    const door = buildingDoors(this.map).find((item) => item.kind === 'outpost')
    if (this.shopFromDoor && door) this.standOutside(door)
    this.doorCool = 1.4
    delete document.body.dataset.hut
    delete document.body.dataset.shop
    this.onHud?.()
  }

  private pickShop(sx: number, sy: number): void {
    const hit = (box: { x: number; y: number; w: number; h: number } | null) =>
      !!box && sx >= box.x && sx <= box.x + box.w && sy >= box.y && sy <= box.y + box.h
    if (hit(this.exitBox)) {
      this.leaveShop()
      return
    }
    const card = this.shopCards.find((box) => hit(box))
    if (!card) return
    const chosen = chooseShopItem(
      {
        purse: this.purse,
        unlockedHats: this.unlockedHats,
        equippedHat: this.equippedHat,
        unlockedCompanions: this.unlockedCompanions,
        equippedCompanion: this.equippedCompanion,
      },
      card.id,
    )
    if (chosen.event === 'short') {
      const item = SHOP_ITEMS.find((entry) => entry.id === card.id)
      const need = Math.max(1, (item?.price ?? 0) - this.purse)
      this.toast(`Need ${need} more coins!`)
      this.sfx.bump()
      return
    }
    if (chosen.event === 'unknown') return
    this.purse = chosen.wardrobe.purse
    this.unlockedHats = chosen.wardrobe.unlockedHats
    this.equippedHat = chosen.wardrobe.equippedHat
    this.unlockedCompanions = chosen.wardrobe.unlockedCompanions
    this.equippedCompanion = chosen.wardrobe.equippedCompanion
    this.mate.ready = false
    this.sfx.chime()
    this.onPurse?.()
    document.body.dataset.hat = this.equippedHat
    document.body.dataset.companion = this.equippedCompanion
  }

  private drawShop(): void {
    const g = this.g
    const w = this.devW
    const h = this.devH
    document.body.dataset.hut = 'play'
    document.body.dataset.shop = 'open'
    document.body.dataset.hat = this.equippedHat
    document.body.dataset.companion = this.equippedCompanion
    const interior = outpostArt('outpost-interior.webp')
    if (interior) {
      const scale = Math.max(w / interior.width, h / interior.height)
      const dw = interior.width * scale
      const dh = interior.height * scale
      g.drawImage(interior, (w - dw) / 2, (h - dh) / 2, dw, dh)
    } else {
      g.fillStyle = '#6b4226'
      g.fillRect(0, 0, w, h)
    }
    const shade = g.createLinearGradient(0, 0, 0, 110)
    shade.addColorStop(0, 'rgba(42, 22, 10, 0.62)')
    shade.addColorStop(1, 'rgba(42, 22, 10, 0)')
    g.fillStyle = shade
    g.fillRect(0, 0, w, 110)
    g.fillStyle = '#fff6e0'
    g.font = '700 28px "Trebuchet MS", sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText("Explorer's Outpost", w / 2, 36)
    g.font = '700 18px "Trebuchet MS", sans-serif'
    g.fillText(`${this.purse} coins`, w / 2, 66)
    const layout = shopBoxes(w, h)
    this.shopCards = layout.cards
    this.exitBox = layout.exit
    const artFor = (id: string) => {
      if (id === 'straw') return outpostArt('hat-sun.webp')
      if (id === 'cap') return outpostArt('hat-cap.webp')
      if (id === 'captain') return outpostArt('hat-captain.webp')
      if (id === 'crown') return outpostArt('hat-crown.webp')
      if (id === 'puppy') return outpostArt('companion-puppy.webp')
      if (id === 'kitten') return outpostArt('companion-kitten.webp')
      if (id === 'turtle') return outpostArt('companion-turtle.webp')
      if (id === 'bluebird') return outpostArt('companion-bluebird.webp')
      return null
    }
    for (const box of layout.cards) {
      const item = SHOP_ITEMS.find((entry) => entry.id === box.id)
      if (!item) continue
      const owned = item.kind === 'hat' ? this.unlockedHats.includes(item.id as HatId) : this.unlockedCompanions.includes(item.id as CompanionId)
      const equipped = item.kind === 'hat' ? this.equippedHat === item.id : this.equippedCompanion === item.id
      g.fillStyle = 'rgba(255, 246, 224, 0.94)'
      g.strokeStyle = equipped ? '#e0a800' : '#6b3d22'
      g.lineWidth = equipped ? 5 : 3
      g.beginPath()
      g.roundRect(box.x, box.y, box.w, box.h, 16)
      g.fill()
      g.stroke()
      const pic = Math.min(76, box.h * 0.48, box.w * 0.42)
      const picture = artFor(item.id)
      g.imageSmoothingEnabled = true
      if (picture) {
        const scale = Math.min(pic / picture.width, pic / picture.height)
        const pw = picture.width * scale
        const ph = picture.height * scale
        g.drawImage(picture, box.x + box.w / 2 - pw / 2, box.y + 8, pw, ph)
      } else if (item.id === 'safari') {
        drawSafariPreview(g, box.x + box.w / 2, box.y + 10 + pic * 0.38, pic * 1.05)
      }
      g.fillStyle = '#4a2810'
      g.font = '700 15px "Trebuchet MS", sans-serif'
      g.fillText(item.name, box.x + box.w / 2, box.y + box.h - 36)
      if (equipped) {
        const label = item.kind === 'companion' ? 'With you' : 'Wearing'
        g.font = '700 13px "Trebuchet MS", sans-serif'
        const bw = g.measureText(label).width + 16
        g.fillStyle = '#3e6b4f'
        g.beginPath()
        g.roundRect(box.x + box.w / 2 - bw / 2, box.y + box.h - 26, bw, 20, 10)
        g.fill()
        g.fillStyle = '#f7f1e6'
        g.fillText(label, box.x + box.w / 2, box.y + box.h - 16)
      } else {
        g.font = '700 14px "Trebuchet MS", sans-serif'
        g.fillStyle = '#4a2810'
        g.fillText(owned ? 'Tap to wear' : `${item.price} coins`, box.x + box.w / 2, box.y + box.h - 16)
      }
    }
    g.fillStyle = '#fff6e0'
    g.beginPath()
    g.roundRect(layout.exit.x, layout.exit.y, layout.exit.w, layout.exit.h, 14)
    g.fill()
    g.fillStyle = '#4a2810'
    g.font = '700 20px "Trebuchet MS", sans-serif'
    g.fillText('Leave', layout.exit.x + layout.exit.w / 2, layout.exit.y + layout.exit.h / 2)
    this.drawToast()
  }

  private stepCompanion(dt: number): void {
    if (!this.equippedCompanion) {
      this.mate.ready = false
      return
    }
    const back = this.body.facing === 'left' ? 0.72 : this.body.facing === 'right' ? -0.72 : 0
    const behind = this.body.facing === 'up' ? 0.62 : this.body.facing === 'down' ? -0.58 : 0.18
    const tx = this.body.x + back
    const ty = this.body.y + behind
    if (!this.mate.ready) {
      this.mate = { x: tx, y: ty, ready: true, face: this.body.facing === 'left' ? -1 : 1 }
      return
    }
    const dx = tx - this.mate.x
    if (Math.abs(dx) > 0.02) this.mate.face = dx < 0 ? -1 : 1
    const k = 1 - Math.exp(-dt * 5.5)
    this.mate.x += dx * k
    this.mate.y += (ty - this.mate.y) * k
  }

  /** Cover the baked-in safari hat so a shop hat can sit on the head by itself. */
  private coverSafariHat(fx: number, fy: number, facing: 'down' | 'up' | 'left' | 'right'): void {
    const g = this.g
    const s = this.tilePx
    const hair = this.hero === 'girl' ? '#6a3d26' : '#7a4c2a'
    const shift = facing === 'left' ? -s * 0.05 : facing === 'right' ? s * 0.05 : 0
    g.save()
    g.fillStyle = hair
    g.beginPath()
    g.ellipse(fx + shift, fy - s * 1.28, s * (facing === 'up' ? 0.48 : 0.42), s * 0.26, 0, 0, Math.PI * 2)
    g.fill()
    g.beginPath()
    g.ellipse(fx + shift, fy - s * 1.12, s * 0.56, s * 0.13, 0, 0, Math.PI * 2)
    g.fill()
    g.restore()
  }

  private drawHat(fx: number, fy: number, facing: 'down' | 'up' | 'left' | 'right'): void {
    if (!this.equippedHat || this.equippedHat === 'safari') return
    const file = this.equippedHat === 'straw' ? 'hat-sun.webp' : this.equippedHat === 'cap' ? 'hat-cap.webp' : this.equippedHat === 'captain' ? 'hat-captain.webp' : 'hat-crown.webp'
    const picture = outpostArt(file)
    if (!picture) return
    this.coverSafariHat(fx, fy, facing)
    const g = this.g
    const s = this.tilePx
    const wide = this.equippedHat === 'straw' ? 1.22 : this.equippedHat === 'crown' ? 0.92 : this.equippedHat === 'captain' ? 1.08 : 0.98
    const dw = s * wide
    const dh = dw * (picture.height / picture.width)
    const brim = fy - s * (this.equippedHat === 'crown' ? 1.28 : 1.16)
    const shift = facing === 'left' ? -s * 0.04 : facing === 'right' ? s * 0.04 : 0
    g.save()
    g.imageSmoothingEnabled = true
    g.translate(fx + shift, brim)
    if (facing === 'left') g.scale(-1, 1)
    g.drawImage(picture, -dw / 2, -dh * 0.9, dw, dh)
    g.restore()
  }

  private drawCompanion(): void {
    const id = this.equippedCompanion
    if (!id) return
    const picture = outpostArt(`companion-${id}.webp`)
    const g = this.g
    const tp = this.tilePx
    const flutter = id === 'bluebird'
    const bob = this.reduced ? 0 : Math.sin(this.t * (flutter ? 10 : 8)) * tp * (flutter ? 0.1 : 0.05)
    const x = this.screenX(this.mate.x)
    const foot = this.screenY(this.mate.y)
    const y = foot + bob
    g.save()
    g.fillStyle = 'rgba(36, 49, 32, 0.24)'
    g.beginPath()
    g.ellipse(x, foot, tp * 0.24, tp * 0.07, 0, 0, Math.PI * 2)
    g.fill()
    if (picture) {
      const dh = Math.max(44, Math.min(52, tp * 0.8))
      const dw = dh * (picture.width / picture.height)
      // Puppy art faces right. The others face left.
      const native = id === 'puppy' ? 1 : -1
      g.imageSmoothingEnabled = true
      g.translate(x, y)
      if (this.mate.face !== native) g.scale(-1, 1)
      g.drawImage(picture, -dw / 2, -dh, dw, dh)
    }
    g.restore()
  }

  private drawOutpostProp(footX: number, footY: number, tp: number, g: CanvasRenderingContext2D = this.g): void {
    g.fillStyle = 'rgba(48, 28, 12, 0.26)'
    g.beginPath()
    g.ellipse(footX, footY + tp * 0.04, tp * 1.45, tp * 0.28, 0, 0, Math.PI * 2)
    g.fill()
    const glow = g.createRadialGradient(footX, footY - tp * 0.55, 2, footX, footY - tp * 0.45, tp * 0.85)
    glow.addColorStop(0, 'rgba(255, 206, 110, 0.42)')
    glow.addColorStop(1, 'rgba(255, 206, 110, 0)')
    g.fillStyle = glow
    g.beginPath()
    g.arc(footX, footY - tp * 0.45, tp * 0.85, 0, Math.PI * 2)
    g.fill()
    const picture = outpostArt('outpost-tent.webp')
    if (!picture) return
    const dh = tp * 3.35
    const dw = dh * (picture.width / picture.height)
    g.imageSmoothingEnabled = true
    g.drawImage(picture, footX - dw / 2, footY - dh, dw, dh)
  }

  private drawAmbience(): void {
    if (this.reduced) return
    const g = this.g
    const tp = this.tilePx
    const flowers = this.map.decor.filter((bit) => bit.tile === 2 && bit.y > 28)
    const homes = flowers.length ? flowers : this.map.decor.filter((bit) => bit.tile === 2)
    g.save()
    for (let i = 0; i < 4; i++) {
      const home = homes[i % Math.max(1, homes.length)]
      if (!home) continue
      const x = this.screenX(home.x + 0.5 + Math.sin(this.t * 0.7 + i) * 0.55)
      const y = this.screenY(home.y + 0.2 + Math.cos(this.t * 0.9 + i * 1.3) * 0.28)
      if (x < -20 || y < -20 || x > this.devW + 20 || y > this.devH + 20) continue
      const flap = Math.sin(this.t * 12 + i) * tp * 0.02
      g.fillStyle = i % 2 ? '#f0a0c0' : '#f2d36b'
      g.beginPath()
      g.ellipse(x - tp * 0.08, y, tp * 0.08, Math.max(tp * 0.02, tp * 0.04 + flap), -0.5, 0, Math.PI * 2)
      g.ellipse(x + tp * 0.08, y, tp * 0.08, Math.max(tp * 0.02, tp * 0.04 + flap), 0.5, 0, Math.PI * 2)
      g.fill()
    }
    g.restore()
  }

  private drawLanterns(): void {
    const g = this.g
    const tp = this.tilePx
    g.save()
    for (const door of buildingDoors(this.map)) {
      const x = this.screenX(door.x)
      const y = this.screenY(door.y - 0.35)
      if (x < -40 || y < -40 || x > this.devW + 40 || y > this.devH + 40) continue
      const pulse = this.reduced ? 0.22 : 0.18 + 0.08 * Math.sin(this.t * 2 + door.x)
      const glow = g.createRadialGradient(x, y, 2, x, y, tp * 0.7)
      glow.addColorStop(0, `rgba(255, 214, 120, ${pulse})`)
      glow.addColorStop(1, 'rgba(255, 214, 120, 0)')
      g.fillStyle = glow
      g.beginPath()
      g.arc(x, y, tp * 0.7, 0, Math.PI * 2)
      g.fill()
    }
    g.restore()
  }
}
