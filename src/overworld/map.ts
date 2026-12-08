// Tile map for the overworld. Pure data and helpers: no DOM, so node --test can run it.
export const TILE = 16
export const MAP_W = 40
export const MAP_H = 28

export type SpotId = 'letters' | 'numbers' | 'reward' | 'hunt'
export type Spot = { id: SpotId; x: number; y: number; icon: string }
export type House = { x: number; y: number; roof: 'red' | 'blue'; spot: SpotId | null }
export type Coin = { x: number; y: number }
export type LetterSpot = { letter: string; x: number; y: number }

/** A to Z, in order, along a short walk. The whole path covers the village. */
export const ALPHABET_CELLS: LetterSpot[] = [
  { letter: 'A', x: 18, y: 22 },
  { letter: 'B', x: 14, y: 20 },
  { letter: 'C', x: 10, y: 18 },
  { letter: 'D', x: 8, y: 14 },
  { letter: 'E', x: 12, y: 11 },
  { letter: 'F', x: 16, y: 9 },
  { letter: 'G', x: 20, y: 7 },
  { letter: 'H', x: 24, y: 9 },
  { letter: 'I', x: 28, y: 12 },
  { letter: 'J', x: 32, y: 15 },
  { letter: 'K', x: 29, y: 18 },
  { letter: 'L', x: 25, y: 21 },
  { letter: 'M', x: 21, y: 24 },
  { letter: 'N', x: 16, y: 23 },
  { letter: 'O', x: 12, y: 21 },
  { letter: 'P', x: 9, y: 17 },
  { letter: 'Q', x: 6, y: 13 },
  { letter: 'R', x: 9, y: 9 },
  { letter: 'S', x: 13, y: 7 },
  { letter: 'T', x: 17, y: 10 },
  { letter: 'U', x: 21, y: 13 },
  { letter: 'V', x: 24, y: 15 },
  { letter: 'W', x: 28, y: 19 },
  { letter: 'X', x: 32, y: 22 },
  { letter: 'Y', x: 27, y: 24 },
  { letter: 'Z', x: 22, y: 20 },
]

export type OverMap = {
  w: number
  h: number
  ground: number[] // Kenney Tiny Town tile index per cell
  solid: boolean[] // true = blocks walking
  trees: { x: number; y: number; kind: 'pine' | 'autumn' }[]
  bushes: { x: number; y: number }[]
  houses: House[]
  spots: Spot[]
  coins: Coin[]
  letters: LetterSpot[]
  spawn: { x: number; y: number }
  decor: { x: number; y: number; tile: number }[]
  water: { x: number; y: number }[]
  signs: { x: number; y: number }[]
}

/** A sign on the village path. It stays shut until level 1 is finished. */
export const VILLAGE_GATE = { x: 23, y: 14 }

/** Level 2 letters, spread around the grove. The round only asks for ten of them. */
export const GROVE_CELLS: LetterSpot[] = [
  { letter: 'A', x: 8, y: 8 },
  { letter: 'B', x: 12, y: 8 },
  { letter: 'C', x: 16, y: 8 },
  { letter: 'D', x: 20, y: 8 },
  { letter: 'E', x: 24, y: 8 },
  { letter: 'F', x: 28, y: 8 },
  { letter: 'G', x: 32, y: 8 },
  { letter: 'H', x: 32, y: 12 },
  { letter: 'I', x: 32, y: 16 },
  { letter: 'J', x: 32, y: 20 },
  { letter: 'K', x: 28, y: 20 },
  { letter: 'L', x: 24, y: 20 },
  { letter: 'M', x: 20, y: 20 },
  { letter: 'N', x: 16, y: 20 },
  { letter: 'O', x: 12, y: 20 },
  { letter: 'P', x: 8, y: 20 },
  { letter: 'Q', x: 8, y: 16 },
  { letter: 'R', x: 8, y: 12 },
  { letter: 'S', x: 14, y: 12 },
  { letter: 'T', x: 18, y: 14 },
  { letter: 'U', x: 22, y: 12 },
  { letter: 'V', x: 26, y: 14 },
  { letter: 'W', x: 14, y: 16 },
  { letter: 'X', x: 26, y: 16 },
  { letter: 'Y', x: 20, y: 16 },
  { letter: 'Z', x: 20, y: 11 },
]

export const HUNT_CELLS = [
  { x: 14, y: 21 },
  { x: 18, y: 19 },
  { x: 22, y: 22 },
]
export const HUNT_STAND = { x: 18.5, y: 23.2 }

