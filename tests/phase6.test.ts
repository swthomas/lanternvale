import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadSave } from '../src/mastery.ts'
import { buildPhonicsWorld } from '../src/overworld/phonicsMap.ts'
import { buildingDoors } from '../src/overworld/hutGame.ts'
import { canStand } from '../src/overworld/physics.ts'
import { pointInPolygon } from '../src/overworld/map.ts'
import { emptyBook, exportSaveCode, importSaveCode } from '../src/profiles.ts'
import { chooseShopItem, defaultWardrobe, SHOP_ITEMS } from '../src/shop.ts'

test('the treasure shop unlocks, equips, and spends coins', () => {
  assert.equal(SHOP_ITEMS.length, 9)
  let wardrobe = defaultWardrobe(20)
  const short = chooseShopItem(defaultWardrobe(2), 'straw')
  assert.equal(short.event, 'short')
  assert.equal(short.wardrobe.purse, 2)
  const bought = chooseShopItem(wardrobe, 'straw')
  assert.equal(bought.event, 'bought')
  assert.equal(bought.wardrobe.purse, 15)
  assert.equal(bought.wardrobe.equippedHat, 'straw')
  wardrobe = bought.wardrobe
  const off = chooseShopItem(wardrobe, 'straw')
  assert.equal(off.event, 'unequipped')
  assert.equal(off.wardrobe.equippedHat, '')
  const again = chooseShopItem(off.wardrobe, 'straw')
  assert.equal(again.event, 'equipped')
  assert.equal(again.wardrobe.purse, 15)
  const puppy = chooseShopItem(again.wardrobe, 'puppy')
  assert.equal(puppy.event, 'bought')
  assert.equal(puppy.wardrobe.purse, 5)
  assert.equal(puppy.wardrobe.equippedCompanion, 'puppy')
  const bare = chooseShopItem(puppy.wardrobe, 'puppy')
  assert.equal(bare.event, 'unequipped')
  assert.equal(bare.wardrobe.equippedCompanion, '')
})

test('shop unlocks round-trip in local saves and older LV2 codes', () => {
  const book = emptyBook()
  book.profiles[0]!.save.world.purse = 4
  book.profiles[0]!.save.world.unlockedHats = ['safari', 'straw']
  book.profiles[0]!.save.world.equippedHat = 'straw'
  book.profiles[0]!.save.world.unlockedCompanions = ['puppy']
  book.profiles[0]!.save.world.equippedCompanion = 'puppy'
  const round = importSaveCode(exportSaveCode(book))
  assert.equal(round.ok, true)
  if (round.ok) {
    const world = round.book.profiles[0]!.save.world
    assert.equal(world.purse, 4)
    assert.equal(world.equippedHat, 'straw')
    assert.equal(world.equippedCompanion, 'puppy')
    assert.ok(world.unlockedHats.includes('straw'))
  }
  const old = loadSave(JSON.stringify({ world: { level: 8, purse: 3 } }))
  assert.equal(old.world.equippedHat, 'safari')
  assert.deepEqual(old.world.unlockedHats, ['safari'])
  assert.equal(old.world.equippedCompanion, '')
  const raw = JSON.parse(Buffer.from(exportSaveCode(emptyBook()).slice(4), 'base64').toString('utf8')) as {
    profiles: { save: { world: Record<string, unknown> } }[]
  }
  delete raw.profiles[0]!.save.world.unlockedHats
  delete raw.profiles[0]!.save.world.equippedHat
  delete raw.profiles[0]!.save.world.unlockedCompanions
  delete raw.profiles[0]!.save.world.equippedCompanion
  const legacy = `LV2.${Buffer.from(JSON.stringify(raw), 'utf8').toString('base64')}`
  const restored = importSaveCode(legacy)
  assert.equal(restored.ok, true)
  if (restored.ok) assert.equal(restored.book.profiles[0]?.save.world.equippedHat, 'safari')
})

test('the explorer outpost stands on dry land with a door and a trail', () => {
  const world = buildPhonicsWorld()
  const prop = world.props.find((item) => item.kind === 'outpost')
  assert.ok(prop)
  assert.equal(pointInPolygon(world.island, prop.x, prop.y), true)
  const door = buildingDoors(world).find((item) => item.kind === 'outpost')
  assert.ok(door)
  assert.equal(canStand(world, door.x, door.y), true)
  assert.ok(world.roads.length >= 22)
})
