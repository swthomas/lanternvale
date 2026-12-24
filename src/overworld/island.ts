import type { House, LetterSpot, OverMap, PathEdge, PathNode, Pond, Prop, Road } from './map.ts'
import { alignBridgeApproaches, channelOutline, fitPondReach, insidePond, roadLine } from './map.ts'
import { tHeadJoinX } from './timberPier.ts'
import { clearBuildingPads, padsForProps } from './buildingPads.ts'

/** T-head half-thickness. The pier meets the shore face with a short timber tuck. */
export const DOCK_HALF_W = 0.62
export const PIER_DOCK_OVERLAP = 0.16

/**
 * One island. Level 1 is the beach. Level 2 is the jungle side of the same
 * kind of island. Paths are a graph: edges meet only at nodes, and a bridge
 * is an edge that crosses water.
 */

const W = 56
const H = 40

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
  { id: 'tree', x: 15.2, y: 6.4 },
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

export const ISLAND_CX = 30
export const ISLAND_CY = 18

function angDist(a: number, b: number): number {
  let d = Math.abs(a - b)
  if (d > Math.PI) d = Math.PI * 2 - d
  return d
}

function bump(angle: number, center: number, width: number): number {
  const d = angDist(angle, center)
  if (d > width * 3) return 0
  return Math.exp(-(d * d) / (width * width))
}

function islandPoint(angle: number, salt: number): { x: number; y: number } {
  const wrap = (a: number) => (a < 0 ? a + Math.PI * 2 : a)
  const cove = wrap(Math.atan2(19 - ISLAND_CY, 7.5 - ISLAND_CX))
  const head = wrap(Math.atan2(7.5 - ISLAND_CY, 13 - ISLAND_CX))
  const north = wrap(Math.atan2(3.5 - ISLAND_CY, 26 - ISLAND_CX))
  const south = wrap(Math.atan2(34 - ISLAND_CY, 42 - ISLAND_CX))
  let scale = 1
  scale += Math.sin(angle * 2 + salt) * 0.035
  scale += Math.sin(angle * 3 + salt * 1.2) * 0.028
  scale -= bump(angle, cove, 0.22) * 0.18
  scale += bump(angle, head, 0.34) * 0.12
  const rx = 20.4 * scale
  const ry = 8.35 * scale
  let x = ISLAND_CX + Math.cos(angle) * rx
  let y = ISLAND_CY + Math.sin(angle) * ry
  const northPull = bump(angle, north, 0.55)
  y -= northPull * 8.5
  x += northPull * Math.sin(angle * 2) * 1.4
  const southPull = bump(angle, south, 0.42)
  y += southPull * 11
  x += southPull * 3.2
  return { x, y }
}

function islandOutline(salt: number): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = []
  let target = Math.atan2(3.2 - ISLAND_CY, 10.5 - ISLAND_CX)
  if (target < 0) target += Math.PI * 2
  for (let i = 0; i < 72; i++) {
    const angle = (i / 72) * Math.PI * 2
    const p = islandPoint(angle, salt)
    const d = angDist(angle, target)
    if (d < 0.42) {
      const k = 1 - d / 0.42
      p.x += (10.8 - p.x) * k * 0.85
      p.y += (2.6 - p.y) * k * 0.85
    }
    pts.push(p)
  }
  return pts
}