function hash(x: number, y: number, salt = 0): number {
  let h = (x * 374761393 + y * 668265263 + salt * 2147483647) | 0
  h = (h ^ (h >>> 13)) * 1274126177
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

export function buildMap(): OverMap {
  const ground = new Array<number>(MAP_W * MAP_H).fill(0)
  const solid = new Array<boolean>(MAP_W * MAP_H).fill(false)
  const at = (x: number, y: number) => y * MAP_W + x
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H
  const trees: OverMap['trees'] = []
  const bushes: OverMap['bushes'] = []
  const decor: OverMap['decor'] = []
  const water: OverMap['water'] = []
  const signs: OverMap['signs'] = []

  // Grass with a little variety.
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const r = hash(x, y)
      ground[at(x, y)] = r < 0.1 ? 1 : 0
    }
  }

  const dirt = (x: number, y: number) => {
    if (!inside(x, y)) return
    const r = hash(x, y, 7)
    ground[at(x, y)] = r < 0.7 ? 39 : r < 0.85 ? 40 : r < 0.93 ? 41 : 42
  }
  const stone = (x: number, y: number) => {
    if (inside(x, y)) ground[at(x, y)] = 43
  }

  // Plaza in the middle, spine path from the south, branches to the three stops.
  for (let y = 11; y <= 13; y++) for (let x = 17; x <= 23; x++) stone(x, y)
  for (let y = 14; y <= 25; y++) {
    dirt(19, y)
    dirt(20, y)
  }
  for (let x = 8; x <= 17; x++) dirt(x, 12)
  for (let y = 9; y <= 12; y++) dirt(8, y)
  for (let x = 23; x <= 31; x++) dirt(x, 12)
  for (let y = 9; y <= 12; y++) dirt(31, y)
  for (let y = 5; y <= 10; y++) dirt(20, y)

  // Border bushes, two thick, with a few gaps of pines for variety.
  const blocked = (x: number, y: number) => {
    if (inside(x, y)) solid[at(x, y)] = true
  }
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      if (x < 2 || y < 2 || x >= MAP_W - 2 || y >= MAP_H - 2) {
        bushes.push({ x, y })
        blocked(x, y)
      }
    }
  }

  // Pines and autumn trees in clusters, never on paths.
  // Level 1 is the alphabet. The lesson and hunt doors stay out of this map.
  // Their scenes still exist in code for a later level.
  const spots: Spot[] = [{ id: 'reward', x: 20, y: 5, icon: 'Aa' }]
  const houses: House[] = [
    { x: 7, y: 6, roof: 'red', spot: null },
    { x: 30, y: 6, roof: 'blue', spot: null },
    { x: 3, y: 16, roof: 'blue', spot: null },
    { x: 34, y: 17, roof: 'red', spot: null },
  ]
  for (const h of houses) {
    for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) blocked(h.x + dx, h.y + dy)
  }

  const reserved = new Set<string>()
  const reserve = (x0: number, y0: number, x1: number, y1: number) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) reserved.add(`${x},${y}`)
  }
  reserve(17, 4, 23, 26) // spine and plaza and reward meadow approach
  reserve(6, 5, 33, 13) // houses and branch paths
  reserve(2, 15, 7, 21)
  reserve(33, 16, 38, 22)
  reserve(11, 17, 21, 23)
  reserve(3, 22, 7, 25)

  // Reward meadow: a fence ring with a target on a post, gate to the south.
  for (let x = 17; x <= 23; x++) {
    if (x !== 20) {
      blocked(x, 6)
      decor.push({ x, y: 6, tile: 81 })
    }
  }
  blocked(20, 3)
  decor.push({ x: 20, y: 3, tile: 95 })

  for (let y = 3; y < MAP_H - 3; y++) {
    for (let x = 3; x < MAP_W - 3; x++) {
      if (reserved.has(`${x},${y}`) || solid[at(x, y)]) continue
      const r = hash(x, y, 3)
      if (r < 0.07) {
        trees.push({ x, y, kind: hash(x, y, 4) < 0.4 ? 'autumn' : 'pine' })
        blocked(x, y)
      } else if (r < 0.09) {
        bushes.push({ x, y })
        blocked(x, y)
      } else if (r < 0.14) {
        decor.push({ x, y, tile: hash(x, y, 5) < 0.5 ? 2 : 29 })
      }
    }
  }

  // Sparks are gone. Level 1 is the alphabet, placed after the map is built.
  const coins: Coin[] = []

  // A small pond. Tiny Town has no water tiles, so these cells are painted in the renderer.
  for (let y = 23; y <= 25; y++) {
    for (let x = 4; x <= 6; x++) {
      water.push({ x, y })
      blocked(x, y)
    }
  }
  const clear = (x: number, y: number) => {
    solid[at(x, y)] = false
    for (let i = trees.length - 1; i >= 0; i--) if (trees[i].x === x && trees[i].y === y) trees.splice(i, 1)
    for (let i = bushes.length - 1; i >= 0; i--) if (bushes[i].x === x && bushes[i].y === y) bushes.splice(i, 1)
  }
  clear(12, 18)
  for (const cell of ALPHABET_CELLS) clear(cell.x, cell.y)
  for (const cell of HUNT_CELLS) {
    clear(cell.x, cell.y)
    clear(cell.x, cell.y + 1)
  }
  clear(18, 22)
  clear(18, 21)
  for (const [x, y] of [[15, 16], [25, 16], [22, 15]] as const) {
    if (solid[at(x, y)]) continue
    blocked(x, y)
    signs.push({ x, y })
  }

  return {
    w: MAP_W,
    h: MAP_H,
    ground,
    solid,
    trees,
    bushes,
    houses,
    spots,
    coins,
    letters: ALPHABET_CELLS.map((cell) => ({ ...cell })),
    spawn: { x: 20.5, y: 23 },
    decor,
    water,
    signs,
  }
}

