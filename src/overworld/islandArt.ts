/**
 * Painted island pictures. Original art for Lanternvale, loaded once and
 * scaled once for the current tile size.
 */

export type IslandSpriteName =
  | 'lighthouse'
  | 'treehouse'
  | 'waterfall_cliff'
  | 'hut_a'
  | 'hut_b'
  | 'gazebo'
  | 'dock'
  | 'sailboat'
  | 'palm_a'
  | 'palm_b'
  | 'palm_c'
  | 'tree_a'
  | 'tree_b'
  | 'bush_a'
  | 'bush_b'
  | 'rock_a'
  | 'rock_b'
  | 'rock_c'
  | 'shell_scallop'
  | 'coral'
  | 'flowers'
  | 'coconut'
  | 'market'
  | 'cactus'
  | 'shrub'
  | 'stump'
  | 'post'
  | 'cottage'

type Spec = {
  /** Draw height in tiles, unless `wide` is set (then this is the width). */
  tiles: number
  wide?: boolean
  /** Pixels right of the image centre, and pixels up from the bottom edge. */
  anchor: [number, number]
}

const SPECS: Record<IslandSpriteName, Spec> = {
  lighthouse: { tiles: 6, anchor: [12, 34] },
  treehouse: { tiles: 5.4, anchor: [2, 26] },
  waterfall_cliff: { tiles: 3.8, anchor: [10, 32] },
  hut_a: { tiles: 3.05, anchor: [-8, 9] },
  hut_b: { tiles: 3.2, anchor: [-16, 18] },
  gazebo: { tiles: 2.5, anchor: [-10, 32] },
  dock: { tiles: 3.6, wide: true, anchor: [-2, 54] },
  sailboat: { tiles: 2.35, anchor: [69, 27] },
  palm_a: { tiles: 3.15, anchor: [-18, 14] },
  palm_b: { tiles: 3.05, anchor: [-43, 14] },
  palm_c: { tiles: 3.2, anchor: [-4, 13] },
  tree_a: { tiles: 2.55, anchor: [5, 16] },
  tree_b: { tiles: 2.6, anchor: [14, 17] },
  bush_a: { tiles: 1.35, anchor: [11, 36] },
  bush_b: { tiles: 1.25, anchor: [12, 40] },
  rock_a: { tiles: 1.2, anchor: [7, 46] },
  rock_b: { tiles: 1.05, anchor: [8, 44] },
  rock_c: { tiles: 1.1, anchor: [33, 35] },
  shell_scallop: { tiles: 1.0, wide: true, anchor: [0, 43] },
  coral: { tiles: 1.4, anchor: [6, 45] },
  flowers: { tiles: 1.05, anchor: [2, 32] },
  coconut: { tiles: 1.0, wide: true, anchor: [4, 48] },
  market: { tiles: 2.6, anchor: [0, 8] },
  cactus: { tiles: 2.15, anchor: [0, 6] },
  shrub: { tiles: 1.15, anchor: [0, 8] },
  stump: { tiles: 1.05, wide: true, anchor: [0, 10] },
  post: { tiles: 2.12, anchor: [0, 8] },
  cottage: { tiles: 3.1, anchor: [0, 6] },
}

const NAMES = Object.keys(SPECS) as IslandSpriteName[]
const CORE_TEXTURES = ['tex_grass', 'tex_sand', 'tex_water_shallow', 'tex_water_deep', 'tex_planks'] as const
const EXTRA_TEXTURES = [
  'tex_dirt',
  'tex_forest',
  'bridge_deck',
  'bridge_end',
  'bridge_shadow',
  'shore_foam',
  'path_bit_0',
  'path_bit_1',
  'path_bit_2',
  'path_bit_3',
  'path_bit_4',
  'path_bit_5',
  'path_bit_6',
  'path_bit_7',
] as const
const TEXTURES = [...CORE_TEXTURES, ...EXTRA_TEXTURES] as const
export type IslandTextureName = (typeof TEXTURES)[number]

const images = new Map<string, HTMLImageElement>()
const scaled = new Map<string, HTMLCanvasElement>()
let ready = false

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => resolve(null)
    image.src = url
  })
}

export function islandArtReady(): boolean {
  return ready
}

export async function loadIslandArt(base: string): Promise<void> {
  const root = base.endsWith('/') ? base : `${base}/`
  const files = [...NAMES, ...TEXTURES]
  const loaded = await Promise.all(files.map((name) => loadImage(`${root}art/island/${name}.webp`)))
  files.forEach((name, index) => {
    const image = loaded[index]
    if (image) images.set(name, image)
  })
  ready = CORE_TEXTURES.every((name) => images.has(name))
  scaled.clear()
  await loadHeroSheet(root)
}

export function islandTexture(name: IslandTextureName): HTMLImageElement | null {
  return images.get(name) ?? null
}

export function islandSprite(name: IslandSpriteName): HTMLImageElement | null {
  return images.get(name) ?? null
}

/** Painted outpost, hat, and companion pictures. */
export function outpostArt(file: string): HTMLImageElement | null {
  return images.get(file) ?? null
}

