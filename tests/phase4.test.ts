import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadSave } from '../src/mastery.ts'
import { L13_SOUNDS, L13_WORDS, L14_WORDS, L15_ROUNDS, L16_ROUNDS } from '../src/overworld/laterLevels.ts'
import { levelOpen } from '../src/overworld/phonics.ts'
import { exportSaveCode, importSaveCode, emptyBook } from '../src/profiles.ts'
import { matchSpokenReading } from '../src/readAloud.ts'

test('matchSpokenReading accepts homophones, exact words, and partial sentences', () => {
  assert.equal(matchSpokenReading('Son!', 'sun').ok, true)
  assert.equal(matchSpokenReading('I read it', 'red').ok, true)
  assert.equal(matchSpokenReading('two', 'to').ok, true)
  assert.equal(matchSpokenReading('jam', 'jam').ok, true)
  assert.equal(matchSpokenReading('van', 'jam').ok, false)
  const sentence = matchSpokenReading('um the red dog ran please', 'The red dog ran.')
  assert.equal(sentence.ok, true)
  assert.ok(sentence.matched.includes('dog'))
  const partial = matchSpokenReading('the red dog', 'The red dog ran.')
  assert.equal(partial.ok, true)
  assert.equal(matchSpokenReading('the dog', 'The red dog ran.').ok, false)
  const messy = matchSpokenReading('...A big, cat sat!!', 'A big cat sat.')
  assert.equal(messy.ok, true)
  assert.equal(matchSpokenReading('hello there', 'The frog can hop.').ok, false)
})

test('levels 13 to 16 unlock in order and old saves still load', () => {
  assert.equal(L13_SOUNDS.length, 7)
  assert.equal(L13_WORDS.length, 10)
  assert.equal(L14_WORDS.length, 10)
  assert.equal(L15_ROUNDS[3]?.answer, 14)
  assert.equal(L16_ROUNDS[0]?.sentence, 'The red dog ran.')
  const open = {
    level1: true, level2: true, level3: true, level4: true, level5: true, level6: true,
    level7: true, level8: true, level9: true, level10: true, level11: true, level12: true,
  }
  assert.equal(levelOpen(13, open), true)
  assert.equal(levelOpen(14, open), false)
  assert.equal(levelOpen(16, { ...open, level13: true, level14: true, level15: true }), true)
  const old = loadSave(JSON.stringify({ world: { level: 12, level11Done: true, mathIndex: 2 } }))
  assert.equal(old.world.level, 12)
  assert.equal(old.world.micReadAloud, false)
  assert.equal(old.world.level12Done, false)
  const book = emptyBook()
  book.profiles[0]!.save.world.level = 16
  book.profiles[0]!.save.world.level15Done = true
  book.profiles[0]!.save.world.micReadAloud = true
  const round = importSaveCode(exportSaveCode(book))
  assert.equal(round.ok, true)
  if (round.ok) {
    assert.equal(round.book.profiles[0]?.save.world.level, 16)
    assert.equal(round.book.profiles[0]?.save.world.micReadAloud, true)
  }
})
