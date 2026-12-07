// Tile map for the overworld. Pure data and helpers: no DOM, so node --test can run it.
export const TILE = 16
export const MAP_W = 40
export const MAP_H = 28

export type SpotId = 'letters' | 'numbers' | 'reward' | 'hunt'
export type Spot = { id: SpotId; x: number; y: number; icon: string }
export type House = { x: number; y: number; roof: 'red' | 'blue'; spot: SpotId | null }
export type Coin = { x: number; y: number }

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
  spawn: { x: number; y: number }
  decor: { x: number; y: number; tile: number }[]
  water: { x: number; y: number }[]
  signs: { x: number; y: number }[]
}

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
  const spots: Spot[] = [
    { id: 'letters', x: 8, y: 9, icon: 'Aa' },
    { id: 'numbers', x: 31, y: 9, icon: '123' },
    { id: 'reward', x: 20, y: 5, icon: '★' },
    { id: 'hunt', x: 12, y: 18, icon: '♪' },
  ]
  const houses: House[] = [
    { x: 7, y: 6, roof: 'red', spot: 'letters' },
    { x: 30, y: 6, roof: 'blue', spot: 'numbers' },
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

  // Coins ("sparks") on open grass, not on solid cells and not on stops.
  const coins: Coin[] = []
  const want = [
    [14, 15], [26, 15], [12, 20], [28, 21], [16, 8], [24, 8], [10, 17], [31, 14],
    [20, 17], [14, 24], [26, 24], [20, 9],
  ]
  for (const [x, y] of want) if (!solid[at(x, y)]) coins.push({ x, y })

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
    spawn: { x: 20.5, y: 23 },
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