function shoreDistanceLocal(poly: { x: number; y: number }[], x: number, y: number): number {
  let best = Infinity
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const d = Math.hypot(poly[i]!.x - x, poly[i]!.y - y)
    const ax = poly[j]!.x
    const ay = poly[j]!.y
    const bx = poly[i]!.x
    const by = poly[i]!.y
    const dx = bx - ax
    const dy = by - ay
    const l2 = dx * dx + dy * dy || 1
    let t = ((x - ax) * dx + (y - ay) * dy) / l2
    if (t < 0) t = 0
    else if (t > 1) t = 1
    best = Math.min(best, Math.hypot(x - (ax + dx * t), y - (ay + dy * t)), d)
  }
  return best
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
  if (amount <= 0) return [{ x: a.x, y: a.y }, { x: b.x, y: b.y }]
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
      : { cx: 38.3, cy: 15.3, rx: 2.7, ry: 2.45, salt: 0.8 }
  const graph = { nodes, edges: EDGES.map((edge) => ({ ...edge })) }
  const dockNode = nodeById(nodes, 'dock')
  const hutNodeForPier = nodeById(nodes, 'huts')
  const landward = mode === 'beach' ? 1 : -1
  if (mode === 'jungle') {
    for (let step = 0; step < 24; step++) {
      if (!inPoly(island, dockNode.x, dockNode.y) && shoreDistanceLocal(island, dockNode.x, dockNode.y) >= 2.3) break
      dockNode.x += 0.2
    }
  }
  const dockJoin = { x: tHeadJoinX(dockNode.x, landward), y: dockNode.y }
  let dockShore = { x: dockJoin.x, y: dockJoin.y }
  for (let step = 0; step <= 70; step++) {
    const x = dockJoin.x + landward * step * 0.1
    if (inPoly(island, x, dockJoin.y)) {
      dockShore = { x: x + landward * 0.4, y: dockJoin.y }
      break
    }
  }
  const roads: Road[] = graph.edges.map((edge, index) => {
    const a = nodeById(nodes, edge.a)
    const b = nodeById(nodes, edge.b)
    const dockEdge = edge.bridge && (edge.a === 'dock' || edge.b === 'dock')
    return {
      points:
        dockEdge
          ? [dockShore, dockJoin]
          : mode === 'beach' && edge.a === 'j1' && edge.b === 'huts'
            ? [
                { x: a.x, y: a.y },
                { x: a.x - 3.2, y: a.y - 1.85 },
                { x: b.x + 2.35, y: b.y + 0.05 },
                { x: b.x + 0.85, y: b.y - 0.22 },
                { x: b.x, y: b.y },
              ]
            : bend(a, b, index + 1, edge.bridge ? 0 : 0.55),
      half: 0.5,
      kind: 'path',
      salt: 0.4 + index * 0.17,
      bridge: edge.bridge,
    }
  })
  roads.push({
    points: [
      { x: hutNodeForPier.x, y: hutNodeForPier.y },
      { x: hutNodeForPier.x - landward * 0.18, y: hutNodeForPier.y + 1.05 },
      { x: hutNodeForPier.x + landward * 0.42, y: hutNodeForPier.y + 2.45 },
      { x: hutNodeForPier.x + landward * 1.15, y: hutNodeForPier.y + 3.85 },
      { x: dockShore.x, y: dockShore.y },
    ],
    half: 0.5,
    kind: 'path',
    salt: 1.4,
    bridge: false,
  })
  const bridges = graph.edges
    .filter((edge) => edge.bridge)
    .map((edge) => {
      if (edge.a === 'dock' || edge.b === 'dock') {
        return { x1: dockShore.x, y1: dockShore.y, x2: dockJoin.x, y2: dockJoin.y, half: 0.92 }
      }
      const a = nodeById(nodes, edge.a)
      const b = nodeById(nodes, edge.b)
      return { x1: a.x, y1: a.y, x2: b.x, y2: b.y, half: 0.5 }
    })
  alignBridgeApproaches(roads, bridges)
  const lagoonIndex = graph.edges.filter((edge) => edge.bridge).findIndex((edge) => edge.a.includes('lagoon') || edge.b.includes('lagoon'))
  const lagoonSpan = lagoonIndex >= 0 ? bridges[lagoonIndex] : undefined
  if (lagoonSpan) {
    lagoon.outline = channelOutline(lagoonSpan.x1, lagoonSpan.y1, lagoonSpan.x2, lagoonSpan.y2)
    fitPondReach(lagoon)
  }

  const ground = new Array<number>(W * H).fill(0)
  const solid = new Array<boolean>(W * H).fill(false)
  const fluid = new Array<boolean>(W * H).fill(false)
  const water: { x: number; y: number }[] = []
  const at = (x: number, y: number) => y * W + x

  const onBridgeCell = (x: number, y: number) => {
    const cx = x + 0.5
    const cy = y + 0.5
    return bridges.some((bridge) => distSeg(bridge.x1, bridge.y1, bridge.x2, bridge.y2, cx, cy) <= 0.85)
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
          { x: 11, y: 8, roof: 'red', spot: null },
          { x: 35, y: 9, roof: 'blue', spot: null },
        ]
      : [
          { x: 11, y: 6, roof: 'red', spot: null },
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
    ...houses.flatMap((house) => [0, 1, 2].flatMap((dx) => [`${house.x + dx},${house.y + 3}`, `${house.x + dx},${house.y + 4}`])),
  ])
  const blockedLane = (x: number, y: number) => {
    const dx = x + 0.5 - lagoon.cx
    const dy = y + 0.5 - lagoon.cy
    for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const ox = Math.cos(angle)
      const oy = Math.sin(angle)
      const along = dx * ox + dy * oy
      const side = Math.abs(dx * oy - dy * ox)
      if (along > 0.3 && along < 5.4 && side < 0.9) return true
    }
    return false
  }
  for (let y = 2; y < H - 2; y++) {
    for (let x = 2; x < W - 2; x++) {
      if (solid[at(x, y)] || ground[at(x, y)] === 39 || reserved.has(`${x},${y}`)) continue
      if (bridges.some((bridge) => distSeg(bridge.x1, bridge.y1, bridge.x2, bridge.y2, x + 0.5, y + 0.5) < 1)) continue
      const r = hash(x, y, mode === 'jungle' ? 9 : 4)
      const gate = mode === 'jungle' ? 0.18 : 0.14
      if (r > gate) continue
      const kind = r < gate * 0.45 ? 'palm' : 'leaf'
      const gap = kind === 'palm' ? 2.35 : 2.1
      if (letters.some((cell) => Math.hypot(cell.x + 0.5 - (x + 0.5), cell.y + 0.5 - (y + 0.5)) < gap)) continue
      if (blockedLane(x, y)) continue
      if (x >= 18 && x <= 26 && y >= 18 && y <= 22) continue
      if (y <= 4 && x >= 8 && x <= 18) continue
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
      const kind = hash(x, y, 3) < 0.45 ? 'palm' : 'leaf'
      const gap = kind === 'palm' ? 2.35 : 2.1
      if (letters.some((cell) => Math.hypot(cell.x + 0.5 - (x + 0.5), cell.y + 0.5 - (y + 0.5)) < gap)) continue
      if (x >= 18 && x <= 26 && y >= 17 && y <= 22) continue
      if (y <= 4 && x >= 8 && x <= 18) continue
      if (hash(x, y, 8) > 0.82) continue
      trees.push({ x, y, kind, scale: 0.8 + hash(x, y, 2) * 0.4 })
      solid[at(x, y)] = true
    }
  }
  for (let i = trees.length - 1; i >= 0; i--) {
    const tree = trees[i]!
    const nearMouth = bridges.some((bridge) => Math.hypot(tree.x + 0.5 - bridge.x1, tree.y + 0.5 - bridge.y1) < 2.45 || Math.hypot(tree.x + 0.5 - bridge.x2, tree.y + 0.5 - bridge.y2) < 2.45)
    if (!nearMouth) continue
    solid[at(tree.x, tree.y)] = false
    trees.splice(i, 1)
  }

  const light = nodeById(nodes, 'light')
  const tree = nodeById(nodes, 'tree')
  const dock = nodeById(nodes, 'dock')
  const centreClear = (x: number, y: number) => {
    let best = Infinity
    for (const road of roads) {
      const line = roadLine(road)
      for (let i = 0; i < line.length - 1; i++) {
        best = Math.min(best, distSeg(line[i].x, line[i].y, line[i + 1].x, line[i + 1].y, x, y))
      }
    }
    for (const bridge of bridges) best = Math.min(best, distSeg(bridge.x1, bridge.y1, bridge.x2, bridge.y2, x, y))
    return best
  }
  const seat = (node: PathNode, halfFoot: number, letterGap: number) => {
    const edge = EDGES.find((item) => item.a === node.id || item.b === node.id)
    const otherId = edge ? (edge.a === node.id ? edge.b : edge.a) : ''
    const other = otherId ? nodeById(nodes, otherId) : undefined
    let nx = 0
    let ny = -1
    if (other) {
      const len = Math.hypot(node.x - other.x, node.y - other.y) || 1
      nx = -(node.y - other.y) / len
      ny = (node.x - other.x) / len
    }
    const need = 0.55 + halfFoot
    for (const sign of [1, -1]) {
      for (let dist = need; dist <= need + 3; dist += 0.25) {
        const x = node.x + nx * sign * dist
        const y = node.y + ny * sign * dist
        if (!inPoly(island, x, y) || insidePond(lagoon, x, y)) continue
        if (centreClear(x, y) < need) continue
        if (letters.some((cell) => Math.hypot(cell.x + 0.5 - x, cell.y + 0.5 - y) < letterGap)) continue
        return { x, y }
      }
    }
    return { x: node.x, y: node.y }
  }
  const hutNode = nodeById(nodes, 'huts')
  const gazebo = seat(hutNode, 0.45, 2.15)
  const props: Prop[] = [
    { ...seat(light, 0.85, 2.15), kind: 'lighthouse', scale: 1 },
    { ...seat(tree, 0.55, 2.85), kind: 'treehouse', scale: 1 },
    { x: dock.x, y: dock.y, kind: 'dock', scale: 1 },
    { x: dock.x - landward * 2.05, y: dock.y + 2.72, kind: 'boat', scale: 0.95 },
    { ...gazebo, kind: 'gazebo', scale: 0.95 },
    ...(mode === 'beach' ? [{ x: 28.5, y: 8.6, kind: 'market' as const, scale: 1 }] : []),
    ...placeSailboats(island, lagoon, dock),
  ]
  dropBoatsClearOfPier(props, dock, island, lagoon)

  const bushes: OverMap['bushes'] = []
  for (let y = 3; y < H - 3 && bushes.length < 24; y++) {
    for (let x = 3; x < W - 3 && bushes.length < 24; x++) {
      if (solid[at(x, y)] || ground[at(x, y)] === 39) continue
      if (!inPoly(island, x + 0.5, y + 0.5) || insidePond(lagoon, x + 0.5, y + 0.5)) continue
      if (letters.some((cell) => Math.hypot(cell.x + 0.5 - (x + 0.5), cell.y + 0.5 - (y + 0.5)) < 1.75)) continue
      if (blockedLane(x, y)) continue
      if (bridges.some((bridge) => distSeg(bridge.x1, bridge.y1, bridge.x2, bridge.y2, x + 0.5, y + 0.5) < 1)) continue
      if (hash(x, y, 11) > 0.16) continue
      bushes.push({ x, y })
      solid[at(x, y)] = true
    }
  }
  clearBuildingPads({ w: W, h: H, solid, fluid, trees, bushes }, padsForProps(props, houses), houses)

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
    const tile = decorTiles[i % decorTiles.length]
    const decorGap = tile === 2 ? 1.5 : tile === 33 ? 1.55 : 1.7
    if (letters.some((cell) => Math.hypot(cell.x + 0.5 - (x + 0.5), cell.y + 0.5 - (y + 0.5)) < decorGap)) continue
    if (Math.hypot(x - tree.x, y - tree.y) < 2.4) continue
    decor.push({ x, y, tile })
  }

  const spots = mode === 'beach' ? [{ id: 'reward' as const, x: 30, y: 16, icon: 'Aa' }] : []
  if (spots[0]) solid[at(spots[0].x, spots[0].y)] = false
  if (mode === 'beach') solid[at(15, 18)] = true
  repairLetters(letters, island, lagoon, solid, props)
  for (let i = decor.length - 1; i >= 0; i--) {
    const bit = decor[i]!
    const tile = bit.tile
    const decorGap = tile === 2 ? 1.5 : tile === 33 ? 1.55 : 1.7
    if (letters.some((cell) => Math.hypot(cell.x + 0.5 - (bit.x + 0.5), cell.y + 0.5 - (bit.y + 0.5)) < decorGap)) decor.splice(i, 1)
  }
  for (let i = bushes.length - 1; i >= 0; i--) {
    const bush = bushes[i]!
    if (letters.some((cell) => Math.hypot(cell.x + 0.5 - (bush.x + 0.5), cell.y + 0.5 - (bush.y + 0.5)) < 1.75)) {
      if (!fluid[at(bush.x, bush.y)]) solid[at(bush.x, bush.y)] = false
      bushes.splice(i, 1)
    }
  }
  for (const cell of letters) {
    if (!inPoly(island, cell.x + 0.5, cell.y + 0.5) || insidePond(lagoon, cell.x + 0.5, cell.y + 0.5)) continue
    if (shoreDistanceLocal(island, cell.x + 0.5, cell.y + 0.5) < 0.95) continue
    for (let i = trees.length - 1; i >= 0; i--) {
      const gap = trees[i].kind === 'palm' ? 2.35 : 2.1
      if (Math.hypot(trees[i].x + 0.5 - (cell.x + 0.5), trees[i].y + 0.5 - (cell.y + 0.5)) < gap) trees.splice(i, 1)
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
    clearings: [
      { cx: 14.2, cy: 21.4, rx: 1.35, ry: 0.62, salt: 0.4 },
      { cx: 46.4, cy: 21.8, rx: 1.45, ry: 0.68, salt: -0.5 },
    ],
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
  props: { kind: string; x: number; y: number }[] = [],
): void {
  const used = new Set<string>()
  const open = (x: number, y: number, cell: LetterSpot) => {
    if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) return false
    if (used.has(`${x},${y}`)) return false
    if (solid[y * W + x]) return false
    if (!inPoly(island, x + 0.5, y + 0.5)) return false
    if (shoreDistanceLocal(island, x + 0.5, y + 0.5) < 0.95) return false
    if (insidePond(lagoon, x + 0.5, y + 0.5)) return false
    if (props.some((prop) => prop.kind !== 'boat' && prop.kind !== 'dock' && Math.hypot(prop.x - (x + 0.5), prop.y - (y + 0.5)) < 2.15)) return false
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
  [18, 22], [23, 24], [29, 24], [34, 26], [39, 30], [44, 33], [47, 29], [48, 24],
  [50, 20], [48, 16], [42, 16], [42, 22], [42, 28], [37, 25], [37, 19], [31, 19],
  [31, 13], [31, 7], [25, 7], [19, 7], [16, 11], [11, 13], [16, 16], [22, 14],
  [27, 15], [27, 21],
]

const JUNGLE_LETTERS: [number, number][] = [
  [21, 9], [23, 6], [26, 6], [30, 6], [34, 8], [29, 10], [26, 8], [22, 8],
  [26, 12], [22, 12], [18, 10], [18, 12], [19, 18], [20, 20], [20, 22], [22, 24],
  [26, 24], [30, 24], [34, 27], [38, 27], [41, 30], [44, 30], [46, 27], [42, 27],
  [45, 23], [44, 21],
]

/** Half-size of a sailboat's hull, in tiles, before the prop scale. */
export const SAIL_HALF_W = 0.37
export const SAIL_HALF_H = 0.17

function shoreDistance(poly: { x: number; y: number }[], x: number, y: number): number {
  let best = Infinity
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const d = distSeg(poly[j].x, poly[j].y, poly[i].x, poly[i].y, x, y)
    if (d < best) best = d
  }
  return best
}

