import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildReview, L5_SOUNDS, L6_WORDS, L7_ROUNDS, levelOpen, mnemonicAlpha, roundKeepsConfusable, soundRound } from '../src/overworld/phonics.ts'
import { chooseTwin, makeTwinsRound, startTwins } from '../src/overworld/twins.ts'
import { traceCoverage, traceDone, tracePath } from '../src/overworld/trace.ts'
import { buildPhonicsWorld, PHONICS_MEADOW_SPAWN } from '../src/overworld/phonicsMap.ts'
import { canStand } from '../src/overworld/physics.ts'
import { buildingDoors } from '../src/overworld/hutGame.ts'

test('level 5 sounds follow satpin and keep b away from the start', () => {
  assert.deepEqual(soundRound().slice(0, 8), ['S', 'A', 'T', 'P', 'I', 'N', 'M', 'D'])
  assert.deepEqual(L5_SOUNDS.slice(0, 3), ['G', 'O', 'C'])
  assert.equal(L5_SOUNDS.includes('D'), false)
  assert.ok(L5_SOUNDS.indexOf('B') >= 3)
  const taught = new Set([...soundRound(), ...L5_SOUNDS])
  for (const word of L6_WORDS) {
    assert.equal(word.letters.join('').toLowerCase(), word.word)
    for (const letter of word.letters) assert.ok(taught.has(letter), `${word.word} uses ${letter}`)
    assert.equal(/dog|cat|bug|pig|hen|pet/.test(word.word), false)
  }
})

test('picture rounds keep b d p q apart and review starts with misses', () => {
  for (const round of L7_ROUNDS.slice(0, 3)) assert.equal(roundKeepsConfusable(round.choices, 0), true)
  const review = buildReview(['b', 'b', 'm'], ['bed', 'map', 'dog'])
  assert.equal(review[0].kind, 'sound')
  if (review[0].kind === 'sound') assert.equal(review[0].letter, 'B')
  assert.ok(review.some((item) => item.kind === 'word' && item.word === 'bed'))
  assert.equal(review.some((item) => item.kind === 'word' && item.word === 'dog'), false)
  assert.ok(review.length >= 6)
  assert.equal(mnemonicAlpha(0, 8), 1)
  assert.equal(mnemonicAlpha(7, 8), 0)
})

test('levels 5 to 8 unlock in order', () => {
  const none = { level1: true, level2: true, level3: true, level4: false, level5: false, level6: false, level7: false }
  assert.equal(levelOpen(5, none), false)
  assert.equal(levelOpen(5, { ...none, level4: true }), true)
  assert.equal(levelOpen(6, { ...none, level4: true, level5: false }), false)
  assert.equal(levelOpen(8, { ...none, level4: true, level5: true, level6: true, level7: true }), true)
})

test('twins start with c o s and keep confusing letters apart', () => {
  const visit = startTwins(() => 0.1)
  assert.deepEqual(visit.rounds.slice(0, 3).map((round) => round.target), ['C', 'O', 'S'])
  for (let i = 0; i < 20; i++) {
    const round = makeTwinsRound(() => 0.2 + i * 0.01, 0, 4)
    const confusable = [round.target, ...round.cards.map((card) => card.toUpperCase())].filter((letter) => 'BDPQ'.includes(letter))
    assert.ok(new Set(confusable).size <= 1, round.cards.join(''))
  }
  let next = chooseTwin(visit, visit.rounds[0].cards.indexOf('c'), () => 0.2)
  assert.equal(next.streak, 1)
  const wrong = next.rounds[next.index].cards.findIndex((card) => card !== next.rounds[next.index].target.toLowerCase())
  next = { ...next, wait: 0 }
  next = chooseTwin(next, wrong, () => 0.3)
  assert.equal(next.streak, 0)
  assert.equal(next.faded, wrong)
})

test('a generous trace accepts a wobbly path and rejects a scribble in the corner', () => {
  const path = tracePath('C')
  assert.ok(path.length >= 12)
  let minStep = Infinity
  let maxStep = 0
  for (let i = 1; i < path.length; i++) {
    const step = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])
    minStep = Math.min(minStep, step)
    maxStep = Math.max(maxStep, step)
    if (i < path.length - 1) {
      const ax = path[i][0] - path[i - 1][0]
      const ay = path[i][1] - path[i - 1][1]
      const bx = path[i + 1][0] - path[i][0]
      const by = path[i + 1][1] - path[i][1]
      const dot = (ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by))
      assert.ok(dot > 0.9, `C kinks at ${i} (${dot.toFixed(2)})`)
    }
  }
  assert.ok(maxStep / minStep < 1.8, 'dots are evenly spaced')
  const marks = path.map(([x, y]) => ({ x: x + 0.04, y: y - 0.03 }))
  assert.ok(traceCoverage(path, marks, 0.2) >= 0.72)
  assert.equal(traceDone(path, marks, 0.2), true)
  assert.equal(traceDone(path, [{ x: 0.02, y: 0.02 }], 0.2), false)
})

test('the sea is not walkable, and a bridge is', () => {
  const world = buildPhonicsWorld()
  assert.equal(canStand(world, 4, 8), false)
  assert.equal(canStand(world, 28, 42), false)
  for (const bridge of world.bridges) {
    const x = (bridge.x1 + bridge.x2) / 2
    const y = (bridge.y1 + bridge.y2) / 2
    assert.equal(canStand(world, x, y), true)
    const len = Math.hypot(bridge.x2 - bridge.x1, bridge.y2 - bridge.y1) || 1
    const nx = -(bridge.y2 - bridge.y1) / len
    const ny = (bridge.x2 - bridge.x1) / len
    assert.equal(canStand(world, x + nx * 1.15, y + ny * 1.15), false)
    assert.equal(canStand(world, x - nx * 1.15, y - ny * 1.15), false)
  }
})

test('the meadow cottage is on land and the new letters can be stood on', () => {
  const world = buildPhonicsWorld()
  assert.ok(world.biomes?.some((biome) => biome.name === 'meadow'))
  const door = buildingDoors(world).find((item) => item.kind === 'cottage')
  assert.ok(door)
  assert.equal(canStand(world, door.x, door.y), true)
  assert.equal(canStand(world, PHONICS_MEADOW_SPAWN.x, PHONICS_MEADOW_SPAWN.y), true)
  for (const letter of 'GOCKEURHBFL') {
    const cell = world.letters.find((item) => item.area === 'meadow' && item.letter === letter)
    assert.ok(cell, letter)
    assert.equal(canStand(world, cell.x + 0.5, cell.y + 0.5), true, letter)
    assert.equal(cell.theme, 'post')
  }
})