/** A quieter grove. Same tile size, more water and autumn trees, one meadow. */
export function buildGrove(): OverMap {
  const ground = new Array<number>(MAP_W * MAP_H).fill(1)
  const solid = new Array<boolean>(MAP_W * MAP_H).fill(false)
  const at = (x: number, y: number) => y * MAP_W + x
  const trees: OverMap['trees'] = []
  const bushes: OverMap['bushes'] = []
  const decor: OverMap['decor'] = []
  const water: OverMap['water'] = []
  const signs: OverMap['signs'] = []
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      if (x < 2 || y < 2 || x >= MAP_W - 2 || y >= MAP_H - 2) {
        bushes.push({ x, y })
        solid[at(x, y)] = true
      }
    }
  }
  const path = (x: number, y: number) => {
    if (x < 2 || y < 2 || x >= MAP_W - 2 || y >= MAP_H - 2) return
    ground[at(x, y)] = 39
    solid[at(x, y)] = false
  }
  for (let x = 6; x <= 34; x++) {
    path(x, 8)
    path(x, 20)
  }
  for (let y = 8; y <= 22; y++) {
    path(8, y)
    path(32, y)
    path(20, y)
  }
  for (let x = 14; x <= 26; x++) path(x, 14)
  for (let y = 12; y <= 16; y++) {
    path(14, y)
    path(26, y)
  }
  for (let y = 10; y <= 12; y++) {
    for (let x = 10; x <= 13; x++) {
      water.push({ x, y })
      solid[at(x, y)] = true
      ground[at(x, y)] = 0
    }
  }
  for (let y = 3; y <= MAP_H - 4; y++) {
    for (let x = 3; x <= MAP_W - 4; x++) {
      const edge = x === 3 || y === 3 || x === MAP_W - 4 || y === MAP_H - 4
      if (edge && ground[at(x, y)] !== 39 && !solid[at(x, y)]) {
        decor.push({ x, y, tile: 81 })
        solid[at(x, y)] = true
        continue
      }
      if (y < 4 || y > 24 || solid[at(x, y)] || ground[at(x, y)] === 39) continue
      const r = hash(x, y, 11)
      if (r < 0.07) {
        trees.push({ x, y, kind: hash(x, y, 12) < 0.55 ? 'autumn' : 'pine' })
        solid[at(x, y)] = true
      } else if (r < 0.11) {
        decor.push({ x, y, tile: hash(x, y, 13) < 0.5 ? 2 : 29 })
      }
    }
  }
  for (let y = 15; y <= 17; y++) {
    for (let x = 15; x <= 18; x++) {
      if (ground[at(x, y)] === 39) continue
      water.push({ x, y })
      solid[at(x, y)] = true
    }
  }
  for (const cell of GROVE_CELLS) {
    solid[at(cell.x, cell.y)] = false
    ground[at(cell.x, cell.y)] = 39
    for (let i = trees.length - 1; i >= 0; i--) if (trees[i].x === cell.x && trees[i].y === cell.y) trees.splice(i, 1)
  }
  // Meadow clearing at the north of the center path.
  for (let y = 4; y <= 7; y++) for (let x = 18; x <= 22; x++) {
    solid[at(x, y)] = false
    ground[at(x, y)] = 43
    for (let i = trees.length - 1; i >= 0; i--) if (trees[i].x === x && trees[i].y === y) trees.splice(i, 1)
  }
  decor.push({ x: 20, y: 4, tile: 95 })
  signs.push({ x: 17, y: 6 })
  solid[at(17, 6)] = true
  for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) solid[at(4 + dx, 4 + dy)] = true

  return {
    w: MAP_W,
    h: MAP_H,
    ground,
    solid,
    trees,
    bushes,
    houses: [{ x: 4, y: 4, roof: 'blue', spot: null }],
    spots: [],
    coins: [],
    letters: GROVE_CELLS.map((cell) => ({ ...cell })),
    spawn: { x: 20.5, y: 22 },
    decor,
    water,
    signs,
  }
}

export function isSolidCell(map: OverMap, cx: number, cy: number): boolean {
  if (cx < 0 || cy < 0 || cx >= map.w || cy >= map.h) return true
  return map.solid[cy * map.w + cx]
}

export function spotDoorstepCenter(spot: Spot): { x: number; y: number } {
  return { x: spot.x + 0.5, y: spot.y + 0.5 }
}
