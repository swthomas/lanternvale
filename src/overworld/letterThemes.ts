/**
 * Letter holders. Each biome registers a theme: a sprite, an idle motion,
 * and a collect effect. The letter is painted on the holder so a child can
 * read it: light ink with a dark stroke on a dark holder, or dark ink on a
 * light holder.
 *
 * Future themes (not built): desert painted rocks, forest acorn tokens,
 * snow ice blocks, village lanterns. No animals.
 */

export const MIN_LETTER = 0.5
/**
 * CSS pixels per tile on an iPad 768 CSS px wide. The canvas is about 675
 * device px across and a tile is 48 of those, so about 14 tiles fit.
 */
export const IPAD_CSS_PER_TILE = 768 / (675 / 48)
export const MIN_HIT = 0.7
/** White letter on the brown coconut. */
export const LIGHT_INK = '#fffaf0'
/** Dark brown letter on the pale shell, and the coconut's outline. */
export const DARK_INK = '#4a2810'

export type LetterMotion = 'bob' | 'shimmer'
export type LetterCollect = 'crack' | 'open'
export type LetterContrast = 'light-on-dark' | 'dark-on-light'

export type LetterTheme = {
  id: string
  /** Set only by defineTheme, after the readability check. */
  readable: true
  /** Glyph height as a fraction of one tile. */
  letter: number
  /** Pickup radius in tiles. */
  hit: number
  /** Fill colour of the capital. */
  ink: string
  /** Outline colour. Dark on a light letter, light on a dark letter. */
  stroke: string
  contrast: LetterContrast
  motion: LetterMotion
  collect: LetterCollect
}

const registry: LetterTheme[] = []

function channel(hex: string, shift: number): number {
  return parseInt(hex.slice(1 + shift, 3 + shift), 16)
}

/** Relative luminance, 0–255. */
export function inkLuma(hex: string): number {
  const value = hex.toLowerCase()
  return 0.2126 * channel(value, 0) + 0.7152 * channel(value, 2) + 0.0722 * channel(value, 4)
}

export function isLightInk(hex: string): boolean {
  return inkLuma(hex) >= 170
}

export function isDarkInk(hex: string): boolean {
  return inkLuma(hex) <= 90
}

/** Rejects a theme that would draw a small or low-contrast letter. */
export function defineTheme(theme: Omit<LetterTheme, 'readable'>): LetterTheme {
  if (theme.letter < MIN_LETTER) throw new Error(`${theme.id} letter is too small`)
  if (theme.hit < MIN_HIT) throw new Error(`${theme.id} hit area is too small`)
  if (theme.contrast === 'light-on-dark') {
    if (!isLightInk(theme.ink) || !isDarkInk(theme.stroke)) throw new Error(`${theme.id} needs a light letter and a dark stroke`)
  } else if (!isDarkInk(theme.ink) || !isLightInk(theme.stroke)) {
    throw new Error(`${theme.id} needs a dark letter and a light stroke`)
  }
  const ready: LetterTheme = { ...theme, readable: true }
  registry.push(ready)
  return ready
}

export function listThemes(): readonly LetterTheme[] {
  return registry
}

/** Only the current target is drawn. Collected and future letters stay hidden. */
export function lettersToDraw<T extends { letter: string }>(letters: T[], target: string | null): T[] {
  if (!target) return []
  return letters.filter((cell) => cell.letter === target)
}

export function themeById(id: string): LetterTheme {
  const found = registry.find((theme) => theme.id === id)
  if (!found) throw new Error(`unknown letter theme ${id}`)
  return found
}

export const coconutTheme = defineTheme({
  id: 'coconut',
  letter: 0.62,
  hit: MIN_HIT,
  ink: LIGHT_INK,
  stroke: DARK_INK,
  contrast: 'light-on-dark',
  motion: 'bob',
  collect: 'crack',
})

export const rockTheme = defineTheme({
  id: 'rock',
  letter: 0.62,
  hit: MIN_HIT,
  ink: DARK_INK,
  stroke: LIGHT_INK,
  contrast: 'dark-on-light',
  motion: 'bob',
  collect: 'crack',
})

export const postTheme = defineTheme({
  id: 'post',
  letter: 0.62,
  hit: MIN_HIT,
  ink: DARK_INK,
  stroke: LIGHT_INK,
  contrast: 'dark-on-light',
  motion: 'bob',
  collect: 'crack',
})

export const stumpTheme = defineTheme({
  id: 'stump',
  letter: 0.62,
  hit: MIN_HIT,
  ink: DARK_INK,
  stroke: LIGHT_INK,
  contrast: 'dark-on-light',
  motion: 'bob',
  collect: 'crack',
})

export const stoneTheme = defineTheme({
  id: 'stone',
  letter: 0.62,
  hit: MIN_HIT,
  ink: '#3a2414',
  stroke: '#fffaf0',
  contrast: 'dark-on-light',
  motion: 'bob',
  collect: 'crack',
})

export const shellTheme = defineTheme({
  id: 'shell',
  letter: 0.62,
  hit: MIN_HIT,
  ink: DARK_INK,
  stroke: LIGHT_INK,
  contrast: 'dark-on-light',
  motion: 'shimmer',
  collect: 'open',
})
