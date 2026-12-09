import type { House, LetterSpot, OverMap, PathEdge, PathNode, Pond, Prop, Road } from './map.ts'
import { insidePond, roadLine } from './map.ts'

/**
 * One island. Level 1 is the beach. Level 2 is the jungle side of the same
 * kind of island. Paths are a graph: edges meet only at nodes, and a bridge
 * is an edge that crosses water.
 */

const W = 40
const H = 28

type Mode = 'beach' | 'jungle'

const NODES: PathNode[] = [
  { id: 'beach', x: 20, y: 21.2 },
  { id: 'j1', x: 17.6, y: 16.6 },
  { id: 'j2', x: 16.2, y: 11.6 },
  { id: 'j3', x: 14.6, y: 8.1 },
  { id: 'light', x: 12.1, y: 6.6 },
  { id: 'tree', x: 19.6, y: 6.3 },
  { id: 'huts', x: 12.4, y: 14.3 },
  { id: 'dock', x: 3.15, y: 14.5 },
  { id: 'lagoonNear', x: 23.0, y: 10.6 },
  { id: 'lagoonFar', x: 27.6, y: 7.5 },
]

const EDGES: PathEdge[] = [
  { a: 'beach', b: 'j1', bridge: false },
  { a: 'j1', b: 'j2', bridge: false },
  { a: 'j2', b: 'j3', bridge: false },
  { a: 'j3', b: 'light', bridge: false },
  { a: 'j3', b: 'tree', bridge: false },
  { a: 'j2', b: 'lagoonNear', bridge: false },
  { a: 'lagoonNear', b: 'lagoonFar', bridge: true },
  { a: 'j1', b: 'huts', bridge: false },
  { a: 'huts', b: 'dock', bridge: true },
]

function nodeById(id: string): PathNode {
  const found = NODES.find((node) => node.id === id)
  if (!found) throw new Error(id)
  return found
}

function islandPoint(angle: number, salt: number): { x: number; y: number } {
  const n = 3.4
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const wobble = 0.98 + Math.sin(angle * 3 + salt) * 0.035
  const rx = 16.5 * wobble
  const ry = 12.35 * wobble
  return {
    x: 20 + Math.sign(c || 1) * rx * Math.abs(c) ** (2 / n),
    y: 14 + Math.sign(s || 1) * ry * Math.abs(s) ** (2 / n),
  }
}

function islandOutline(salt: number): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = []
  for (let i = 0; i < 48; i++) pts.push(islandPoint((i / 48) * Math.PI * 2, salt))
  return pts
}

