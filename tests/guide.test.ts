import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bounceVector, coinsToShow, guideCoins, knockDistance, loseCoins } from '../src/guide.ts'
import { buildMap, isSolidCell } from '../src/overworld/map.ts'
import { findPath } from '../src/overworld/physics.ts'

test('guide coins follow a walkable path and appear one at a time', () => {
  const map = buildMap()
  const goal = map.letters.find((cell) => cell.letter === 'J')
  assert.ok(goal)
  const path = findPath(map, map.spawn, { x: goal.x + 0.5, y: goal.y + 0.5 })
  assert.ok(path.length > 8, 'the path walks around the village')
  const coins = guideCoins(path, 3)
  assert.ok(coins.length >= 2)
  let previous = -1
  for (const coin of coins) {
    const index = path.findIndex((step) => step.x === coin.x && step.y === coin.y)
    assert.ok(index > previous, 'coins stay in path order')
    previous = index
    assert.ok(index < path.length - 1, 'no coin sits on the letter')
    assert.equal(isSolidCell(map, Math.floor(coin.x), Math.floor(coin.y)), false)
  }
  assert.equal(coinsToShow(0, coins.length), 0)
  assert.equal(coinsToShow(0.7, coins.length), 1)
  assert.equal(coinsToShow(1.4, coins.length), 2)
  assert.equal(coinsToShow(100, coins.length), coins.length)
})

test('a blocked straight line still gets a trail around the wall', () => {
  const path = [
    { x: 1.5, y: 1.5 },
    { x: 2.5, y: 1.5 },
    { x: 3.5, y: 1.5 },
    { x: 3.5, y: 2.5 },
    { x: 3.5, y: 3.5 },
    { x: 3.5, y: 4.5 },
  ]
  const coins = guideCoins(path, 2)
  assert.deepEqual(coins, [
    { x: 3.5, y: 1.5 },
    { x: 3.5, y: 3.5 },
  ])
})

test('a wrong letter spends coins and never drops below zero', () => {
  assert.deepEqual(loseCoins(10), { have: 7, lost: 3 })
  assert.deepEqual(loseCoins(2), { have: 0, lost: 2 })
  assert.deepEqual(loseCoins(0), { have: 0, lost: 0 })
  assert.deepEqual(loseCoins(-4), { have: 0, lost: 0 })
  const push = bounceVector(5, 5, 6, 5)
  assert.ok(push.vx < 0)
  assert.ok(Math.abs(push.vy) < 0.01)
  const slide = knockDistance()
  assert.ok(slide > 0.9 && slide < 1.15, `knockback is about one tile, was ${slide}`)
})
