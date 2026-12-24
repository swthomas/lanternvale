import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildIsland } from '../src/overworld/island.ts'
import { buildPhonicsWorld } from '../src/overworld/phonicsMap.ts'
import { canStand, findPath, SHORE_MARGIN } from '../src/overworld/physics.ts'
import { distanceToPolygon, pointInPolygon } from '../src/overworld/map.ts'
import { finishPop, startPop, tapBalloon } from '../src/overworld/popBalloons.ts'
import { PLAY_CAP_ENABLED } from '../src/mastery.ts'
import { buildingDoors } from '../src/overworld/hutGame.ts'

test('popped balloons stay popped when tapped again', () => {
  let game = startPop(1)
  game = tapBalloon(game, 0)
  assert.equal(game.popped[0], true)
  game = tapBalloon(game, 0)
  assert.equal(game.popped[0], true)
  assert.equal(game.popped.filter(Boolean).length, 1)
  game = finishPop(game)
  assert.equal(game.done, true)
})

test('collectible letters stay inland of the water line', () => {
  const beach = buildIsland('beach')
  for (const cell of beach.letters) {
    const x = cell.x + 0.5
    const y = cell.y + 0.5
    assert.equal(pointInPolygon(beach.island, x, y), true, `${cell.letter} inland`)
    assert.ok(distanceToPolygon(beach.island, x, y) >= 0.85, `${cell.letter} shore ${distanceToPolygon(beach.island, x, y)}`)
    assert.equal(canStand(beach, x, y), true, `${cell.letter} stand`)
  }
})

test('south beach, north edge, cactus, and treehouse stay blocked', () => {
  assert.ok(SHORE_MARGIN >= 0.4)
  const beach = buildIsland('beach')
  assert.equal(canStand(beach, 23.5, 26.4), false)
  assert.equal(canStand(beach, 34.2, 6.2), false)
  const phonics = buildPhonicsWorld()
  const cactus = phonics.trees.find((tree) => tree.kind === 'cactus')
  assert.ok(cactus)
  assert.equal(canStand(phonics, cactus!.x + 0.5, cactus!.y + 0.72), false)
  const tree = phonics.props.find((prop) => prop.kind === 'treehouse')
  assert.ok(tree)
  assert.equal(canStand(phonics, tree!.x, tree!.y), false)
  assert.equal(canStand(phonics, tree!.x, tree!.y - 0.7), false)
})

test('west dock pier is walkable and reachable from the sand', () => {
  const beach = buildIsland('beach')
  const dock = beach.props.find((prop) => prop.kind === 'dock')
  assert.ok(dock)
  assert.equal(canStand(beach, dock!.x, dock!.y), true)
  const pier = beach.bridges.find((bridge) => Math.hypot(bridge.x2 - dock!.x, bridge.y2 - dock!.y) < 3 || Math.hypot(bridge.x1 - dock!.x, bridge.y1 - dock!.y) < 3)
  assert.ok(pier)
  const mid = { x: (pier!.x1 + pier!.x2) / 2, y: (pier!.y1 + pier!.y2) / 2 + 0.7 }
  assert.equal(canStand(beach, mid.x, pier!.y1), true)
  const path = findPath(beach, beach.spawn, { x: dock!.x, y: dock!.y })
  assert.ok(path.length > 0, 'path onto the dock')
  const fromSand = findPath(beach, { x: 12.2, y: 19.6 }, { x: dock!.x, y: dock!.y + 0.7 })
  assert.ok(fromSand.length > 0, 'click onto the pier finds a path')
})

test('sand clearings sit on the island, and every door stays standable', () => {
  const beach = buildIsland('beach')
  for (const bar of beach.clearings) {
    assert.equal(pointInPolygon(beach.island, bar.cx, bar.cy), true, `clearing ${bar.cx},${bar.cy}`)
  }
  for (const door of buildingDoors(beach)) {
    assert.equal(canStand(beach, door.x, door.y), true, door.kind)
  }
  for (const door of buildingDoors(buildPhonicsWorld())) {
    assert.equal(canStand(buildPhonicsWorld(), door.x, door.y), true, `phonics ${door.kind}`)
  }
  assert.equal(PLAY_CAP_ENABLED, false)
})
