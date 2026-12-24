import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  castReel,
  GROWNUPS_CSS,
  hitReel,
  pickReelTarget,
  reelBanner,
  reelBoxes,
  reelMode,
  reelPrompt,
  REEL_DROP,
  REEL_PULL,
  REEL_ROUNDS,
  REEL_SPLASH,
  separates,
  startReel,
  tickReel,
  type ReelEvent,
  type ReelGame,
} from '../src/overworld/reelGame.ts'

const steady = () => 0.2

function play(game: ReelGame, id: number, rng: () => number = steady): { game: ReelGame; events: ReelEvent[] } {
  let next = castReel(game, id)
  const events: ReelEvent[] = []
  const steps = Math.ceil((REEL_DROP + REEL_PULL + REEL_SPLASH + 0.2) / 0.05) + 2
  for (let i = 0; i < steps; i++) {
    const stepped = tickReel(next, 0.05, rng)
    next = stepped.game
    if (stepped.event) events.push(stepped.event)
    if (!next.cast && next.wait <= 0 && i > 4) break
  }
  return { game: next, events }
}

test('letter-name levels and sound levels use different prompts', () => {
  assert.equal(reelMode(1), 'name')
  assert.equal(reelMode(2), 'name')
  for (const level of [3, 4, 5, 6, 7, 8]) assert.equal(reelMode(level), 'sound')
  const named = startReel({ level: 1, focus: 'C', pool: ['A', 'B', 'C', 'D', 'E'], missed: [] }, steady)
  assert.equal(named.mode, 'name')
  assert.equal(reelPrompt(named), 'Listen and find the letter!')
  assert.equal(reelPrompt(named).includes('C'), false)
  const sounded = startReel({ level: 5, focus: 'G', pool: ['G', 'O', 'C', 'K', 'E'], missed: [] }, steady)
  assert.equal(sounded.mode, 'sound')
  assert.equal(reelPrompt(sounded), 'Listen for the sound')
  assert.ok(sounded.floats.every((float) => float.glyph === float.glyph.toLowerCase()))
  assert.equal(reelPrompt(named).toLowerCase().includes('fish'), false)
})

test('a missed letter is reeled before the current focus', () => {
  const target = pickReelTarget({ level: 5, focus: 'G', pool: ['G', 'O', 'C', 'K'], missed: ['O'] }, () => 0.1)
  assert.equal(target, 'O')
  const game = startReel({ level: 3, focus: 'S', pool: ['S', 'A', 'T', 'P'], missed: ['A'] }, () => 0.1)
  assert.equal(game.target, 'A')
  assert.equal(game.floats.filter((float) => float.letter === 'A').length, 1)
  assert.ok(game.floats.length >= 4 && game.floats.length <= 5)
})

test('tapping the wrong float splashes and leaves the round in place', () => {
  let game = startReel({ level: 1, focus: 'B', pool: ['A', 'B', 'C', 'M'], missed: [] }, steady)
  const target = game.target
  const wrong = game.floats.find((float) => float.letter !== target)
  assert.ok(wrong)
  const played = play(game, wrong.id)
  game = played.game
  assert.equal(played.events.some((event) => event.kind === 'wrong'), true)
  assert.equal(played.events.find((event) => event.kind === 'wrong')?.picked, wrong.letter)
  assert.equal(game.target, target)
  assert.equal(game.caught, 0)
  assert.equal(game.done, false)
  assert.equal(game.cast, null)
  const again = castReel(game, wrong.id)
  assert.ok(again.cast)
})

test('a wrong hook keeps the fish struggling before it swims off', () => {
  let game = startReel({ level: 1, focus: 'B', pool: ['A', 'B', 'C', 'M'], missed: [] }, steady)
  const wrong = game.floats.find((float) => float.letter !== game.target)
  assert.ok(wrong)
  game = castReel(game, wrong.id)
  for (let i = 0; i < 10; i++) game = tickReel(game, 0.05).game
  assert.equal(game.cast?.kind, 'splash')
  assert.ok((game.cast?.t ?? 0) < REEL_SPLASH)
  for (let i = 0; i < 20; i++) game = tickReel(game, 0.05).game
  assert.equal(game.cast, null)
})

