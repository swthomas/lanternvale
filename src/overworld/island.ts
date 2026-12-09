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

const BEACH_NODES: PathNode[] = [
  { id: 'beach', x: 20.2, y: 23.8 },
  { id: 'j1', x: 18.5, y: 19.5 },
  { id: 'j2', x: 19.4, y: 15.6 },
  { id: 'light', x: 15.4, y: 13.1 },
  { id: 'tree', x: 23.2, y: 13.2 },
  { id: 'huts', x: 17.2, y: 17.8 },
  { id: 'dock', x: 10.4, y: 18.2 },
  { id: 'lagoonNear', x: 21.4, y: 16.5 },
  { id: 'lagoonFar', x: 26.2, y: 14.2 },
]

const JUNGLE_NODES: PathNode[] = [
  { id: 'beach', x: 22.4, y: 23.2 },
  { id: 'j1', x: 19.2, y: 20.4 },
  { id: 'j2', x: 16.4, y: 16.8 },
  { id: 'light', x: 23.6, y: 14.2 },
  { id: 'tree', x: 14.8, y: 14.4 },
  { id: 'huts', x: 17.0, y: 21.8 },
  { id: 'dock', x: 12.2, y: 25.2 },
  { id: 'lagoonNear', x: 20.2, y: 18.6 },
  { id: 'lagoonFar', x: 25.6, y: 14.6 },
]

const EDGES: PathEdge[] = [
  { a: 'beach', b: 'j1', bridge: false },
  { a: 'j1', b: 'j2', bridge: false },
  { a: 'j2', b: 'light', bridge: false },
  { a: 'j2', b: 'tree', bridge: false },
  { a: 'j1', b: 'huts', bridge: false },
  { a: 'huts', b: 'dock', bridge: true },
  { a: 'j2', b: 'lagoonNear', bridge: false },
  { a: 'lagoonNear', b: 'lagoonFar', bridge: true },
]

function nodesFor(mode: Mode): PathNode[] {
  return (mode === 'jungle' ? JUNGLE_NODES : BEACH_NODES).map((node) => ({ ...node }))
}

function nodeById(nodes: PathNode[], id: string): PathNode {
  const found = nodes.find((node) => node.id === id)
  if (!found) throw new Error(id)
  return found
}

function islandPoint(angle: number, salt: number): { x: number; y: number } {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const wobble = 0.86 + Math.sin(angle * 2 + salt) * 0.1 + Math.sin(angle * 5 + salt * 1.7) * 0.05
  const rx = 11.2 * wobble
  const ry = 10.2 * wobble
  return { x: 20 + c * rx, y: 16.6 + s * ry }
}

function islandOutline(salt: number): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = []
  const target = Math.atan2(2.5 - 16.6, 10.5 - 20)
  for (let i = 0; i < 64; i++) {
    const angle = (i / 64) * Math.PI * 2
    const p = islandPoint(angle, salt)
    let d = Math.abs(angle - target)
    if (d > Math.PI) d = Math.PI * 2 - d
    if (d < 0.75) {
      const k = 1 - d / 0.75
      p.x += (10.5 - p.x) * k
      p.y += (1.5 - p.y) * k
    }
    pts.push(p)
  }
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

function bend(a: PathNode, b: PathNode, salt: number, amount: number): { x: number; y: number }[] {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy) || 1
  const nx = -dy / len
  const ny = dx / len
      const bow = Math.min(0.38, len * 0.16) * (salt % 2 === 0 ? 1 : -1) * (amount > 0.3 ? 1 : 0.45)
  return [
    { x: a.x, y: a.y },
    { x: a.x + dx * 0.34 + nx * bow, y: a.y + dy * 0.34 + ny * bow },
    { x: a.x + dx * 0.67 - nx * bow * 0.65, y: a.y + dy * 0.67 - ny * bow * 0.65 },
    { x: b.x, y: b.y },
  ]
}

