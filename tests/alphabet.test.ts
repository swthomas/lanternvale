import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  HINT_SECONDS,
  LETTERS,
  knownLetters,
  letterChoices,
  letterOf,
  meadowOpen,
  newAlpha,
  rewardsEarned,
  tickAlpha,
  touchAlpha,
} from '../src/alphabet.ts'
import { emptySave, loadSave } from '../src/mastery.ts'
import { mulberry32 } from '../src/content.ts'

test('letters are collected only in order', () => {
  let state = newAlpha()
  for (const letter of LETTERS) {
    if (letter !== 'A') {
      const early = touchAlpha(state, 'A')
      assert.equal(early.kind, 'wrong')
      state = early.state
      state = { ...state, cooldown: 0 }
    }
    const got = touchAlpha(state, letter)
    assert.equal(got.kind, 'correct')
    assert.equal(got.letter, letter)
    state = got.state
  }
  assert.equal(state.found, 26)
  assert.equal(letterOf(state.found), null)
  assert.equal(touchAlpha(state, 'A').kind, 'done')
})

test('a wrong letter stays uncollected and a cooldown swallows the next brush', () => {
  let state = newAlpha()
  state = touchAlpha(state, 'A').state
  state = touchAlpha(state, 'B').state
  const wrong = touchAlpha(state, 'G')
  assert.equal(wrong.kind, 'wrong')
  assert.equal(wrong.need, 'C')
  assert.equal(wrong.state.found, 2)
  assert.equal(wrong.letter, 'G')
  const brushed = touchAlpha(wrong.state, 'D')
  assert.equal(brushed.kind, 'ignore')
  assert.equal(brushed.state.found, 2)
  const still = touchAlpha(wrong.state, 'C')
  assert.equal(still.kind, 'correct')
  assert.equal(still.state.found, 3)
  assert.equal(letterOf(still.state.found), 'D')
})

test('the hint starts after twenty seconds and resets when the letter is found', () => {
  let state = newAlpha()
  let started = false
  const early = tickAlpha(state, HINT_SECONDS - 0.1)
  assert.equal(early.hintStarted, false)
  assert.equal(early.state.hint, false)
  const due = tickAlpha(early.state, 0.2)
  assert.equal(due.hintStarted, true)
  assert.equal(due.state.hint, true)
  started = due.hintStarted
  const found = touchAlpha(due.state, 'A')
  assert.equal(found.state.hint, false)
  assert.equal(found.state.search, 0)
  assert.equal(started, true)
})

test('a reward unlocks after every five letters and Z does not add a sixth', () => {
  assert.equal(rewardsEarned(0), 0)
  assert.equal(rewardsEarned(4), 0)
  assert.equal(rewardsEarned(5), 1)
  assert.equal(rewardsEarned(10), 2)
  assert.equal(rewardsEarned(25), 5)
  assert.equal(rewardsEarned(26), 5)
  let state = newAlpha()
  for (const letter of LETTERS.slice(0, 5)) {
    const got = touchAlpha(state, letter)
    state = got.state
    assert.equal(got.reward, letter === 'E')
  }
  assert.equal(meadowOpen(state.found, 0), true)
  assert.equal(meadowOpen(state.found, 1), false)
  assert.deepEqual(knownLetters(5), ['A', 'B', 'C', 'D', 'E'])
})

test('reward letters are chosen only from letters already found', () => {
  const rng = mulberry32(7)
  const known = ['A', 'B', 'C', 'D', 'E']
  for (let i = 0; i < 30; i++) {
    const pick = letterChoices(known, rng)
    assert.ok(known.includes(pick.target))
    assert.ok(pick.options.includes(pick.target))
    assert.equal(new Set(pick.options).size, pick.options.length)
    for (const letter of pick.options) assert.ok(known.includes(letter))
    assert.equal(pick.options.includes('F'), false)
  }
})

test('alphabet progress resumes from the save', () => {
  const save = emptySave()
  save.world.alphabet = 7
  save.world.rewardsClaimed = 1
  save.world.demos = ['fishing', 'nope']
  save.world.stickers = ['alphabet']
  const again = loadSave(JSON.stringify(save))
  assert.equal(again.world.alphabet, 7)
  assert.equal(again.world.rewardsClaimed, 1)
  assert.deepEqual(again.world.demos, ['fishing'])
  assert.equal(letterOf(again.world.alphabet), 'H')
  assert.equal(meadowOpen(again.world.alphabet, again.world.rewardsClaimed), false)
  const blank = loadSave('{"sessionMinutes":10}')
  assert.equal(blank.world.alphabet, 0)
  assert.equal(blank.world.rewardsClaimed, 0)
  assert.deepEqual(blank.world.demos, [])
})
