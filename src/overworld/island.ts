import type { House, LetterSpot, OverMap, PathEdge, PathNode, Pond, Prop, Road } from './map.ts'
import { insidePond, roadLine } from './map.ts'

/**
 * One island. Level 1 is the beach. Level 2 is the jungle side of the same
 * kind of island. Paths are a graph: edges meet only at nodes, and a bridge
 * is an edge that crosses water.
 */

const W = 56
const H = 28

type Mode = 'beach' | 'jungle'

const BEACH_NODES: PathNode[] = [
  { id: 'beach', x: 21.6, y: 22.0 },
  { id: 'j1', x: 20.0, y: 18.6 },
  { id: 'j2', x: 27.2, y: 14.0 },
  { id: 'light', x: 13.9, y: 9.3 },
  { id: 'tree', x: 32.4, y: 7.4 },
  { id: 'huts', x: 11.4, y: 13.6 },
  { id: 'dock', x: 6.2, y: 18.6 },
  { id: 'lagoonNear', x: 36.0, y: 13.0 },
  { id: 'lagoonFar', x: 40.6, y: 17.6 },
  { id: 'east', x: 47.2, y: 18.4 },
]

const JUNGLE_NODES: PathNode[] = [
  { id: 'beach', x: 44.2, y: 21.0 },
  { id: 'j1', x: 40.0, y: 17.4 },
  { id: 'j2', x: 32.0, y: 13.2 },
  { id: 'light', x: 16.4, y: 9.2 },
  { id: 'tree', x: 24.6, y: 8.2 },
  { id: 'huts', x: 46.4, y: 14.6 },
  { id: 'dock', x: 51.6, y: 17.2 },
  { id: 'lagoonNear', x: 28.4, y: 16.6 },
  { id: 'lagoonFar', x: 20.6, y: 19.2 },
  { id: 'east', x: 14.2, y: 16.2 },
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
  { a: 'lagoonFar', b: 'east', bridge: false },
]

function nodesFor(mode: Mode): PathNode[] {
  return (mode === 'jungle' ? JUNGLE_NODES : BEACH_NODES).map((node) => ({ ...node }))
}

function nodeById(nodes: PathNode[], id: string): PathNode {
  const found = nodes.find((node) => node.id === id)
  if (!found) throw new Error(id)
  return found
}

export const ISLAND_CX = 28
export const ISLAND_CY = 13.9

function islandPoint(angle: number, salt: number): { x: number; y: number } {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const wobble = 0.93 + Math.sin(angle * 2 + salt) * 0.06 + Math.sin(angle * 5 + salt * 1.7) * 0.03
  const rx = 22.4 * wobble
  const ry = 11.05 * wobble
  return { x: ISLAND_CX + c * rx, y: ISLAND_CY + s * ry }
}

