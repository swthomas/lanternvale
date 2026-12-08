import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LISTEN_COUNT, LISTEN_REPLAY_SECONDS, newListen, pickListenRound, tickListen, touchListen } from '../src/listen.ts'
import { buildGrove } from '../src/overworld/map.ts'
import { findPath } from '../src/overworld/physics.ts'
import { isSolidCell } from '../src/overworld/map.ts'
import { mulberry32 } from '../src/content.ts'
import { emptySave, loadSave, rememberLevelClear } from '../src/mastery.ts'

test('a listen round is ten different letters', () => {
  const round = pickListenRound(mulberry32(3), LISTEN_COUNT)
  assert.equal(round.length, 10)
  assert.equal(new Set(round).size, 10)
  const again = pickListenRound(mulberry32(9))
  assert.notDeepEqual(round, again)
})

test('the right letter advances and a wrong one does not', () => {
  let state = newListen(['M', 'A', 'C'])
  const wrong = touchListen(state, 'G')
  assert.equal(wrong.kind, 'wrong')
  assert.equal(wrong.need, 'M')
  assert.equal(wrong.state.index, 0)
  const brushed = touchListen(wrong.state, 'B')
  assert.equal(brushed.kind, 'ignore')
  const got = touchListen(wrong.state, 'M')
  assert.equal(got.kind, 'correct')
  assert.equal(got.state.index, 1)
  state = got.state
  state = touchListen(state, 'A').state
  const last = touchListen(state, 'C')
  assert.equal(last.finished, true)
  assert.equal(last.kind, 'correct')
})

test('silence for fifteen seconds asks to hear the letter again', () => {
  const state = newListen(['Q'])
  const early = tickListen(state, LISTEN_REPLAY_SECONDS - 0.2)
  assert.equal(early.replay, false)
  const due = tickListen(early.state, 0.2)
  assert.equal(due.replay, true)
  assert.equal(due.state.search, 0)
})

test('finishing the alphabet opens the gate in that same save', () => {
  const world = emptySave().world
  assert.equal(rememberLevelClear(world.level1Done, false), false)
  const open = rememberLevelClear(world.level1Done, true)
  assert.equal(open, true)
  world.level1Done = open
  world.alphabet = 26
  const again = loadSave(JSON.stringify({ world }))
  assert.equal(again.world.level1Done, true)
  assert.equal(again.world.alphabet, 26)
})

test('level 2 progress resumes from the save', () => {
  const save = emptySave()
  save.world.level = 2
  save.world.level1Done = true
  save.world.listenOrder = ['M', 'Q']
  save.world.listenIndex = 1
  const again = loadSave(JSON.stringify(save))
  assert.equal(again.world.level, 2)
  assert.equal(again.world.level1Done, true)
  assert.deepEqual(again.world.listenOrder, ['M', 'Q'])
  assert.equal(again.world.listenIndex, 1)
})

test('every grove letter and the meadow can be walked to', () => {
  const map = buildGrove()
  assert.equal(map.letters.length, 26)
  for (const cell of map.letters) {
    assert.equal(isSolidCell(map, cell.x, cell.y), false, cell.letter)
    assert.ok(findPath(map, map.spawn, { x: cell.x + 0.5, y: cell.y + 0.5 }).length > 0, cell.letter)
  }
  assert.equal(map.spots.some((spot) => spot.id === 'reward'), false)
})