function inPoly(poly: { x: number; y: number }[], x: number, y: number): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const yi = poly[i].y
    const yj = poly[j].y
    if ((yi > y) === (yj > y)) continue
    const xi = poly[i].x
    const xj = poly[j].x
    if (x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

function distSeg(ax: number, ay: number, bx: number, by: number, x: number, y: number): number {
  const dx = bx - ax
  const dy = by - ay
  const l2 = dx * dx + dy * dy || 1
  let t = ((x - ax) * dx + (y - ay) * dy) / l2
  if (t < 0) t = 0
  else if (t > 1) t = 1
  return Math.hypot(x - (ax + dx * t), y - (ay + dy * t))
}

function hash(x: number, y: number, salt = 0): number {
  let h = (x * 374761393 + y * 668265263 + salt * 2147483647) | 0
  h = (h ^ (h >>> 13)) * 1274126177
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

export function buildIsland(mode: Mode): OverMap {
  const salt = mode === 'jungle' ? 2.2 : 0.4
  const island = islandOutline(salt)
  const lagoon: Pond = { cx: 25.2, cy: 9.15, rx: 2.35, ry: 1.55, salt: mode === 'jungle' ? 1.8 : 0.9 }
  const graph = {
    nodes: NODES.map((node) => ({ ...node })),
    edges: EDGES.map((edge) => ({ ...edge })),
  }
  const roads: Road[] = graph.edges.map((edge, index) => {
    const a = nodeById(edge.a)
    const b = nodeById(edge.b)
    return {
      points: [
        { x: a.x, y: a.y },
        { x: b.x, y: b.y },
      ],
      half: 0.46,
      kind: 'path',
      salt: 1.1 + index * 0.37,
      bridge: edge.bridge,
    }
  })
  const bridges = graph.edges
    .filter((edge) => edge.bridge)
    .map((edge) => {
      const a = nodeById(edge.a)
      const b = nodeById(edge.b)
      return { x1: a.x, y1: a.y, x2: b.x, y2: b.y, half: 0.46 }
    })

  const ground = new Array<number>(W * H).fill(0)
  const solid = new Array<boolean>(W * H).fill(false)
  const fluid = new Array<boolean>(W * H).fill(false)
  const water: { x: number; y: number }[] = []
  const at = (x: number, y: number) => y * W + x

  const onBridgeCell = (x: number, y: number) => {
    const cx = x + 0.5
    const cy = y + 0.5
    return bridges.some((bridge) => distSeg(bridge.x1, bridge.y1, bridge.x2, bridge.y2, cx, cy) <= 0.42)
  }
  const onPath = (x: number, y: number) => {
    const cx = x + 0.5
    const cy = y + 0.5
    return roads.some((road) => {
      const line = roadLine(road)
      let best = Infinity
      for (let i = 0; i < line.length - 1; i++) {
        const d = distSeg(line[i].x, line[i].y, line[i + 1].x, line[i + 1].y, cx, cy)
        if (d < best) best = d
      }
      return best <= road.half
    })
  }

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const cx = x + 0.5
      const cy = y + 0.5
      const land = inPoly(island, cx, cy)
      const pond = insidePond(lagoon, cx, cy)
      const bridge = onBridgeCell(x, y)
      if ((!land || pond) && !bridge) {
        solid[at(x, y)] = true
        fluid[at(x, y)] = true
        water.push({ x, y })
        ground[at(x, y)] = 0
      } else if (onPath(x, y)) {
        ground[at(x, y)] = 39
      } else if (land) {
        ground[at(x, y)] = hash(x, y, salt) < 0.12 ? 1 : 0
      }
    }
  }

  const letters = placeLetters(island, lagoon, mode)

  const houses: House[] = [
    { x: 10, y: 10, roof: 'red', spot: null },
    { x: 10, y: 16, roof: 'blue', spot: null },
  ]
  for (const house of houses) {
    for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) solid[at(house.x + dx, house.y + dy)] = true
  }

  const trees: OverMap['trees'] = []
  const reserved = new Set<string>([
    ...letters.map((cell) => `${cell.x},${cell.y}`),
    '17,16',
    '20,19',
    '20,20',
    '21,19',
    '21,20',
    '19,6',
    '21,7',
  ])
  const blockedLane = (x: number, y: number) => {
    const dx = x + 0.5 - lagoon.cx
    const dy = y + 0.5 - lagoon.cy
    for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const ox = Math.cos(angle)
      const oy = Math.sin(angle)
      const along = dx * ox + dy * oy
      const side = Math.abs(dx * oy - dy * ox)
      if (along > 0.4 && along < 3.2 && side < 0.85) return true
    }
    return false
  }
  for (let y = 2; y < H - 2; y++) {
    for (let x = 2; x < W - 2; x++) {
      if (solid[at(x, y)] || ground[at(x, y)] === 39 || reserved.has(`${x},${y}`)) continue
      if (blockedLane(x, y)) continue
      if (x >= 18 && x <= 26 && y >= 18 && y <= 22) continue
      const r = hash(x, y, mode === 'jungle' ? 9 : 4)
      const gate = mode === 'jungle' ? 0.1 : 0.14
      if (r > gate) continue
      if (y <= 4 && x >= 8 && x <= 18) continue
      const kind = r < gate * 0.45 ? 'palm' : 'leaf'
      trees.push({ x, y, kind, scale: 0.78 + hash(x, y, 6) * 0.55 })
      solid[at(x, y)] = true
    }
  }

  const props: Prop[] = [
    { x: 12.1, y: 6.2, kind: 'lighthouse', scale: 1 },
    { x: 19.6, y: 5.8, kind: 'treehouse', scale: 1 },
    { x: 27.6, y: 7.2, kind: 'falls', scale: 1 },
    { x: 3.15, y: 14.5, kind: 'dock', scale: 1 },
    { x: 13.2, y: 13.2, kind: 'gazebo', scale: 0.9 },
    { x: 4.2, y: 10.2, kind: 'boat', scale: 1 },
    { x: 3.6, y: 13.4, kind: 'boat', scale: 0.85 },
    { x: 4.6, y: 17.2, kind: 'boat', scale: 0.95 },
    { x: 33.4, y: 20.6, kind: 'boat', scale: 1 },
  ]
  solid[at(11, 5)] = true
  solid[at(12, 5)] = true
  solid[at(19, 5)] = true
  solid[at(20, 5)] = true

  const decor: OverMap['decor'] = []
  for (let i = 0; i < 18; i++) {
    const angle = hash(i, 3, salt) * Math.PI * 2
    const p = islandPoint(angle, salt)
    const x = Math.round(p.x - Math.cos(angle) * 1.3)
    const y = Math.round(p.y - Math.sin(angle) * 1.1)
    if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) continue
    if (solid[at(x, y)] || reserved.has(`${x},${y}`)) continue
    decor.push({ x, y, tile: i % 4 === 0 ? 29 : 2 })
  }

  const spots = mode === 'beach' ? [{ id: 'reward' as const, x: 21, y: 7, icon: 'Aa' }] : []
  if (spots[0]) solid[at(spots[0].x, spots[0].y)] = false
  if (mode === 'beach') solid[at(15, 18)] = true
  repairLetters(letters, island, lagoon, solid)
  for (const cell of letters) {
    if (cell.letter === 'A') {
      cell.x = 18
      cell.y = 22
    } else if (cell.x >= 19 && cell.x <= 23 && cell.y >= 16 && cell.y <= 19) {
      cell.x = 14
    }
  }
  for (const cell of letters) {
    if (!inPoly(island, cell.x + 0.5, cell.y + 0.5) || insidePond(lagoon, cell.x + 0.5, cell.y + 0.5)) continue
    for (let i = trees.length - 1; i >= 0; i--) {
      if (trees[i].x === cell.x && trees[i].y === cell.y) trees.splice(i, 1)
    }
    solid[at(cell.x, cell.y)] = false
    fluid[at(cell.x, cell.y)] = false
    for (let i = water.length - 1; i >= 0; i--) {
      if (water[i].x === cell.x && water[i].y === cell.y) water.splice(i, 1)
    }
  }
  const spawn = { x: 20.4, y: 18.4 }
  solid[at(Math.floor(spawn.x), Math.floor(spawn.y))] = false
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (x >= 2 && y >= 2 && x < W - 2 && y < H - 2) continue
      solid[at(x, y)] = true
      fluid[at(x, y)] = false
    }
  }
  for (let i = water.length - 1; i >= 0; i--) {
    const cell = water[i]
    if (!fluid[at(cell.x, cell.y)]) water.splice(i, 1)
  }

  return {
    w: W,
    h: H,
    ground,
    solid,
    trees,
    bushes: [],
    houses,
    spots,
    coins: [],
    letters,
    spawn,
    decor,
    water,
    signs: mode === 'beach' ? [{ x: 15, y: 18 }] : [{ x: 15, y: 18 }],
    roads,
    ponds: [lagoon],
    clearings: [],
    fluid,
    glints: foamGlints(island, lagoon),
    island,
    graph,
    bridges,
    props,
  }
}

