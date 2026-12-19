import assert from 'node:assert/strict'
import { test } from 'node:test'
import { emptySave } from '../src/mastery.ts'
import { addProfile, emptyBook, exportSaveCode, importSaveCode, loadBook, renameProfile } from '../src/profiles.ts'

test('a blank or broken save becomes one Explorer profile', () => {
  assert.equal(loadBook(null).profiles[0]?.name, 'Explorer')
  assert.equal(loadBook('{nope').profiles.length, 1)
  assert.equal(loadBook('{"version":2,"profiles":[]}').profiles[0]?.name, 'Explorer')
})

test('an older single save is kept as Explorer', () => {
  const save = emptySave()
  save.world.stars = 3
  save.world.level = 5
  save.world.hero = 'girl'
  const book = loadBook(JSON.stringify(save))
  assert.equal(book.profiles.length, 1)
  assert.equal(book.profiles[0]?.save.world.stars, 3)
  assert.equal(book.profiles[0]?.save.world.level, 5)
  assert.equal(book.profiles[0]?.save.world.hero, 'girl')
})

test('profiles stay separate and stop at four', () => {
  let book = emptyBook()
  book = addProfile(book, 'Sam')
  book = addProfile(book, 'Lee')
  book = addProfile(book, 'Noor')
  book = addProfile(book, 'Too many')
  assert.equal(book.profiles.length, 4)
  book = renameProfile(book, '  Noor  ')
  assert.equal(book.profiles.find((item) => item.id === book.activeId)?.name, 'Noor')
  const explorer = book.profiles.find((item) => item.name === 'Explorer')
  assert.ok(explorer)
  explorer.save.world.stars = 1
  const sam = book.profiles.find((item) => item.name === 'Sam')
  assert.equal(sam?.save.world.stars, 0)
})

test('a save code round-trips and garbage is rejected', () => {
  const book = emptyBook()
  book.profiles[0]!.save.world.stars = 4
  book.profiles[0]!.save.world.purse = 7
  const code = exportSaveCode(book)
  const loaded = importSaveCode(code)
  assert.equal(loaded.ok, true)
  if (loaded.ok) {
    assert.equal(loaded.book.profiles[0]?.save.world.stars, 4)
    assert.equal(loaded.book.profiles[0]?.save.world.purse, 7)
  }
  assert.equal(importSaveCode('').ok, false)
  assert.equal(importSaveCode('hello').ok, false)
  assert.equal(importSaveCode('LV2.@@@@').ok, false)
  assert.equal(importSaveCode('LV2.' + btoa('{"version":1}')).ok, false)
})
