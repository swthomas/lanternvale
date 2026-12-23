import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadSave } from '../src/mastery.ts'
import { bridgeRounds, chestRounds, currentEncounter, startEncounter, tapEncounter, tickEncounter } from '../src/overworld/encounters.ts'
import { buildPhonicsWorld } from '../src/overworld/phonicsMap.ts'
import { buildPinecrest, PINE_BRIDGE, PINE_CHEST, PINE_DOCK, PINE_SPAWN } from '../src/overworld/pinecrestMap.ts'
import { canStand, newBody, step } from '../src/overworld/physics.ts'
import { distanceToPolygon, pointInPolygon } from '../src/overworld/map.ts'

test('Lanternvale has a sail dock on land beside the shore', () => {
  const world = buildPhonicsWorld()
  const dock = world.props.find((prop) => prop.kind === 'sail')
  assert.ok(dock)
  assert.equal(pointInPolygon(world.island, dock.x, dock.y), true)
  assert.ok(distanceToPolygon(world.island, dock.x, dock.y) < 3)
  assert.equal(canStand(world, dock.x + 1.2, dock.y), true)
})

test('Pinecrest keeps the creek shut until the bridge is repaired', () => {
  const shut = buildPinecrest(false)
  const open = buildPinecrest(true)
  assert.equal(canStand(shut, PINE_SPAWN.x, PINE_SPAWN.y), true)
  assert.equal(canStand(shut, PINE_DOCK.x + 1.4, PINE_DOCK.y), true)
  assert.equal(canStand(shut, 32.5, PINE_BRIDGE.y1), false)
  assert.equal(canStand(open, 32.5, PINE_BRIDGE.y1), true)
  assert.equal(canStand(open, PINE_CHEST.x, PINE_CHEST.y + 1.2), true)
  assert.equal(canStand(open, 8, 20), false)
  const body = newBody(PINE_SPAWN.x, PINE_SPAWN.y)
  for (let i = 0; i < 24; i++) step(body, shut, { x: 1, y: 0 }, 0.05)
  const walked = body.x
  assert.ok(walked > PINE_SPAWN.x + 0.4)
  for (let i = 0; i < 24; i++) step(body, shut, { x: -1, y: 0 }, 0.05)
  assert.ok(body.x < walked - 0.3)
  const edge = newBody(30.2, 20.2)
  for (let i = 0; i < 40; i++) step(edge, shut, { x: 1, y: 0 }, 0.05)
  assert.ok(edge.x < 32.2)
  for (let i = 0; i < 20; i++) step(edge, shut, { x: -1, y: 0 }, 0.05)
  assert.ok(edge.x < 31.2)
})

test('bridge and chest rounds stay valid across the four stages', () => {
  for (const level of [2, 8, 14, 20]) {
    for (const round of [...bridgeRounds(level, () => 0.3), ...chestRounds(level, () => 0.4)]) {
      assert.ok(round.answer.length > 0 && round.answer.length <= 8)
      assert.equal(round.choices.length, 3)
      assert.ok(round.choices.includes(round.answer))
      assert.equal(new Set(round.choices).size, 3)
    }
    let game = startEncounter('bridge', level, () => 0.2)
    const first = currentEncounter(game)
    assert.ok(first)
    game = tapEncounter(game, first.choices.find((item) => item !== first.answer) ?? '').game
    assert.equal(game.caught, 0)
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
})

test('old saves load with the bridge still broken', () => {
  const old = loadSave(JSON.stringify({ world: { level: 8, purse: 4 } }))
  assert.equal(old.world.bridgeFixed, false)
  const next = loadSave(JSON.stringify({ world: { level: 20, bridgeFixed: true } }))
  assert.equal(next.world.bridgeFixed, true)
})
