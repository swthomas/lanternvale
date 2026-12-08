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

/** A curving road. `half` is the walkable half-width in tiles. */
export type Road = {
  points: { x: number; y: number }[]
  half: number
  kind: 'path' | 'stone'
  salt: number
}

/** A rounded pond or stone clearing. The shore wobbles with `salt`. */
export type Pond = { cx: number; cy: number; rx: number; ry: number; salt: number }

export type OverMap = {
  w: number
  h: number
  ground: number[] // Kenney Tiny Town tile index per cell
  solid: boolean[] // true = blocks walking
  trees: { x: number; y: number; kind: 'pine' | 'autumn'; scale: number }[]
  bushes: { x: number; y: number }[]
  houses: House[]
  spots: Spot[]
  coins: Coin[]
  letters: LetterSpot[]
  spawn: { x: number; y: number }
  decor: { x: number; y: number; tile: number }[]
  water: { x: number; y: number }[]
  signs: { x: number; y: number }[]
  roads: Road[]
  ponds: Pond[]
  clearings: Pond[]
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

export function hash(x: number, y: number, salt = 0): number {
  let h = (x * 374761393 + y * 668265263 + salt * 2147483647) | 0
  h = (h ^ (h >>> 13)) * 1274126177
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** How far the shore sits from the pond centre, at this angle. 1 is the base ellipse. */
export function shoreScale(pond: Pond, angle: number): number {
  return 0.86 + Math.sin(angle * 3 + pond.salt) * 0.14 + Math.sin(angle * 5.2 + pond.salt * 1.3) * 0.07
}

/** True when a world point lies inside the wobbly shore. */
export function insidePond(pond: Pond, x: number, y: number): boolean {
  const dx = (x - pond.cx) / Math.max(0.2, pond.rx)
  const dy = (y - pond.cy) / Math.max(0.2, pond.ry)
  const dist = Math.hypot(dx, dy)
  if (dist > 1.25) return false
  return dist <= shoreScale(pond, Math.atan2(dy, dx))
}

/** Smooth centre line of a road, nudged sideways so the edges wander. */
export function roadLine(road: Road, step = 0.35): { x: number; y: number }[] {
  const pts = road.points
  if (pts.length === 0) return []
  const dense: { x: number; y: number }[] = []
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]
    const b = pts[i + 1]
    const dist = Math.hypot(b.x - a.x, b.y - a.y)
    const n = Math.max(1, Math.ceil(dist / step))
    for (let s = 0; s < n; s++) {
      const t = s / n
      dense.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
    }
  }
  const last = pts[pts.length - 1]
  dense.push({ x: last.x, y: last.y })
  return dense.map((p, i) => {
    const prev = dense[Math.max(0, i - 1)]
    const next = dense[Math.min(dense.length - 1, i + 1)]
    const tx = next.x - prev.x
    const ty = next.y - prev.y
    const len = Math.hypot(tx, ty) || 1
    const nx = -ty / len
    const ny = tx / len
    const wob = Math.sin(i * 0.85 + road.salt) * 0.28 + Math.sin(i * 0.31 + road.salt * 2.1) * 0.12
    const edge = Math.min(1, Math.min(i, dense.length - 1 - i) / 2.5)
    return { x: p.x + nx * wob * edge, y: p.y + ny * wob * edge }
  })
}

function nearestOnLine(line: { x: number; y: number }[], x: number, y: number): number {
  let best = Infinity
  if (line.length === 1) return Math.hypot(x - line[0].x, y - line[0].y)
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i]
    const b = line[i + 1]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const l2 = dx * dx + dy * dy || 1
    let t = ((x - a.x) * dx + (y - a.y) * dy) / l2
    if (t < 0) t = 0
    else if (t > 1) t = 1
    const px = a.x + dx * t
    const py = a.y + dy * t
    const d = (x - px) * (x - px) + (y - py) * (y - py)
    if (d < best) best = d
  }
  return Math.sqrt(best)
}

