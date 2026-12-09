/**
 * Letter holders. Each biome registers a theme: a pre-rendered sprite, an idle
 * motion, and a collect effect. The letter itself is always drawn by
 * `paintReadablePatch` so a child can read it.
 *
 * Future themes (not built): desert painted rocks, forest acorn tokens,
 * snow ice blocks, village lanterns. No animals.
 */

export const MIN_LETTER = 0.5
export const MIN_HIT = 0.7
/** Light patch behind every letter. Dark ink sits on this. */
export const READABLE_PATCH = '#fff6d8'
export const READABLE_INK = '#24312b'

export type LetterMotion = 'bob' | 'shimmer'
export type LetterCollect = 'crack' | 'open'

export type LetterTheme = {
  id: string
  /** Set only by defineTheme, after the readability check. */
  readable: true
  /** Glyph height as a fraction of one tile. */
  letter: number
  /** Pickup radius in tiles. */
  hit: number
  patch: string
  ink: string
  motion: LetterMotion
  collect: LetterCollect
}

const registry: LetterTheme[] = []

/** Rejects a theme that would draw a small or low-contrast letter. */
export function defineTheme(theme: Omit<LetterTheme, 'readable'>): LetterTheme {
  if (theme.letter < MIN_LETTER) throw new Error(`${theme.id} letter is too small`)
  if (theme.hit < MIN_HIT) throw new Error(`${theme.id} hit area is too small`)
  if (theme.patch.toLowerCase() !== READABLE_PATCH) throw new Error(`${theme.id} patch is not the shared light plaque`)
  if (theme.ink.toLowerCase() !== READABLE_INK) throw new Error(`${theme.id} ink is not the shared dark colour`)
  const ready: LetterTheme = { ...theme, readable: true }
  registry.push(ready)
  return ready
}

export function listThemes(): readonly LetterTheme[] {
  return registry
}

export function themeById(id: string): LetterTheme {
  const found = registry.find((theme) => theme.id === id)
  if (!found) throw new Error(`unknown letter theme ${id}`)
  return found
}

export const coconutTheme = defineTheme({
  id: 'coconut',
  letter: 0.52,
  hit: MIN_HIT,
  patch: READABLE_PATCH,
  ink: READABLE_INK,
  motion: 'bob',
  collect: 'crack',
})

export const shellTheme = defineTheme({
  id: 'shell',
  letter: 0.52,
  hit: MIN_HIT,
  patch: READABLE_PATCH,
  ink: READABLE_INK,
  motion: 'shimmer',
  collect: 'open',
})