/** True when the whole hull is in the sea and at least 1 tile from land. */
export function sailboatInSea(
  island: { x: number; y: number }[],
  ponds: Pond[],
  x: number,
  y: number,
  scale: number,
): boolean {
  const hw = SAIL_HALF_W * scale
  const hh = SAIL_HALF_H * scale
  const samples: [number, number][] = [
    [0, 0],
    [hw, 0],
    [-hw, 0],
    [0, hh],
    [0, -hh],
    [hw * 0.7, hh * 0.7],
    [hw * 0.7, -hh * 0.7],
    [-hw * 0.7, hh * 0.7],
    [-hw * 0.7, -hh * 0.7],
  ]
  return samples.every(([dx, dy]) => {
    const px = x + dx
    const py = y + dy
    if (inPoly(island, px, py)) return false
    if (ponds.some((pond) => insidePond(pond, px, py))) return false
    return shoreDistance(island, px, py) >= 1
  })
}

function boatCrowdsHarbor(boat: Prop, dock: PathNode, water: number): boolean {
  const landward = -water
  const besideHead = Math.hypot(boat.x - dock.x, boat.y - dock.y) < 3.35 && Math.abs(boat.x - dock.x) < 2.7
  const pierMin = Math.min(dock.x, dock.x + landward * 8.4) - 0.35
  const pierMax = Math.max(dock.x, dock.x + landward * 8.4) + 0.35
  const onPier = boat.x >= pierMin && boat.x <= pierMax && boat.y > dock.y - 1.35 && boat.y < dock.y + 2.7
  return besideHead || onPier
}