function markRoads(roads: Road[], ground: number[]): void {
  const lines = roads.map((road) => ({ road, line: roadLine(road) }))
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const cx = x + 0.5
      const cy = y + 0.5
      for (const { road, line } of lines) {
        if (nearestOnLine(line, cx, cy) > road.half) continue
        ground[y * MAP_W + x] = road.kind === 'stone' ? 43 : 39
        break
      }
    }
  }
}

function shoreLife(ponds: Pond[], decor: OverMap['decor'], solid: boolean[], ground: number[], skip: Set<string>): void {
  for (const pond of ponds) {
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2 + pond.salt
      const scale = shoreScale(pond, angle) * 1.16
      const x = Math.floor(pond.cx + Math.cos(angle) * pond.rx * scale)
      const y = Math.floor(pond.cy + Math.sin(angle) * pond.ry * scale)
      if (x < 2 || y < 2 || x >= MAP_W - 2 || y >= MAP_H - 2) continue
      if (skip.has(`${x},${y}`) || solid[y * MAP_W + x]) continue
      if (ground[y * MAP_W + x] === 39) continue
      decor.push({ x, y, tile: i % 3 === 0 ? 29 : 96 })
    }
  }
}

function markBlob(pond: Pond, ground: number[], solid: boolean[] | null, water: { x: number; y: number }[] | null, tile: number, block: boolean, skip: Set<string>): void {
  const x0 = Math.max(0, Math.floor(pond.cx - pond.rx * 1.35))
  const x1 = Math.min(MAP_W - 1, Math.ceil(pond.cx + pond.rx * 1.35))
  const y0 = Math.max(0, Math.floor(pond.cy - pond.ry * 1.35))
  const y1 = Math.min(MAP_H - 1, Math.ceil(pond.cy + pond.ry * 1.35))
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (skip.has(`${x},${y}`)) continue
      if (solid && solid[y * MAP_W + x] && block) continue
      if (!insidePond(pond, x + 0.5, y + 0.5)) continue
      ground[y * MAP_W + x] = tile
      if (block && solid) solid[y * MAP_W + x] = true
      if (water) water.push({ x, y })
    }
  }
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

  const roads: Road[] = [
    {
      kind: 'path',
      half: 1.05,
      salt: 1.2,
      points: [
        { x: 20.2, y: 26.2 },
        { x: 18.6, y: 22.2 },
        { x: 21.4, y: 18.2 },
        { x: 19.1, y: 14.8 },
        { x: 21.1, y: 12.2 },
        { x: 19.3, y: 8.3 },
        { x: 20.5, y: 5.2 },
      ],
    },
    {
      kind: 'path',
      half: 0.92,
      salt: 2.4,
      points: [
        { x: 20.4, y: 12.3 },
        { x: 16.0, y: 11.5 },
        { x: 12.2, y: 12.8 },
        { x: 8.5, y: 11.1 },
        { x: 8.3, y: 8.6 },
      ],
    },
    {
      kind: 'path',
      half: 0.92,
      salt: 3.3,
      points: [
        { x: 20.6, y: 12.5 },
        { x: 24.6, y: 13.2 },
        { x: 28.2, y: 11.6 },
        { x: 31.3, y: 12.7 },
        { x: 30.7, y: 9.3 },
      ],
    },
  ]
  const clearings: Pond[] = [
    { cx: 20.2, cy: 12.4, rx: 3.35, ry: 1.8, salt: 0.6 },
    { cx: 20.1, cy: 5.3, rx: 1.7, ry: 1.2, salt: 1.5 },
  ]
  const ponds: Pond[] = [{ cx: 5.8, cy: 24.05, rx: 2.25, ry: 1.5, salt: 0.85 }]
  const keepOpen = new Set<string>([...ALPHABET_CELLS.map((cell) => `${cell.x},${cell.y}`), `${VILLAGE_GATE.x},${VILLAGE_GATE.y}`])
  markRoads(roads, ground)
  for (const clearing of clearings) markBlob(clearing, ground, null, null, 43, false, keepOpen)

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

  for (const pond of ponds) markBlob(pond, ground, solid, water, 0, true, keepOpen)
  shoreLife(ponds, decor, solid, ground, keepOpen)

  for (let y = 3; y < MAP_H - 3; y++) {
    for (let x = 3; x < MAP_W - 3; x++) {
      if (reserved.has(`${x},${y}`) || solid[at(x, y)]) continue
      const gnd = ground[at(x, y)]
      if (gnd === 39 || gnd === 43) continue
      const r = hash(x, y, 3)
      if (r < 0.055) {
        trees.push({ x, y, kind: hash(x, y, 4) < 0.4 ? 'autumn' : 'pine', scale: 0.76 + hash(x, y, 9) * 0.62 })
        blocked(x, y)
      } else if (r < 0.078) {
        bushes.push({ x, y })
        blocked(x, y)
      } else if (r < 0.12) {
        decor.push({ x, y, tile: 2 })
      } else if (r < 0.15) {
        decor.push({ x, y, tile: 29 })
      } else if (r < 0.17) {
        bushes.push({ x, y })
      }
    }
  }

  // Sparks are gone. Level 1 is the alphabet, placed after the map is built.
  const coins: Coin[] = []

  const clear = (x: number, y: number) => {
    if (!inside(x, y)) return
    solid[at(x, y)] = false
    for (let i = trees.length - 1; i >= 0; i--) if (trees[i].x === x && trees[i].y === y) trees.splice(i, 1)
    for (let i = bushes.length - 1; i >= 0; i--) if (bushes[i].x === x && bushes[i].y === y) bushes.splice(i, 1)
    for (let i = water.length - 1; i >= 0; i--) if (water[i].x === x && water[i].y === y) water.splice(i, 1)
  }
  clear(12, 18)
  clear(VILLAGE_GATE.x, VILLAGE_GATE.y)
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
  for (const [x, y, tile] of [
    [16, 21, 2],
    [13, 16, 2],
    [27, 14, 2],
    [18, 17, 2],
    [11, 15, 29],
    [24, 18, 29],
    [15, 19, 2],
  ] as const) {
    if (!inside(x, y) || solid[at(x, y)] || keepOpen.has(`${x},${y}`)) continue
    if (ground[at(x, y)] === 39 || ground[at(x, y)] === 43) continue
    decor.push({ x, y, tile })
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
    roads,
    ponds,
    clearings,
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
  const roads: Road[] = [
    { kind: 'path', half: 0.9, salt: 1.1, points: [{ x: 8.2, y: 8.5 }, { x: 16, y: 7.4 }, { x: 24, y: 8.6 }, { x: 31.6, y: 8.1 }] },
    { kind: 'path', half: 0.9, salt: 1.7, points: [{ x: 31.7, y: 8.2 }, { x: 32.7, y: 14.2 }, { x: 31.4, y: 20.3 }] },
    { kind: 'path', half: 0.9, salt: 2.2, points: [{ x: 31.5, y: 20.4 }, { x: 22, y: 21.2 }, { x: 14, y: 20.1 }, { x: 8.2, y: 20.5 }] },
    { kind: 'path', half: 0.9, salt: 2.8, points: [{ x: 8.2, y: 20.3 }, { x: 7.3, y: 14 }, { x: 8.4, y: 8.5 }] },
    { kind: 'path', half: 0.84, salt: 3.4, points: [{ x: 20.2, y: 8.1 }, { x: 19.4, y: 13.5 }, { x: 20.7, y: 18.2 }, { x: 20.1, y: 23.3 }] },
    { kind: 'path', half: 0.8, salt: 4.1, points: [{ x: 14.1, y: 14.4 }, { x: 20, y: 13.4 }, { x: 26.3, y: 14.7 }] },
    { kind: 'path', half: 0.72, salt: 4.6, points: [{ x: 14.2, y: 12 }, { x: 14.6, y: 14.2 }, { x: 13.6, y: 16.5 }] },
    { kind: 'path', half: 0.72, salt: 5.1, points: [{ x: 26.2, y: 12.1 }, { x: 25.5, y: 14.3 }, { x: 26.5, y: 16.4 }] },
  ]
  const clearings: Pond[] = [{ cx: 20, cy: 5.7, rx: 2.3, ry: 1.4, salt: 0.7 }]
  const ponds: Pond[] = [
    { cx: 11.4, cy: 11.15, rx: 2.05, ry: 1.38, salt: 1.15 },
    { cx: 16.35, cy: 16.55, rx: 1.85, ry: 1.28, salt: 2.25 },
  ]
  const keepOpen = new Set<string>(GROVE_CELLS.map((cell) => `${cell.x},${cell.y}`))
  markRoads(roads, ground)
  for (const clearing of clearings) markBlob(clearing, ground, null, null, 43, false, keepOpen)
  for (const pond of ponds) markBlob(pond, ground, solid, water, 0, true, keepOpen)
  shoreLife(ponds, decor, solid, ground, keepOpen)
  for (let y = 3; y <= MAP_H - 4; y++) {
    for (let x = 3; x <= MAP_W - 4; x++) {
      const edge = x === 3 || y === 3 || x === MAP_W - 4 || y === MAP_H - 4
      if (edge && ground[at(x, y)] !== 39 && !solid[at(x, y)]) {
        decor.push({ x, y, tile: 81 })
        solid[at(x, y)] = true
        continue
      }
      if (y < 4 || y > 24 || solid[at(x, y)] || ground[at(x, y)] === 39 || ground[at(x, y)] === 43) continue
      const r = hash(x, y, 11)
      if (r < 0.06) {
        trees.push({ x, y, kind: hash(x, y, 12) < 0.55 ? 'autumn' : 'pine', scale: 0.74 + hash(x, y, 14) * 0.68 })
        solid[at(x, y)] = true
      } else if (r < 0.1) {
        decor.push({ x, y, tile: 2 })
      } else if (r < 0.13) {
        decor.push({ x, y, tile: 29 })
      } else if (r < 0.15) {
        bushes.push({ x, y })
      }
    }
  }
  for (const cell of GROVE_CELLS) {
    solid[at(cell.x, cell.y)] = false
    ground[at(cell.x, cell.y)] = 39
    for (let i = trees.length - 1; i >= 0; i--) if (trees[i].x === cell.x && trees[i].y === cell.y) trees.splice(i, 1)
    for (let i = water.length - 1; i >= 0; i--) if (water[i].x === cell.x && water[i].y === cell.y) water.splice(i, 1)
  }
  for (let y = 4; y <= 7; y++) {
    for (let x = 17; x <= 23; x++) {
      if (!insidePond(clearings[0], x + 0.5, y + 0.5) && !(x >= 18 && x <= 22 && y >= 4 && y <= 7)) continue
      solid[at(x, y)] = false
      if (ground[at(x, y)] !== 39) ground[at(x, y)] = 43
      for (let i = trees.length - 1; i >= 0; i--) if (trees[i].x === x && trees[i].y === y) trees.splice(i, 1)
    }
  }
  decor.push({ x: 20, y: 4, tile: 95 })
  signs.push({ x: 17, y: 6 })
  solid[at(17, 6)] = true
  for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) solid[at(4 + dx, 4 + dy)] = true
  for (const [x, y, tile] of [
    [22, 18, 2],
    [18, 10, 2],
    [27, 13, 2],
    [15, 18, 29],
    [23, 10, 29],
    [12, 15, 2],
  ] as const) {
    if (solid[at(x, y)] || keepOpen.has(`${x},${y}`)) continue
    if (ground[at(x, y)] === 39 || ground[at(x, y)] === 43) continue
    decor.push({ x, y, tile })
  }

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
    roads,
    ponds,
    clearings,
  }
}

export function isSolidCell(map: OverMap, cx: number, cy: number): boolean {
  if (cx < 0 || cy < 0 || cx >= map.w || cy >= map.h) return true
  return map.solid[cy * map.w + cx]
}

export function spotDoorstepCenter(spot: Spot): { x: number; y: number } {
  return { x: spot.x + 0.5, y: spot.y + 0.5 }
}