function repairLetters(
  letters: LetterSpot[],
  island: { x: number; y: number }[],
  lagoon: Pond,
  solid: boolean[],
): void {
  const used = new Set<string>()
  const open = (x: number, y: number) => {
    if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) return false
    if (used.has(`${x},${y}`)) return false
    if (solid[y * W + x]) return false
    if (!inPoly(island, x + 0.5, y + 0.5)) return false
    if (insidePond(lagoon, x + 0.5, y + 0.5)) return false
    return true
  }
  for (const cell of letters) {
    if (!open(cell.x, cell.y)) {
      let moved = false
      for (let r = 1; r <= 5 && !moved; r++) {
        for (let dy = -r; dy <= r && !moved; dy++) {
          for (let dx = -r; dx <= r && !moved; dx++) {
            if (!open(cell.x + dx, cell.y + dy)) continue
            cell.x += dx
            cell.y += dy
            moved = true
          }
        }
      }
    }
    used.add(`${cell.x},${cell.y}`)
  }
}

function placeLetters(
  island: { x: number; y: number }[],
  lagoon: Pond,
  mode: Mode,
): LetterSpot[] {
  const theme = mode === 'jungle' ? 'shell' : 'coconut'
  const order = ['beach', 'j1', 'huts', 'dock', 'huts', 'j1', 'j2', 'lagoonNear', 'lagoonFar', 'j2', 'j3', 'light', 'j3', 'tree']
  const samples: { x: number; y: number }[] = []
  for (let i = 0; i < order.length - 1; i++) {
    const a = nodeById(order[i])
    const b = nodeById(order[i + 1])
    const steps = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.85))
    for (let s = 0; s < steps; s++) {
      const t = s / steps
      samples.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
    }
  }
  const picked: { x: number; y: number }[] = []
  const stride = samples.length / 26
  for (let i = 0; i < 26; i++) {
    const sample = samples[Math.min(samples.length - 1, Math.floor(i * stride))]
    let x = sample.x
    let y = sample.y
    if (i % 3 === 1) {
      const nx = -(samples[Math.min(samples.length - 1, Math.floor(i * stride) + 1)] ?? sample).y + y
      const ny = (samples[Math.min(samples.length - 1, Math.floor(i * stride) + 1)] ?? sample).x - x
      const len = Math.hypot(nx, ny) || 1
      x += (nx / len) * 0.7
      y += (ny / len) * 0.7
    }
    let cx = Math.max(2, Math.min(W - 3, Math.round(x)))
    let cy = Math.max(2, Math.min(H - 3, Math.round(y)))
    const house = (px: number, py: number) => (px >= 10 && px <= 12 && py >= 10 && py <= 12) || (px >= 10 && px <= 12 && py >= 16 && py <= 18)
    if (!inPoly(island, cx + 0.5, cy + 0.5) || insidePond(lagoon, cx + 0.5, cy + 0.5) || house(cx, cy)) {
      cx = Math.max(2, Math.min(W - 3, Math.round(sample.x)))
      cy = Math.max(2, Math.min(H - 3, Math.round(sample.y)))
    }
    picked.push({ x: cx, y: cy })
  }
  const used = new Set<string>(['15,18', '18,17', '21,7', '20,19', '20,20'])
  return picked.map((cell, index) => {
    let x = cell.x
    let y = cell.y
    while (used.has(`${x},${y}`)) x += 1
    used.add(`${x},${y}`)
    return { letter: String.fromCharCode(65 + index), x, y, theme }
  })
}

function foamGlints(island: { x: number; y: number }[], lagoon: Pond): { x: number; y: number; phase: number }[] {
  const glints: { x: number; y: number; phase: number }[] = []
  for (let i = 0; i < island.length; i += 4) {
    const p = island[i]
    const n = island[(i + 1) % island.length]
    glints.push({ x: (p.x + n.x) / 2, y: (p.y + n.y) / 2, phase: i * 0.4 })
  }
  for (let i = 0; i < 4; i++) {
    const angle = lagoon.salt + i * 1.4
    glints.push({
      x: lagoon.cx + Math.cos(angle) * lagoon.rx * 0.4,
      y: lagoon.cy + Math.sin(angle) * lagoon.ry * 0.35,
      phase: i * 1.2,
    })
  }
  return glints
}
