import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { glyphFor, makeLetterItem, makeNumberItem, mulberry32 } from '../src/content.ts'

describe('items', () => {
  it('builds letter choices with the answer and both cases', () => {
    const rng = mulberry32(4)
    for (let i = 0; i < 40; i++) {
      const item = makeLetterItem(rng, i % 2 === 0 ? 'sound' : 'name')
      assert.equal(item.choices.length, 3)
      assert.equal(new Set(item.choices.map((choice) => choice.letter)).size, 3)
      assert.ok(item.choices.some((choice) => choice.letter === item.answer))
      assert.ok(item.choices.some((choice) => choice.upper))
      assert.ok(item.choices.some((choice) => !choice.upper))
      for (const choice of item.choices) {
        const glyph = glyphFor(choice)
        assert.equal(glyph, choice.upper ? choice.letter.toUpperCase() : choice.letter)
      }
    }
  })

  it('builds numeral choices inside 0 to 10', () => {
    const rng = mulberry32(9)
    for (let i = 0; i < 40; i++) {
      const item = makeNumberItem(rng, i % 2 === 0 ? 'set' : 'group')
      assert.equal(item.choices.length, 3)
      assert.ok(item.count >= 0 && item.count <= 10)
      assert.ok(item.choices.includes(item.count))
      assert.equal(new Set(item.choices).size, 3)
      for (const choice of item.choices) assert.ok(choice >= 0 && choice <= 10)
    }
  })
})
