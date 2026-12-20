/** Explorer's Outpost. Coins unlock hats and companions. No timers or loot boxes. */

export type HatId = 'safari' | 'straw' | 'cap' | 'captain' | 'crown'
export type CompanionId = 'puppy' | 'kitten' | 'turtle' | 'bluebird'

export type ShopItem = {
  id: HatId | CompanionId
  kind: 'hat' | 'companion'
  name: string
  price: number
}

export const SHOP_ITEMS: ShopItem[] = [
  { id: 'safari', kind: 'hat', name: 'Safari Hat', price: 0 },
  { id: 'straw', kind: 'hat', name: 'Straw Sun Hat', price: 5 },
  { id: 'cap', kind: 'hat', name: 'Red Explorer Cap', price: 8 },
  { id: 'captain', kind: 'hat', name: "Sea Captain's Hat", price: 12 },
  { id: 'crown', kind: 'hat', name: 'Golden Crown', price: 20 },
  { id: 'puppy', kind: 'companion', name: 'Little Puppy', price: 10 },
  { id: 'kitten', kind: 'companion', name: 'Tabby Kitten', price: 12 },
  { id: 'turtle', kind: 'companion', name: 'Baby Sea Turtle', price: 15 },
  { id: 'bluebird', kind: 'companion', name: 'Bluebird', price: 18 },
]

export type Wardrobe = {
  purse: number
  unlockedHats: HatId[]
  equippedHat: HatId | ''
  unlockedCompanions: CompanionId[]
  equippedCompanion: CompanionId | ''
}

export function defaultWardrobe(purse = 0): Wardrobe {
  return { purse, unlockedHats: ['safari'], equippedHat: 'safari', unlockedCompanions: [], equippedCompanion: '' }
}

export function cleanWardrobe(value: { unlockedHats?: string[]; equippedHat?: string; unlockedCompanions?: string[]; equippedCompanion?: string } | null | undefined, purse: number): Wardrobe {
  const hats = new Set<HatId>(['safari'])
  const companions = new Set<CompanionId>()
  for (const id of value?.unlockedHats ?? []) {
    if (SHOP_ITEMS.some((item) => item.kind === 'hat' && item.id === id)) hats.add(id as HatId)
  }
  for (const id of value?.unlockedCompanions ?? []) {
    if (SHOP_ITEMS.some((item) => item.kind === 'companion' && item.id === id)) companions.add(id as CompanionId)
  }
  const equippedHat = value?.equippedHat && hats.has(value.equippedHat as HatId) ? (value.equippedHat as HatId) : 'safari'
  const equippedCompanion =
    value?.equippedCompanion && companions.has(value.equippedCompanion as CompanionId) ? (value.equippedCompanion as CompanionId) : ''
  return {
    purse,
    unlockedHats: [...hats],
    equippedHat,
    unlockedCompanions: [...companions],
    equippedCompanion,
  }
}

export type ShopBox = { id: string; x: number; y: number; w: number; h: number }

/** Big cards that stay tappable on an iPad mini. */
export function shopBoxes(width: number, height: number): { cards: ShopBox[]; exit: ShopBox } {
  const cols = width < 720 ? 2 : 3
  const gap = 12
  const top = Math.max(92, height * 0.16)
  const bottom = height - 78
  const rows = Math.ceil(SHOP_ITEMS.length / cols)
  const cardW = Math.min(220, (width - 36 - gap * (cols - 1)) / cols)
  const cardH = Math.min(118, (bottom - top - gap * (rows - 1)) / rows)
  const gridW = cols * cardW + (cols - 1) * gap
  const left = (width - gridW) / 2
  const cards = SHOP_ITEMS.map((item, index) => {
    const col = index % cols
    const row = Math.floor(index / cols)
    return { id: item.id, x: left + col * (cardW + gap), y: top + row * (cardH + gap), w: cardW, h: cardH }
  })
  return { cards, exit: { id: 'exit', x: 16, y: height - 64, w: 120, h: 48 } }
}

/** Buy if needed, then equip. Tapping the equipped item takes it off, except the free safari hat stays available. */
export function chooseShopItem(wardrobe: Wardrobe, id: string): { wardrobe: Wardrobe; event: 'bought' | 'equipped' | 'unequipped' | 'short' | 'unknown' } {
  const item = SHOP_ITEMS.find((entry) => entry.id === id)
  if (!item) return { wardrobe, event: 'unknown' }
  const next = { ...wardrobe, unlockedHats: wardrobe.unlockedHats.slice(), unlockedCompanions: wardrobe.unlockedCompanions.slice() }
  if (item.kind === 'hat') {
    const hat = item.id as HatId
    if (!next.unlockedHats.includes(hat)) {
      if (next.purse < item.price) return { wardrobe, event: 'short' }
      next.purse -= item.price
      next.unlockedHats.push(hat)
      next.equippedHat = hat
      return { wardrobe: next, event: 'bought' }
    }
    if (next.equippedHat === hat) {
      next.equippedHat = hat === 'safari' ? 'safari' : ''
      return { wardrobe: next, event: next.equippedHat === hat ? 'equipped' : 'unequipped' }
    }
    next.equippedHat = hat
    return { wardrobe: next, event: 'equipped' }
  }
  const companion = item.id as CompanionId
  if (!next.unlockedCompanions.includes(companion)) {
    if (next.purse < item.price) return { wardrobe, event: 'short' }
    next.purse -= item.price
    next.unlockedCompanions.push(companion)
    next.equippedCompanion = companion
    return { wardrobe: next, event: 'bought' }
  }
  if (next.equippedCompanion === companion) {
    next.equippedCompanion = ''
    return { wardrobe: next, event: 'unequipped' }
  }
  next.equippedCompanion = companion
  return { wardrobe: next, event: 'equipped' }
}
