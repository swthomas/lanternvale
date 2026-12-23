import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CAMP_COINS, campCount, campRounds, currentEncounter, lodgeRounds, LODGE_COINS, ridgeStage, startEncounter, tapEncounter, tickEncounter } from '../src/overworld/encounters.ts'
import { buildPinecrest, PINE_CAMP, PINE_CAMP_STAND, PINE_LODGE, PINE_LODGE_PORCH, PINE_SPAWN } from '../src/overworld/pinecrestMap.ts'
import { canStand } from '../src/overworld/physics.ts'
import { buildDailyQuest, markDailyStep, stepMatches } from '../src/overworld/dailyQuest.ts'
import { pointInPolygon } from '../src/overworld/map.ts'

test('ranger lodge and campfire stay on Pinecrest with a walkable approach', () => {
  const map = buildPinecrest(false)
  assert.equal(pointInPolygon(map.island, PINE_LODGE.x, PINE_LODGE.y), true)
  assert.equal(pointInPolygon(map.island, PINE_CAMP.x, PINE_CAMP.y), true)
  assert.equal(canStand(map, PINE_LODGE.x, PINE_LODGE.y), false)
  assert.equal(canStand(map, PINE_CAMP.x, PINE_CAMP.y), false)
  assert.equal(canStand(map, PINE_LODGE_PORCH.x, PINE_LODGE_PORCH.y), true)
  assert.equal(canStand(map, PINE_CAMP_STAND.x, PINE_CAMP_STAND.y), true)
  assert.equal(canStand(map, PINE_SPAWN.x, PINE_SPAWN.y), true)
  assert.ok(map.props.some((prop) => prop.kind === 'lodge'))
  assert.ok(map.props.some((prop) => prop.kind === 'campfire'))
  assert.ok(map.props.some((prop) => prop.kind === 'chest'))
  assert.ok(map.props.some((prop) => prop.kind === 'sail'))
})

test('lodge and campfire rounds stay K-1 across levels 1 to 50', () => {
  assert.equal(ridgeStage(1), 1)
  assert.equal(ridgeStage(25), 1)
  assert.equal(ridgeStage(26), 2)
  assert.equal(ridgeStage(38), 2)
  assert.equal(ridgeStage(39), 3)
  assert.equal(ridgeStage(52), 3)
  assert.equal(ridgeStage(53), 4)
  assert.equal(ridgeStage(65), 4)
  for (const level of [4, 14, 24, 36, 48]) {
    for (const round of [...lodgeRounds(level, () => 0.2), ...campRounds(level, () => 0.4)]) {
      assert.equal(round.choices.length, 3)
      assert.ok(round.choices.includes(round.answer))
      assert.equal(new Set(round.choices).size, 3)
      assert.ok(round.prompt.length > 0)
    }
    let game = startEncounter('lodge', level, () => 0.3)
    for (let i = 0; i < 3; i++) {
      const round = currentEncounter(game)
      assert.ok(round)
      game = tapEncounter(game, round.answer).game
      let guard = 0
      while (game.wait > 0 && guard < 8) {
        game = tickEncounter(game, 0.2)
        guard += 1
      }
    }
    assert.equal(game.done, true)
  }
  assert.equal(campCount(4, 0), 3)
  assert.equal(campCount(30, 0), 0)
  assert.equal(LODGE_COINS, 3)
  assert.equal(CAMP_COINS, 4)
})

test('lodge and campfire can finish a daily phonics or math stop', () => {
  const quest = buildDailyQuest('2026-12-23', 'explorer', [], 8)
  const phonics = quest.steps[1]!
  const math = quest.steps[2]!
  assert.equal(stepMatches(phonics, phonics.go), true)
  assert.equal(stepMatches(math, math.go), true)
  const marked = markDailyStep({ dailyDate: quest.date, dailyDone: [], dailyClaimed: false }, phonics.id)
  assert.deepEqual(marked.dailyDone, [phonics.id])
  assert.ok(['treehouse', 'lighthouse', 'cottage', 'market', 'barn', 'bridge', 'lodge'].includes(phonics.go))
  assert.ok(['targets', 'bakery', 'chest', 'campfire'].includes(math.go))
})
