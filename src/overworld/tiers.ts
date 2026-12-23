/** Four K–1 building tiers, chosen from the child's active level. */

export type BuildingTier = 1 | 2 | 3 | 4

export function tierFor(level: number): BuildingTier {
  if (level <= 25) return 1
  if (level <= 38) return 2
  if (level <= 52) return 3
  return 4
}

export function tierName(tier: BuildingTier): string {
  return tier === 1 ? 'Stage 1' : tier === 2 ? 'Stage 2' : tier === 3 ? 'Stage 3' : 'Stage 4'
}

export const TIER_WORDS: Record<BuildingTier, string[]> = {
  1: ['map', 'sun', 'pot', 'bed', 'cup', 'hat', 'ten', 'red', 'pig', 'dog', 'cat', 'hen'],
  2: ['ship', 'chin', 'duck', 'shop', 'fish', 'chip', 'thin', 'sock', 'whip', 'chat', 'bath', 'shed'],
  3: ['frog', 'stop', 'flag', 'crab', 'trip', 'drum', 'cake', 'bike', 'home', 'kite', 'lake', 'bone'],
  4: ['rain', 'boat', 'seed', 'leaf', 'star', 'farm', 'corn', 'bird', 'jumping', 'played', 'cats', 'coat'],
}

export const TIER_FISH: Record<BuildingTier, string[]> = {
  1: ['A', 'B', 'C', 'M', 'S', 'T', 'P', 'G'],
  2: ['sh', 'ch', 'th', 'ck', 'wh'],
  3: ['st', 'tr', 'fl', 'cr', 'bl'],
  4: ['cake', 'rain', 'boat', 'star', 'seed'],
}

export const TIER_BUILD: Record<BuildingTier, string[]> = {
  1: ['map', 'sun', 'pot', 'bed', 'cup', 'hat'],
  2: ['ship', 'chat', 'thin', 'duck', 'shop'],
  3: ['frog', 'lake', 'star', 'cake', 'drum'],
  4: ['rain', 'boat', 'seed', 'farm', 'corn'],
}

export function pick<T>(items: T[], rng: () => number): T {
  return items[Math.floor(rng() * items.length)] ?? items[0]!
}

export function shuffle<T>(items: T[], rng: () => number): T[] {
  const copy = items.slice()
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const swap = copy[i]
    copy[i] = copy[j]!
    copy[j] = swap!
  }
  return copy
}

export function wordChoices(pool: string[], target: string, count: number, rng: () => number): string[] {
  const cards = [target]
  for (const word of shuffle(pool.filter((item) => item !== target), rng)) {
    if (cards.length >= count) break
    cards.push(word)
  }
  return shuffle(cards, rng)
}