export function buildIsland(mode: Mode): OverMap {
  const salt = mode === 'jungle' ? 2.4 : 0.6
  const island = islandOutline(salt)
  const nodes = nodesFor(mode)
  const lagoon: Pond =
    mode === 'jungle'
      ? { cx: 23.0, cy: 16.6, rx: 2.45, ry: 1.65, salt: 1.7 }
      : { cx: 23.7, cy: 15.5, rx: 2.25, ry: 1.5, salt: 0.8 }
  const graph = { nodes, edges: EDGES.map((edge) => ({ ...edge })) }
  const roads: Road[] = graph.edges.map((edge, index) => {
    const a = nodeById(nodes, edge.a)
    const b = nodeById(nodes, edge.b)
    return {
      points: bend(a, b, index + 1, edge.bridge ? 0.18 : 0.55),
      half: 0.5,
      kind: 'path',
      salt: 0.4 + index * 0.17,
      bridge: edge.bridge,
    }
  })
  const bridges = graph.edges
    .filter((edge) => edge.bridge)
    .map((edge) => {
      const a = nodeById(nodes, edge.a)
      const b = nodeById(nodes, edge.b)
      return { x1: a.x, y1: a.y, x2: b.x, y2: b.y, half: 0.5 }
    })

  const ground = new Array<number>(W * H).fill(0)
  const solid = new Array<boolean>(W * H).fill(false)
  const fluid = new Array<boolean>(W * H).fill(false)
  const water: { x: number; y: number }[] = []
  const at = (x: number, y: number) => y * W + x

  const onBridgeCell = (x: number, y: number) => {
    const cx = x + 0.5
    const cy = y + 0.5
    return bridges.some((bridge) => distSeg(bridge.x1, bridge.y1, bridge.x2, bridge.y2, cx, cy) <= 0.62)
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
      const land = inPoly(island, cx, cy) || (cy >= 2 && Math.hypot(cx - 10.5, cy - 3.1) < 1.8)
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

  const letters = placeLetters(mode)

  const houses: House[] =
    mode === 'jungle'
      ? [
          { x: 15, y: 18, roof: 'red', spot: null },
          { x: 24, y: 18, roof: 'blue', spot: null },
        ]
      : [
          { x: 13, y: 14, roof: 'red', spot: null },
          { x: 12, y: 19, roof: 'blue', spot: null },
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
    '22,13',
    '20,18',
    '21,18',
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
      if (letters.some((cell) => Math.hypot(cell.x + 0.5 - (x + 0.5), cell.y + 0.5 - (y + 0.5)) < 1.5)) continue
      if (blockedLane(x, y)) continue
      if (x >= 18 && x <= 26 && y >= 18 && y <= 22) continue
      const r = hash(x, y, mode === 'jungle' ? 9 : 4)
      const gate = mode === 'jungle' ? 0.18 : 0.14
      if (r > gate) continue
      if (y <= 4 && x >= 8 && x <= 18) continue
      const kind = r < gate * 0.45 ? 'palm' : 'leaf'
      trees.push({ x, y, kind, scale: 0.78 + hash(x, y, 6) * 0.55 })
      solid[at(x, y)] = true
    }
  }
  const treeGoal = mode === 'jungle' ? 32 : 28
  for (let y = 3; y < H - 3 && trees.length < treeGoal; y++) {
    for (let x = 3; x < W - 3 && trees.length < treeGoal; x++) {
      if (solid[at(x, y)] || ground[at(x, y)] === 39) continue
      if (!inPoly(island, x + 0.5, y + 0.5) || insidePond(lagoon, x + 0.5, y + 0.5)) continue
      if (letters.some((cell) => Math.hypot(cell.x + 0.5 - (x + 0.5), cell.y + 0.5 - (y + 0.5)) < 1.5)) continue
      if (x >= 18 && x <= 26 && y >= 17 && y <= 22) continue
      if (y <= 4 && x >= 8 && x <= 18) continue
      if (hash(x, y, 8) > 0.55) continue
      trees.push({ x, y, kind: hash(x, y, 3) < 0.5 ? 'palm' : 'leaf', scale: 0.8 + hash(x, y, 2) * 0.4 })
      solid[at(x, y)] = true
    }
  }

  const light = nodeById(nodes, 'light')
  const tree = nodeById(nodes, 'tree')
  const dock = nodeById(nodes, 'dock')
  const far = nodeById(nodes, 'lagoonFar')
  const props: Prop[] = [
    { x: light.x, y: light.y - 0.2, kind: 'lighthouse', scale: 1.15 },
    { x: tree.x, y: tree.y - 0.3, kind: 'treehouse', scale: 1.2 },
    { x: far.x + 0.2, y: far.y - 0.6, kind: 'falls', scale: 1.25 },
    { x: dock.x, y: dock.y, kind: 'dock', scale: 1.1 },
    { x: nodeById(nodes, 'huts').x + 0.4, y: nodeById(nodes, 'huts').y - 1.1, kind: 'gazebo', scale: 0.95 },
    { x: dock.x - 1.4, y: dock.y - 1.6, kind: 'boat', scale: 1 },
    { x: dock.x - 1.1, y: dock.y + 1.3, kind: 'boat', scale: 0.9 },
    { x: dock.x + 1.6, y: dock.y + 0.2, kind: 'boat', scale: 0.85 },
    { x: 30.5, y: 22.4, kind: 'boat', scale: 1 },
  ]
  solid[at(Math.floor(light.x), Math.floor(light.y) - 1)] = true
  solid[at(Math.floor(tree.x), Math.floor(tree.y) - 1)] = true

  const decor: OverMap['decor'] = []
  for (let i = 0; i < 18; i++) {
    const angle = hash(i, 3, salt) * Math.PI * 2
    const p = islandPoint(angle, salt)
    const x = Math.round(p.x - Math.cos(angle) * 1.3)
    const y = Math.round(p.y - Math.sin(angle) * 1.1)
    if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) continue
    if (solid[at(x, y)] || reserved.has(`${x},${y}`)) continue
    if (Math.hypot(x - tree.x, y - tree.y) < 2.4) continue
    decor.push({ x, y, tile: i % 4 === 0 ? 29 : 2 })
  }

  const spots = mode === 'beach' ? [{ id: 'reward' as const, x: 17, y: 16, icon: 'Aa' }] : []
  if (spots[0]) solid[at(spots[0].x, spots[0].y)] = false
  if (mode === 'beach') solid[at(15, 18)] = true
  repairLetters(letters, island, lagoon, solid)
  for (const cell of letters) {
    if (!inPoly(island, cell.x + 0.5, cell.y + 0.5) || insidePond(lagoon, cell.x + 0.5, cell.y + 0.5)) continue
    for (let i = trees.length - 1; i >= 0; i--) {
      if (Math.hypot(trees[i].x + 0.5 - (cell.x + 0.5), trees[i].y + 0.5 - (cell.y + 0.5)) < 1.5) trees.splice(i, 1)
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

const BEACH_LETTERS: [number, number][] = [
  [18, 22], [21, 21], [23, 19], [25, 17], [23, 17], [23, 13], [21, 14], [18, 13],
  [16, 14], [12, 16], [12, 18], [15, 22], [17, 20], [19, 20], [22, 23], [24, 22],
  [27, 19], [28, 17], [27, 14], [25, 13], [30, 16], [30, 18], [28, 21], [24, 24],
  [20, 24], [26, 22],
]

const JUNGLE_LETTERS: [number, number][] = [
  [22, 20], [20, 21], [18, 22], [16, 21], [14, 17], [17, 16], [19, 15], [21, 14],
  [19, 13], [24, 15], [25, 17], [25, 21], [23, 22], [20, 23], [18, 24], [15, 23],
  [13, 21], [12, 18], [13, 15], [15, 13], [17, 11], [21, 12], [24, 13], [27, 15],
  [28, 18], [27, 21],
]

function placeLetters(mode: Mode): LetterSpot[] {
  const theme = mode === 'jungle' ? 'shell' : 'coconut'
  const spots = mode === 'jungle' ? JUNGLE_LETTERS : BEACH_LETTERS
  return spots.map(([x, y], index) => ({ letter: String.fromCharCode(65 + index), x, y, theme }))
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