test('tapping the right float reels it in and starts the next round', () => {
  const game = startReel({ level: 2, focus: 'M', pool: ['M', 'A', 'T', 'S'], missed: [] }, steady)
  const right = game.floats.find((float) => float.letter === game.target)
  assert.ok(right)
  const played = play(game, right.id, () => 0.4)
  assert.equal(played.events.some((event) => event.kind === 'right'), true)
  assert.equal(played.events.some((event) => event.kind === 'ask'), true)
  assert.equal(played.game.caught, 1)
  assert.equal(played.game.index, 1)
  assert.equal(played.game.done, false)
  assert.equal(played.game.floats.some((float) => float.letter === played.game.target), true)
})

test('five catches finish the session with a reward', () => {
  let game = startReel({ level: 8, focus: 'S', pool: ['S', 'A', 'T', 'P', 'I'], missed: [] }, steady)
  for (let round = 0; round < REEL_ROUNDS; round++) {
    const right = game.floats.find((float) => float.letter === game.target)
    assert.ok(right, `round ${round}`)
    const played = play(game, right.id, () => 0.3)
    game = played.game
  }
  assert.equal(game.done, true)
  assert.equal(game.caught, REEL_ROUNDS)
  assert.equal(game.message, 'reward')
  assert.equal(reelPrompt(game), 'A coin for you!')
  assert.equal(game.floats.length, 0)
})

test('hit testing uses the same boxes as the floats and ignores a second tap', () => {
  const game = startReel({ level: 1, focus: 'A', pool: ['A', 'B', 'C', 'D'], missed: [] }, steady)
  const boxes = reelBoxes(game, 768, 1024, 0)
  assert.equal(boxes.length, game.floats.length)
  assert.equal(hitReel(game, boxes[0]!.x, boxes[0]!.y, 768, 1024, 0), boxes[0]!.id)
  assert.equal(hitReel(game, 2, 2, 768, 1024, 0), null)
  const busy = castReel(game, boxes[0]!.id)
  assert.equal(hitReel(busy, boxes[1]!.x, boxes[1]!.y, 768, 1024, 0), null)
  assert.equal(castReel(busy, boxes[1]!.id).cast?.id, boxes[0]!.id)
})

test('the prompt banner stays clear of the Grown-ups button', () => {
  const screens = [
    { cssW: 768, cssH: 1024, dpr: 1 },
    { cssW: 768, cssH: 1024, dpr: 1.25 },
    { cssW: 1280, cssH: 720, dpr: 1 },
    { cssW: 1280, cssH: 800, dpr: 2 },
    { cssW: 900, cssH: 700, dpr: 1 },
  ]
  for (const screen of screens) {
    const scale = Math.min(1.25, Math.max(1, screen.dpr))
    const cap = screen.cssH > 720 ? 720 / screen.cssH : 1
    const width = Math.round(screen.cssW * cap * scale)
    const height = Math.round(screen.cssH * cap * scale)
    const banner = reelBanner(width, height, screen.cssW, screen.cssH)
    const sx = width / screen.cssW
    const sy = height / screen.cssH
    const grown = { x: GROWNUPS_CSS.x * sx, y: GROWNUPS_CSS.y * sy, w: GROWNUPS_CSS.w * sx, h: GROWNUPS_CSS.h * sy }
    const clearance = Math.max(
      banner.x - (grown.x + grown.w),
      grown.x - (banner.x + banner.w),
      banner.y - (grown.y + grown.h),
      grown.y - (banner.y + banner.h),
    )
    assert.ok(clearance >= 12, `${screen.cssW}x${screen.cssH}@${screen.dpr} gap ${clearance.toFixed(1)}`)
    assert.ok(banner.w > 160)
    assert.ok(banner.x >= 0 && banner.x + banner.w <= width + 1)
  }
})

test('floats drift slowly and stay on the water', () => {
  let game = startReel({ level: 7, focus: 'P', pool: ['S', 'P', 'M', 'T', 'H'], missed: [] }, steady)
  const startX = game.floats[0]!.x
  for (let i = 0; i < 50; i++) game = tickReel(game, 0.05, steady).game
  assert.notEqual(game.floats[0]!.x, startX)
  for (const float of game.floats) {
    assert.ok(float.x >= 0.12 && float.x <= 0.88)
    assert.ok(float.y >= 0.18 && float.y <= 0.86)
  }
  const boxes = reelBoxes(game, 1024, 768, 1)
  assert.ok(boxes.every((box) => box.r >= 42))
})