/** Front-facing safari hat cropped from the painted hero sheet. */
export function drawSafariPreview(g: CanvasRenderingContext2D, x: number, y: number, size: number): boolean {
  const sheet = heroSheets.boy
  if (!sheet) return false
  const sw = sheet.width / 4
  const sh = sheet.height / 2
  g.drawImage(sheet, sw * 0.08, 0, sw * 0.84, sh * 0.46, x - size / 2, y - size * 0.08, size, size * 0.78)
  return true
}

function spriteCanvas(name: IslandSpriteName, tilePx: number): HTMLCanvasElement | null {
  const image = images.get(name)
  if (!image) return null
  const key = `${name}@${tilePx}`
  const cached = scaled.get(key)
  if (cached) return cached
  const spec = SPECS[name]
  const aspect = image.width / image.height
  const width = spec.wide ? spec.tiles * tilePx : spec.tiles * tilePx * aspect
  const height = spec.wide ? (spec.tiles * tilePx) / aspect : spec.tiles * tilePx
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(2, Math.round(width))
  canvas.height = Math.max(2, Math.round(height))
  const g = canvas.getContext('2d')
  if (!g) return null
  g.imageSmoothingEnabled = true
  g.drawImage(image, 0, 0, canvas.width, canvas.height)
  scaled.set(key, canvas)
  return canvas
}

export function prepareIslandSprites(tilePx: number): void {
  if (!ready) return
  for (const name of NAMES) spriteCanvas(name, tilePx)
}

/** Draw a sprite so its anchor sits on the foot point. */
export function blitIsland(
  g: CanvasRenderingContext2D,
  name: IslandSpriteName,
  footX: number,
  footY: number,
  tilePx: number,
  scale = 1,
  shiftX = 0,
): boolean {
  const image = images.get(name)
  const canvas = spriteCanvas(name, tilePx)
  if (!image || !canvas) return false
  const spec = SPECS[name]
  const dw = canvas.width * scale
  const dh = canvas.height * scale
  const sx = dw / image.width
  const sy = dh / image.height
  const left = footX - (image.width / 2 + spec.anchor[0]) * sx + shiftX
  const top = footY - (image.height - spec.anchor[1]) * sy
  const shade = shadowSprite()
  const sw = Math.min(dw * 0.42, tilePx * 0.85)
  const sh = sw * (shade.height / shade.width)
  g.drawImage(shade, footX + shiftX - sw / 2, footY - sh / 2, sw, sh)
  g.drawImage(canvas, left, top, dw, dh)
  return true
}

export function holderTiles(name: 'coconut' | 'shell_scallop'): number {
  return SPECS[name].tiles
}

const FACING_COL = { down: 0, left: 1, right: 2, up: 3 } as const
const heroSheets: { boy: HTMLImageElement | null; girl: HTMLImageElement | null } = { boy: null, girl: null }
const rooms: { hut: HTMLImageElement | null; treehouse: HTMLImageElement | null; market: HTMLImageElement | null; cottage: HTMLImageElement | null } = {
  hut: null,
  treehouse: null,
  market: null,
  cottage: null,
}
const hints = new Map<string, HTMLImageElement>()
const wordPictures = new Map<string, HTMLImageElement>()
let shadowCanvas: HTMLCanvasElement | null = null

function shadowSprite(): HTMLCanvasElement {
  if (shadowCanvas) return shadowCanvas
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 24
  const g = canvas.getContext('2d')
  if (g) {
    g.fillStyle = 'rgba(36, 49, 32, 0.28)'
    g.beginPath()
    g.ellipse(32, 12, 26, 8, 0, 0, Math.PI * 2)
    g.fill()
  }
  shadowCanvas = canvas
  return canvas
}