function islandOutline(salt: number): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = []
  let target = Math.atan2(2.5 - ISLAND_CY, 10.5 - ISLAND_CX)
  if (target < 0) target += Math.PI * 2
  for (let i = 0; i < 64; i++) {
    const angle = (i / 64) * Math.PI * 2
    const p = islandPoint(angle, salt)
    let d = Math.abs(angle - target)
    if (d > Math.PI) d = Math.PI * 2 - d
    if (d < 0.55) {
      const k = 1 - d / 0.55
      p.x += (10.5 - p.x) * k
      p.y += (1.5 - p.y) * k
    }
    let south = Math.atan2(23.6 - ISLAND_CY, 20.2 - ISLAND_CX)
    if (south < 0) south += Math.PI * 2
    let sd = Math.abs(angle - south)
    if (sd > Math.PI) sd = Math.PI * 2 - sd
    if (sd < 0.7) {
      const k = (1 - sd / 0.7) * 0.85
      p.x += (20.8 - p.x) * k
      p.y += (24.2 - p.y) * k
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
      ? { cx: 24.5, cy: 17.9, rx: 3.15, ry: 2.15, salt: 1.7 }
      : { cx: 38.3, cy: 15.3, rx: 2.15, ry: 1.9, salt: 0.8 }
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
      if (bridges.some((bridge) => distSeg(bridge.x1, bridge.y1, bridge.x2, bridge.y2, x + 0.5, y + 0.5) < 1)) continue
      if (letters.some((cell) => Math.hypot(cell.x + 0.5 - (x + 0.5), cell.y + 0.5 - (y + 0.5)) < 1.65)) continue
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
  const treeGoal = mode === 'jungle' ? 54 : 48
  for (let y = 3; y < H - 3 && trees.length < treeGoal; y++) {
    for (let x = 3; x < W - 3 && trees.length < treeGoal; x++) {
      if (solid[at(x, y)] || ground[at(x, y)] === 39) continue
      if (bridges.some((bridge) => distSeg(bridge.x1, bridge.y1, bridge.x2, bridge.y2, x + 0.5, y + 0.5) < 1)) continue
      if (!inPoly(island, x + 0.5, y + 0.5) || insidePond(lagoon, x + 0.5, y + 0.5)) continue
      if (letters.some((cell) => Math.hypot(cell.x + 0.5 - (x + 0.5), cell.y + 0.5 - (y + 0.5)) < 1.65)) continue
      if (x >= 18 && x <= 26 && y >= 17 && y <= 22) continue
      if (y <= 4 && x >= 8 && x <= 18) continue
      if (hash(x, y, 8) > 0.82) continue
      trees.push({ x, y, kind: hash(x, y, 3) < 0.5 ? 'palm' : 'leaf', scale: 0.8 + hash(x, y, 2) * 0.4 })
      solid[at(x, y)] = true
    }
  }

  const light = nodeById(nodes, 'light')
  const tree = nodeById(nodes, 'tree')
  const dock = nodeById(nodes, 'dock')
  const far = nodeById(nodes, 'lagoonFar')
  const clearSpot = (x: number, y: number) => {
    let px = x
    let py = y
    for (let n = 0; n < 8; n++) {
      const near = letters.find((cell) => Math.hypot(cell.x + 0.5 - px, cell.y + 0.5 - py) < 1.7)
      if (!near) break
      const ang = Math.atan2(py - (near.y + 0.5), px - (near.x + 0.5)) || n
      px += Math.cos(ang) * 0.6
      py += Math.sin(ang) * 0.6
    }
    return { x: px, y: py }
  }
  const hutNode = nodeById(nodes, 'huts')
  const gazebo = clearSpot(hutNode.x + 1.8, hutNode.y - 1.6)
  const props: Prop[] = [
    { ...clearSpot(light.x, light.y - 0.2), kind: 'lighthouse', scale: 1.15 },
    { ...clearSpot(tree.x, tree.y - 0.3), kind: 'treehouse', scale: 1.2 },
    { ...clearSpot(far.x + 0.2, far.y - 0.6), kind: 'falls', scale: 1.25 },
    { x: dock.x, y: dock.y, kind: 'dock', scale: 1.1 },
    { ...gazebo, kind: 'gazebo', scale: 0.95 },
    { x: dock.x - 1.4, y: dock.y - 1.6, kind: 'boat', scale: 1 },
    { x: dock.x - 1.1, y: dock.y + 1.3, kind: 'boat', scale: 0.9 },
    { x: dock.x + 1.6, y: dock.y + 0.2, kind: 'boat', scale: 0.85 },
    { x: 30.5, y: 22.4, kind: 'boat', scale: 1 },
  ]
  solid[at(Math.floor(light.x), Math.floor(light.y) - 1)] = true
  solid[at(Math.floor(tree.x), Math.floor(tree.y) - 1)] = true

  const bushes: OverMap['bushes'] = []
  for (let y = 3; y < H - 3 && bushes.length < 24; y++) {
    for (let x = 3; x < W - 3 && bushes.length < 24; x++) {
      if (solid[at(x, y)] || ground[at(x, y)] === 39) continue
      if (!inPoly(island, x + 0.5, y + 0.5) || insidePond(lagoon, x + 0.5, y + 0.5)) continue
      if (letters.some((cell) => Math.hypot(cell.x + 0.5 - (x + 0.5), cell.y + 0.5 - (y + 0.5)) < 1.65)) continue
      if (bridges.some((bridge) => distSeg(bridge.x1, bridge.y1, bridge.x2, bridge.y2, x + 0.5, y + 0.5) < 1)) continue
      if (hash(x, y, 11) > 0.16) continue
      bushes.push({ x, y })
      solid[at(x, y)] = true
    }
  }

  const decor: OverMap['decor'] = []
  const decorTiles = [2, 2, 29, 30, 31, 32, 33, 2]
  for (let i = 0; i < 48; i++) {
    const angle = hash(i, 3, salt) * Math.PI * 2
    const p = islandPoint(angle, salt)
    const shore = i % 3 !== 0
    const x = Math.round(p.x - Math.cos(angle) * (shore ? 0.35 : 1.5))
    const y = Math.round(p.y - Math.sin(angle) * (shore ? 0.2 : 1.35))
    if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) continue
    if (!shore && (solid[at(x, y)] || ground[at(x, y)] === 39)) continue
    if (letters.some((cell) => Math.hypot(cell.x - x, cell.y - y) < 1.65)) continue
    if (Math.hypot(x - tree.x, y - tree.y) < 2.4) continue
    decor.push({ x, y, tile: decorTiles[i % decorTiles.length] })
  }

  const spots = mode === 'beach' ? [{ id: 'reward' as const, x: 17, y: 16, icon: 'Aa' }] : []
  if (spots[0]) solid[at(spots[0].x, spots[0].y)] = false
  if (mode === 'beach') solid[at(15, 18)] = true
  repairLetters(letters, island, lagoon, solid)
  for (const cell of letters) {
    if (!inPoly(island, cell.x + 0.5, cell.y + 0.5) || insidePond(lagoon, cell.x + 0.5, cell.y + 0.5)) continue
    for (let i = trees.length - 1; i >= 0; i--) {
      if (Math.hypot(trees[i].x + 0.5 - (cell.x + 0.5), trees[i].y + 0.5 - (cell.y + 0.5)) < 1.65) trees.splice(i, 1)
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
    bushes,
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
  const open = (x: number, y: number, cell: LetterSpot) => {
    if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) return false
    if (used.has(`${x},${y}`)) return false
    if (solid[y * W + x]) return false
    if (!inPoly(island, x + 0.5, y + 0.5)) return false
    if (insidePond(lagoon, x + 0.5, y + 0.5)) return false
    for (const other of letters) {
      if (other === cell) continue
      if (Math.hypot(other.x - x, other.y - y) < 3.5) return false
    }
    const index = letters.indexOf(cell)
    const prev = letters[index - 1]
    const next = letters[index + 1]
    if (prev && Math.hypot(prev.x - x, prev.y - y) > 6.4) return false
    if (next && Math.hypot(next.x - x, next.y - y) > 6.4) return false
    return true
  }
  for (const cell of letters) {
    if (!open(cell.x, cell.y, cell)) {
      let moved = false
      for (let r = 1; r <= 6 && !moved; r++) {
        for (let dy = -r; dy <= r && !moved; dy++) {
          for (let dx = -r; dx <= r && !moved; dx++) {
            if (!open(cell.x + dx, cell.y + dy, cell)) continue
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
  [18, 22], [14, 18], [9, 15], [8, 9], [9, 4], [11, 7], [11, 12], [15, 8],
  [13, 4], [17, 4], [18, 10], [15, 13], [18, 18], [22, 22], [28, 23], [34, 23],
  [39, 22], [44, 20], [48, 16], [48, 12], [45, 9], [45, 14], [41, 18], [42, 12],
  [42, 7], [37, 5],
]

const JUNGLE_LETTERS: [number, number][] = [
  [27, 23], [21, 23], [16, 22], [11, 19], [7, 15], [7, 9], [10, 4], [11, 10],
  [11, 15], [14, 12], [13, 6], [17, 5], [16, 9], [16, 15], [19, 20], [20, 14],
  [20, 8], [22, 4], [28, 4], [34, 4], [39, 5], [44, 7], [48, 11], [47, 16],
  [44, 11], [43, 17],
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
