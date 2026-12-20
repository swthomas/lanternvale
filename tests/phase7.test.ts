import assert from 'node:assert/strict'
import { test } from 'node:test'
import { splitGraphemes } from '../src/graphemes.ts'

test('graphemes keep digraphs and vowel teams together', () => {
  assert.deepEqual(
    splitGraphemes('map').map((item) => item.text),
    ['m', 'a', 'p'],
  )
  assert.deepEqual(
    splitGraphemes('rain').map((item) => item.text),
    ['r', 'ai', 'n'],
  )
  assert.deepEqual(
    splitGraphemes('cake').map((item) => item.text),
    ['c', 'a', 'k', 'e'],
  )
  assert.deepEqual(splitGraphemes('cake').at(-1)?.sounds, [])
  assert.deepEqual(
    splitGraphemes('sh').map((item) => item.text),
    ['sh'],
  )
})
