import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadSave, emptySave } from '../src/mastery.ts'
import { ADD_ROUNDS, COUNT_ROUNDS, mathAnswer } from '../src/overworld/mathLevels.ts'
import { levelOpen } from '../src/overworld/phonics.ts'
import { buildPhonicsWorld } from '../src/overworld/phonicsMap.ts'
import { buildingDoors } from '../src/overworld/hutGame.ts'
import { canStand } from '../src/overworld/physics.ts'
import { pointInPolygon, insidePond } from '../src/overworld/map.ts'
import { builderSlotLayout, builderTileBoxes, currentBuilder, startBuilder, tapBuilder, tickBuilder } from '../src/overworld/wordBuilder.ts'
import { hitTarget, startTargets, tapTarget, targetBoxes, tickTargets } from '../src/overworld/targetGame.ts'

const steady = () => 0.2

test('word builder fills three sounds, shakes on a miss, and finishes five words', () => {
  let game = startBuilder(steady)
  assert.equal(game.words.length, 5)
  assert.ok(game.tiles.length >= 5 && game.tiles.length <= 6)
  const first = currentBuilder(game)
  assert.ok(first)
  const wrong = game.tiles.find((letter) => letter !== first.letters[0])
  assert.ok(wrong)
  const missed = tapBuilder(game, wrong)
  assert.equal(missed.event?.kind, 'wrong')
  assert.equal(missed.game.step, 0)
  assert.ok(missed.game.shake > 0)
  game = missed.game
  for (let round = 0; round < 5; round++) {
    const word = currentBuilder(game)
    assert.ok(word)
    for (const letter of word.letters) {
      const tapped = tapBuilder(game, letter)
      game = tapped.game
      assert.notEqual(tapped.event?.kind, 'wrong')
    }
    assert.equal(game.step, 3)
    let guard = 0
    while (game.wait > 0 && guard < 20) {
      game = tickBuilder(game, 0.2, steady).game
      guard += 1
    }
  }
  assert.equal(game.done, true)
})

test('target pop bounces a miss and rewards five hits for letters and math', () => {
  let game = startTargets({ level: 5, focus: 'G', pool: ['G', 'O', 'C', 'K', 'E'] }, steady)
  assert.equal(game.mode, 'sound')
  assert.ok(game.marks.length >= 4 && game.marks.length <= 5)
  const wrong = game.marks.find((mark) => mark.label !== game.target)
  assert.ok(wrong)
  game = tapTarget(game, wrong.id)
  let stepped = tickTargets(game, 0.5, steady)
  assert.equal(stepped.event?.kind, 'wrong')
  assert.equal(stepped.game.caught, 0)
  game = stepped.game
  for (let round = 0; round < 5; round++) {
    const right = game.marks.find((mark) => mark.label === game.target)
    assert.ok(right)
    game = tapTarget(game, right.id)
    stepped = tickTargets(game, 0.5, steady)
    game = stepped.game
    if (round < 4) {
      assert.equal(stepped.event?.kind, 'hit')
      let guard = 0
      while (game.wait > 0 && guard < 20) {
        game = tickTargets(game, 0.2, steady).game
        guard += 1
      }
    }
  }
  assert.equal(game.done, true)
  assert.equal(stepped.event?.kind, 'reward')

  const math = startTargets({ level: 10, focus: '5', pool: ['1', '2', '3'] }, steady)
  assert.equal(math.mode, 'math')
  assert.match(math.prompt, /\d \+ \d/)
  assert.ok(math.marks.every((mark) => /^\d+$/.test(mark.label)))
  const boxes = targetBoxes(math, 800, 600, 0)
  assert.equal(hitTarget(math, boxes[0].x, boxes[0].y, 800, 600, 0), boxes[0].id)
})

test('levels 9 and 10 count and add within ten, and old saves still load', () => {
  assert.equal(COUNT_ROUNDS.length, 10)
  assert.deepEqual(
    COUNT_ROUNDS.map((round) => round.count),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  )
  for (const round of ADD_ROUNDS) assert.ok(round.a + round.b <= 10)
  assert.equal(mathAnswer(9, 0), '1')
  assert.equal(mathAnswer(10, 2), '5')
  const open = { level1: true, level2: true, level3: true, level4: true, level5: true, level6: true, level7: true, level8: true, level9: false }
  assert.equal(levelOpen(9, open), true)
  assert.equal(levelOpen(10, open), false)
  assert.equal(levelOpen(10, { ...open, level9: true }), true)
  const old = emptySave()
  old.world.level = 8
  const loaded = loadSave(JSON.stringify({ world: { level: 8, level7Done: true, stars: 2 } }))
  assert.equal(loaded.world.level, 8)
  assert.equal(loaded.world.level8Done, false)
  assert.equal(loaded.world.mathIndex, 0)
  const next = loadSave(JSON.stringify({ world: { level: 10, level8Done: true, level9Done: true, mathIndex: 4 } }))
  assert.equal(next.world.level, 10)
  assert.equal(next.world.mathIndex, 4)
})

test('word builder answer slots stay clear of the letter tiles', () => {
  for (const [width, height] of [
    [1280, 800],
    [768, 1024],
    [1024, 768],
  ] as const) {
    const game = startBuilder(steady)
    const slots = builderSlotLayout(width, height)
    const tiles = builderTileBoxes(game, width, height)
    const slotBottom = slots.y + slots.size
    assert.ok(slots.tileTop - slotBottom >= 24, `${width}x${height} gap ${slots.tileTop - slotBottom}`)
    for (const tile of tiles) {
      assert.ok(tile.y >= slots.tileTop - 0.5)
      assert.ok(tile.y + tile.h < height - 64, `${width}x${height} tile hits the buttons`)
    }
  }
})

test('the lighthouse and target range stand on land with a door the hero can leave', () => {
  const world = buildPhonicsWorld()
  for (const kind of ['lighthouse', 'targets'] as const) {
    const prop = world.props.find((item) => item.kind === kind)
    assert.ok(prop, kind)
    assert.equal(pointInPolygon(world.island, prop.x, prop.y), true, kind)
    assert.equal(world.ponds.some((pond) => insidePond(pond, prop.x, prop.y)), false, kind)
    const door = buildingDoors(world).find((item) => item.kind === kind)
    assert.ok(door, kind)
    assert.equal(canStand(world, door.x, door.y), true, kind)
    const outside = canStand(world, door.x, door.y + 0.75) || canStand(world, door.x, door.y + 1.05) || canStand(world, door.x, door.y - 0.55)
    assert.equal(outside, true, kind)
  }
  assert.ok(world.letters.filter((cell) => cell.area === 'meadow').length >= 10)
})
