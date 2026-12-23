import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadSave } from '../src/mastery.ts'
import { bakeryBoxes, currentBakery, startBakery, tapBakery, tickBakery } from '../src/overworld/bakeryGame.ts'
import { barnBoxes, currentBarn, startBarn, tapBarn, tickBarn } from '../src/overworld/barnGame.ts'
import { buildingDoors } from '../src/overworld/hutGame.ts'
import { DIGRAPH_ROUNDS, TAKE_ROUNDS, digraphAnswer, mathAnswer } from '../src/overworld/mathLevels.ts'
import { levelOpen } from '../src/overworld/phonics.ts'
import { buildPhonicsWorld } from '../src/overworld/phonicsMap.ts'
import { canStand } from '../src/overworld/physics.ts'
import { insidePond, pointInPolygon } from '../src/overworld/map.ts'

const steady = () => 0.3

function finishBarn(level: number): void {
  let game = startBarn(level, steady)
  assert.equal(game.rounds.length, 5)
  const first = currentBarn(game)
  assert.ok(first)
  const wrong = game.mode === 'rhyme' ? (first.answer === first.left ? first.right : first.left) : first.choices.find((item) => item !== first.answer)
  assert.ok(wrong)
  const missed = tapBarn(game, wrong)
  assert.equal(missed.event, 'wrong')
  assert.equal(missed.game.caught, 0)
  game = missed.game
  for (let round = 0; round < 5; round++) {
    const current = currentBarn(game)
    assert.ok(current)
    game = tapBarn(game, current.answer).game
    let guard = 0
    while (game.wait > 0 && guard < 12) {
      game = tickBarn(game, 0.2)
      guard += 1
    }
  }
  assert.equal(game.done, true)
}

test('barn sort misses, then finishes five rhyme and bond rounds', () => {
  finishBarn(5)
  finishBarn(8)
  const game = startBarn(4, steady)
  const boxes = barnBoxes(game, 1280, 800)
  assert.equal(boxes.length, 2)
  assert.ok(boxes[0].x + boxes[0].w < boxes[1].x)
})

test('bakery orders miss, then finish counting and addition rounds', () => {
  for (const level of [6, 12]) {
    // Tier 1 bakery counts, tier 2 adds. Both still use four choice trays.
    let game = startBakery(level, steady)
    const first = currentBakery(game)
    assert.ok(first)
    const wrong = first.choices.find((item) => item !== first.answer)
    assert.ok(wrong)
    const missed = tapBakery(game, wrong)
    assert.equal(missed.event, 'wrong')
    game = missed.game
    for (let round = 0; round < 5; round++) {
      const current = currentBakery(game)
      assert.ok(current)
      game = tapBakery(game, current.answer).game
      let guard = 0
      while (game.wait > 0 && guard < 12) {
        game = tickBakery(game, 0.2)
        guard += 1
      }
    }
    assert.equal(game.done, true)
    const boxes = bakeryBoxes(startBakery(level, steady), 768, 1024)
    assert.equal(boxes.length, 4)
    assert.ok(boxes[0].y + boxes[0].h < 1024 - 64)
  }
})

test('levels 11 and 12 unlock after 10, and old saves still load', () => {
  assert.equal(DIGRAPH_ROUNDS.length, 8)
  assert.equal(digraphAnswer(0), 'sh')
  for (const round of TAKE_ROUNDS) assert.ok(round.a - round.b >= 1 && round.a <= 10)
  assert.equal(mathAnswer(12, 0), '3')
  const open = { level1: true, level2: true, level3: true, level4: true, level5: true, level6: true, level7: true, level8: true, level9: true, level10: true }
  assert.equal(levelOpen(11, open), true)
  assert.equal(levelOpen(12, open), false)
  assert.equal(levelOpen(12, { ...open, level11: true }), true)
  const old = loadSave(JSON.stringify({ world: { level: 10, level9Done: true, mathIndex: 2 } }))
  assert.equal(old.world.level, 10)
  assert.deepEqual(old.world.buildingStamps, [])
  const next = loadSave(JSON.stringify({ world: { level: 12, level10Done: true, level11Done: true, buildingStamps: ['barn', 'bakery'] } }))
  assert.equal(next.world.level, 12)
  assert.deepEqual(next.world.buildingStamps, ['barn', 'bakery'])
})

test('the barn, bakery, and market stand on land with doors the hero can leave', () => {
  const world = buildPhonicsWorld()
  for (const kind of ['barn', 'bakery', 'market'] as const) {
    const prop = world.props.find((item) => item.kind === kind)
    assert.ok(prop, kind)
    assert.equal(pointInPolygon(world.island, prop.x, prop.y), true, kind)
    assert.equal(world.ponds.some((pond) => insidePond(pond, prop.x, prop.y)), false, kind)
    const door = buildingDoors(world).find((item) => item.kind === kind)
    assert.ok(door, kind)
    assert.equal(canStand(world, door.x, door.y), true, kind)
  }
})
