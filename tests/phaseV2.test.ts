import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FISH_DRAW_ORIGIN, FISH_TORSO, fishGlyphNudge, fishLetterPoint } from '../src/overworld/fishLetter.ts'

test('fish letters sit on the torso and flip with the swimming direction', () => {
  const right = fishLetterPoint(100, 80, 40, 1, 256, 164, 't')
  const left = fishLetterPoint(100, 80, 40, -1, 256, 164, 't')
  const dw = 40 * 2.55
  const expected = (FISH_TORSO.x - FISH_DRAW_ORIGIN.x) * dw
  assert.ok(expected > 4)
  assert.ok(Math.abs(right.x - (100 + expected)) < 0.6)
  assert.ok(Math.abs(left.x - (100 - expected)) < 0.6)
  assert.ok(right.x > 100)
  assert.ok(left.x < 100)
  assert.ok(Math.abs(right.y - left.y) < 0.01)
})

test('descenders sit higher than tall letters so the ink stays centered', () => {
  assert.ok(fishGlyphNudge('g', 40) < fishGlyphNudge('a', 40))
  assert.ok(fishGlyphNudge('a', 40) < 0)
  assert.ok(fishGlyphNudge('t', 40) > 0)
  assert.ok(fishGlyphNudge('b', 40) > fishGlyphNudge('a', 40))
})
