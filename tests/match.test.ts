import assert from 'node:assert/strict'
import { test } from 'node:test'
import { makeMatch, matchOk, noteMatchCorrect, shotsBanked, shouldOpenMatch } from '../src/match.ts'
import { mulberry32 } from '../src/content.ts'

test('an open match screen is not rebuilt while it is showing', () => {
  assert.equal(shouldOpenMatch(false), false)
  assert.equal(shouldOpenMatch(true), true)
  assert.equal(shouldOpenMatch(undefined), true)
})

test('five correct matches earn three basketball shots', () => {
  assert.equal(shotsBanked(0), 0)
  assert.equal(shotsBanked(4), 0)
  assert.equal(shotsBanked(5), 3)
  assert.equal(shotsBanked(9), 3)
  assert.equal(shotsBanked(10), 6)
  let correct = 0
  let gained = 0
  for (let i = 0; i < 5; i++) {
    const step = noteMatchCorrect(correct)
    correct = step.correct
    gained += step.shotsGained
  }
  assert.equal(correct, 5)
  assert.equal(gained, 3)
  assert.equal(noteMatchCorrect(4).shotsGained, 3)
  assert.equal(noteMatchCorrect(5).shotsGained, 0)
})

test('match choices use only letters already found, in the same case', () => {
  const rng = mulberry32(3)
  const known = ['A', 'B', 'C', 'D']
  for (let i = 0; i < 20; i++) {
    const item = makeMatch(known, rng)
    assert.ok(item.choices.length >= 3 && item.choices.length <= 4)
    assert.ok(item.choices.includes(item.answer))
    assert.equal(new Set(item.choices).size, item.choices.length)
    for (const choice of item.choices) {
      assert.ok(known.includes(choice.toUpperCase()))
      assert.equal(choice, choice.toUpperCase())
      assert.equal(item.shown, item.answer)
    }
    assert.equal(matchOk(item, item.answer), true)
    const wrong = item.choices.find((choice) => choice !== item.answer)
    if (wrong) assert.equal(matchOk(item, wrong), false)
  }
})