export async function loadHeroSheet(base: string): Promise<void> {
  const root = base.endsWith('/') ? base : `${base}/`
  const [boy, girl, hut, tree, market, room, cottage, cottageRoom] = await Promise.all([
    loadImage(`${root}art/island/hero_boy.webp`),
    loadImage(`${root}art/island/hero_girl.webp`),
    loadImage(`${root}art/island/hut-interior.webp`),
    loadImage(`${root}art/island/treehouse-interior.webp`),
    loadImage(`${root}art/island/market.webp`),
    loadImage(`${root}art/island/market-interior.webp`),
    loadImage(`${root}art/island/cottage.webp`),
    loadImage(`${root}art/island/cottage-interior.webp`),
  ])
  const extras = [
    'outpost-tent.webp',
    'outpost-interior.webp',
    'hat-sun.webp',
    'hat-cap.webp',
    'hat-captain.webp',
    'hat-crown.webp',
    'companion-puppy.webp',
    'companion-kitten.webp',
    'companion-turtle.webp',
    'companion-bluebird.webp',
    'barn-interior.webp',
    'bakery-interior.webp',
    'lighthouse-interior.webp',
    'range-interior.webp',
    'hut-interior.webp',
    'market-interior.webp',
    'cottage-interior.webp',
    'treehouse-interior.webp',
    'fish-orange.webp',
    'fish-gold.webp',
    'fish-red.webp',
    'fish-teal.webp',
    'fish-purple.webp',
    'bakery-cookie.webp',
    'bakery-muffin.webp',
    'archery-target.webp',
    'barn-crate.webp',
    'wood-tile.webp',
    'hut-card.webp',
    'market-tile.webp',
    'cottage-card.webp',
    'math-apple.webp',
    'math-star-gem.webp',
    'sailboat-dock.webp',
    'fp-bridge.webp',
    'fp-chest.webp',
    'pine-tree.webp',
    'chest-landmark.webp',
    'ranger-lodge.webp',
    'campfire-landmark.webp',
    'fp-lodge.webp',
    'fp-campfire.webp',
  ]
  const painted = await Promise.all(extras.map((file) => loadImage(`${root}art/island/${file}`)))
  extras.forEach((file, index) => {
    const image = painted[index]
    if (image) images.set(file, image)
  })
  const ocean = await loadImage(`${root}assets/sailing-ocean-backdrop.jpg`)
  if (ocean) images.set('sailing-ocean-backdrop.jpg', ocean)
  heroSheets.boy = boy
  heroSheets.girl = girl
  rooms.hut = hut
  rooms.treehouse = tree
  rooms.market = room
  rooms.cottage = cottageRoom
  if (market) images.set('market', market)
  if (cottage) images.set('cottage', cottage)
  const words = ['map', 'pan', 'pin', 'mat', 'pot', 'top', 'hot', 'red', 'ten', 'bed', 'sun', 'cup', 'mud', 'hug', 'step', 'flag', 'drip', 'clap']
  const hintLetters = ['s', 'a', 't', 'p', 'i', 'n', 'm', 'd', 'g', 'o', 'c', 'k', 'e', 'u', 'r', 'h', 'b', 'f', 'l']
  await Promise.all(
    words.map(async (word) => {
      const picture = await loadImage(`${root}art/island/word-${word}.webp`)
      if (picture) wordPictures.set(word, picture)
    }),
  )
  await Promise.all(
    hintLetters.map(async (letter) => {
      const picture = await loadImage(`${root}art/island/hint-${letter}.webp`)
      if (picture) hints.set(letter, picture)
    }),
  )
}

/** Front-facing painted hero for the title-screen portrait buttons. */
export function drawHeroPortrait(g: CanvasRenderingContext2D, who: 'boy' | 'girl', width: number, height: number): boolean {
  const sheet = heroSheets[who]
  if (!sheet) return false
  const sw = sheet.width / 4
  const sh = sheet.height / 2
  const dh = height * 0.96
  const dw = dh * (sw / sh)
  g.imageSmoothingEnabled = true
  g.drawImage(sheet, 0, 0, sw, sh, (width - dw) / 2, height - dh, dw, dh)
  return true
}

/** Painted hero, four directions, stand and step. Returns false until that sheet has loaded. */
export function drawPaintedHero(
  g: CanvasRenderingContext2D,
  who: 'boy' | 'girl',
  facing: 'down' | 'up' | 'left' | 'right',
  frame: number,
  footX: number,
  footY: number,
  tilePx: number,
): boolean {
  const sheet = heroSheets[who]
  if (!sheet) return false
  const col = FACING_COL[facing]
  const row = frame % 2
  const sw = sheet.width / 4
  const sh = sheet.height / 2
  const dh = tilePx * 1.65
  const dw = dh * (sw / sh)
  g.save()
  g.fillStyle = 'rgba(36, 49, 32, 0.28)'
  g.beginPath()
  g.ellipse(footX, footY, tilePx * 0.32, tilePx * 0.11, 0, 0, Math.PI * 2)
  g.fill()
  g.imageSmoothingEnabled = true
  g.drawImage(sheet, col * sw, row * sh, sw, sh, footX - dw / 2, footY - dh + tilePx * 0.08, dw, dh)
  g.restore()
  return true
}

/** Painted hut or treehouse room, covering the canvas. */
export function drawHint(g: CanvasRenderingContext2D, letter: string, x: number, y: number, size: number): boolean {
  const image = hints.get(letter.toLowerCase())
  if (!image) return false
  const w = size * (image.width / image.height)
  g.drawImage(image, x - w / 2, y - size / 2, w, size)
  return true
}

export function drawWordPicture(g: CanvasRenderingContext2D, word: string, x: number, y: number, size: number): boolean {
  const image = wordPictures.get(word)
  if (!image) return false
  const w = size * (image.width / image.height)
  g.drawImage(image, x - w / 2, y - size / 2, w, size)
  return true
}

export function drawRoom(g: CanvasRenderingContext2D, kind: 'hut' | 'treehouse' | 'market' | 'cottage', width: number, height: number): boolean {
  const image = rooms[kind]
  if (!image) return false
  const scale = Math.max(width / image.width, height / image.height)
  const dw = image.width * scale
  const dh = image.height * scale
  g.drawImage(image, (width - dw) / 2, (height - dh) / 2, dw, dh)
  return true
}