function boatSpotFree(props: Prop[], boat: Prop, x: number, y: number): boolean {
  return !props.some((other) => other !== boat && other.kind === 'boat' && Math.hypot(other.x - x, other.y - y) < 1.85)
}

/** Keep sail masts off the T-head and pier. Park overlapping boats outboard, each on its own patch of sea. */
function dropBoatsClearOfPier(
  props: Prop[],
  dock: PathNode,
  island: { x: number; y: number }[],
  lagoon: Pond,
): void {
  const water = inPoly(island, dock.x - 1.4, dock.y) ? 1 : -1
  for (const boat of props) {
    if (boat.kind !== 'boat') continue
    if (!boatCrowdsHarbor(boat, dock, water)) continue
    let parked = false
    for (let south = 0; south < 10 && !parked; south++) {
      for (let out = 0; out < 8 && !parked; out++) {
        const x = dock.x + water * (2.2 + out * 0.38)
        const y = dock.y + 2.85 + south * 0.28
        if (!boatSpotFree(props, boat, x, y)) continue
        if (!sailboatInSea(island, [lagoon], x, y, boat.scale)) continue
        boat.x = x
        boat.y = y
        parked = true
      }
    }
  }
  for (const boat of props) {
    if (boat.kind !== 'boat') continue
    if (boatSpotFree(props, boat, boat.x, boat.y) && !boatCrowdsHarbor(boat, dock, water)) continue
    for (let south = 0; south < 12; south++) {
      for (let out = 0; out < 10; out++) {
        const x = dock.x + water * (2.2 + out * 0.38)
        const y = dock.y + 2.85 + south * 0.28
        if (!boatSpotFree(props, boat, x, y)) continue
        if (!sailboatInSea(island, [lagoon], x, y, boat.scale)) continue
        boat.x = x
        boat.y = y
        south = 12
        break
      }
    }
  }
}

function placeSailboats(
  island: { x: number; y: number }[],
  lagoon: Pond,
  dock: PathNode,
): Prop[] {
  const seeds = [0, 1, 2, 3, 4, 5].map((i) => {
    const angle = (i / 6) * Math.PI * 2 + 0.4
    return { x: dock.x + Math.cos(angle) * 3.2, y: dock.y + Math.sin(angle) * 3.2, scale: 0.85 + (i % 3) * 0.08 }
  })
  seeds.push({ x: 8, y: 30, scale: 1 }, { x: 48, y: 34, scale: 0.95 })
  const placed: Prop[] = []
  for (const seed of seeds) {
    if (placed.length >= 4) break
    let x = seed.x
    let y = seed.y
    for (let n = 0; n < 28 && !sailboatInSea(island, [lagoon], x, y, seed.scale); n++) {
      let near = island[0]
      let best = Infinity
      for (const point of island) {
        const d = Math.hypot(point.x - x, point.y - y)
        if (d < best) {
          best = d
          near = point
        }
      }
      const dx = x - near.x
      const dy = y - near.y
      const len = Math.hypot(dx, dy) || 1
      x += (dx / len) * 0.45
      y += (dy / len) * 0.45
    }
    if (placed.some((boat) => Math.hypot(boat.x - x, boat.y - y) < 1.8)) continue
    if (!sailboatInSea(island, [lagoon], x, y, seed.scale)) continue
    const water = inPoly(island, dock.x - 1.4, dock.y) ? 1 : -1
    const moored = { x: dock.x + water * 2.05, y: dock.y + 2.72 }
    if (Math.hypot(x - moored.x, y - moored.y) < 1.9) continue
    if (boatCrowdsHarbor({ x, y, kind: 'boat', scale: seed.scale }, dock, water)) continue
    placed.push({ x, y, kind: 'boat', scale: seed.scale })
  }
  return placed
}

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
