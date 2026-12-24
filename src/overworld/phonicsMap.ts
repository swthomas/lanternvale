import {
  alignBridgeApproaches,
  channelOutline,
  distanceToPolygon,
  fitPondReach,
  hash,
  insidePond,
  pointInPolygon,
  pondOutline,
  roadLine,
  type LetterSpot,
  type OverMap,
  type PathEdge,
  type PathNode,
  type Pond,
  type Prop,
  type Road,
} from './map.ts'
import { soundRound } from './phonics.ts'
import { clearBuildingPads, padsForProps } from './buildingPads.ts'
import { placeHarbor } from './harborMap.ts'

const W = 78
const H = 50
const CX = 38
const CY = 17

/** Level 4 starts on the forest road, on the east side of the bridge. */
export const PHONICS_FOREST_SPAWN = { x: 49.2, y: 14.6 }
/** Levels 5 to 8 start in the meadow, south of the forest. */
export const PHONICS_MEADOW_SPAWN = { x: 47.2, y: 31.5 }
/** Three picture spots for the sorting game, kept off the road. */
export const MEADOW_PICTURES = [
  { x: 43.8, y: 32.4 },
  { x: 44.2, y: 35.2 },
  { x: 50.8, y: 31.4 },
]

const NODES: PathNode[] = [
  { id: 'camp', x: 15, y: 20 },
  { id: 'dune', x: 18, y: 12.5 },
  { id: 'oasis', x: 25, y: 22.5 },
  { id: 'ruins', x: 29, y: 13.5 },
  { id: 'near', x: 35.4, y: 18.4 },
  { id: 'far', x: 44.8, y: 16.6 },
  { id: 'cabin', x: 51.5, y: 11.8 },
  { id: 'glade', x: 55.5, y: 21.5 },
  { id: 'east', x: 65.5, y: 15.2 },
  { id: 'lip', x: 50, y: 27 },
  { id: 'gate', x: 48, y: 31.2 },
  { id: 'mnear', x: 46.2, y: 34.2 },
  { id: 'mfar', x: 53.8, y: 34.2 },
  { id: 'cotbend', x: 55.15, y: 31.7 },
  { id: 'cot', x: 56.05, y: 27.98 },
  { id: 'light', x: 65.1, y: 19.15 },
  { id: 'range', x: 40.2, y: 24.55 },
  { id: 'barn', x: 36.2, y: 32.7 },
  { id: 'mill', x: 31.2, y: 24.7 },
  { id: 'stall', x: 44.1, y: 22.6 },
]

const EDGES: PathEdge[] = [
  { a: 'camp', b: 'dune', bridge: false },
  { a: 'camp', b: 'oasis', bridge: false },
  { a: 'dune', b: 'ruins', bridge: false },
  { a: 'oasis', b: 'near', bridge: false },
  { a: 'ruins', b: 'near', bridge: false },
  { a: 'near', b: 'far', bridge: true },
  { a: 'far', b: 'cabin', bridge: false },
  { a: 'far', b: 'glade', bridge: false },
  { a: 'cabin', b: 'east', bridge: false },
  { a: 'glade', b: 'east', bridge: false },
  { a: 'glade', b: 'lip', bridge: false },
  { a: 'lip', b: 'gate', bridge: false },
  { a: 'gate', b: 'mnear', bridge: false },
  { a: 'mnear', b: 'mfar', bridge: true },
  { a: 'mfar', b: 'cotbend', bridge: false },
  { a: 'cotbend', b: 'cot', bridge: false },
  { a: 'east', b: 'light', bridge: false },
  { a: 'lip', b: 'range', bridge: false },
  { a: 'gate', b: 'barn', bridge: false },
  { a: 'oasis', b: 'mill', bridge: false },
  { a: 'far', b: 'stall', bridge: false },
]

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

/** Same kind of coast as the village island: an ellipse with bays and points. */
function coastPoint(angle: number): { x: number; y: number } {
  let scale = 1
  scale += Math.sin(angle * 2 + 0.4) * 0.03
  scale += Math.sin(angle * 3 + 1.1) * 0.022
  scale -= bump(angle, 2.15, 0.22) * 0.14
  scale += bump(angle, 2.75, 0.28) * 0.11
  scale -= bump(angle, -2.55, 0.2) * 0.13
  scale += bump(angle, -1.15, 0.32) * 0.1
  scale -= bump(angle, 0.55, 0.2) * 0.1
  scale += bump(angle, -0.25, 0.26) * 0.08
  const rx = 28.2 * scale
  const ry = 10.7 * scale
  let x = CX + Math.cos(angle) * rx
  let y = CY + Math.sin(angle) * ry
  const north = bump(angle, -1.35, 0.48)
  y -= north * 3.4
  x += north * Math.sin(angle * 2) * 1.1
  const south = bump(angle, 1.55, 0.4)
  y += south * 3.6
  x += south * 1.4
  const meadow = bump(angle, 1.22, 0.46)
  y += meadow * 14
  x += meadow * 3.2
  return { x, y }
}

function outline(): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = []
  for (let i = 0; i < 84; i++) pts.push(coastPoint((i / 84) * Math.PI * 2))
  return pts
}

function nodeById(id: string): PathNode {
  const found = NODES.find((node) => node.id === id)
  if (!found) throw new Error(id)
  return found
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

function distSeg(ax: number, ay: number, bx: number, by: number, x: number, y: number): number {
  const dx = bx - ax
  const dy = by - ay
  const l2 = dx * dx + dy * dy || 1
  let t = ((x - ax) * dx + (y - ay) * dy) / l2
  if (t < 0) t = 0
  else if (t > 1) t = 1
  return Math.hypot(x - (ax + dx * t), y - (ay + dy * t))
}

/** Desert on the west and forest on the east, one organic island. */
export function buildPhonicsWorld(): OverMap {
  const island = outline()
  const near = nodeById('near')
  const far = nodeById('far')
  const mnear = nodeById('mnear')
  const mfar = nodeById('mfar')
  const bridge = { x1: near.x, y1: near.y, x2: far.x, y2: far.y, half: 0.5 }
  const meadowBridge = { x1: mnear.x, y1: mnear.y, x2: mfar.x, y2: mfar.y, half: 0.5 }
  const bridges = [bridge, meadowBridge]
  const midX = (near.x + far.x) / 2
  const midY = (near.y + far.y) / 2
  const forestPond: Pond = { cx: midX, cy: midY, rx: 1.5, ry: 1.5, salt: 0.7 }
  const meadowPond: Pond = { cx: (mnear.x + mfar.x) / 2, cy: mnear.y, rx: 1.5, ry: 1.5, salt: 0.9 }
  forestPond.outline = channelOutline(near.x, near.y, far.x, far.y)
  meadowPond.outline = channelOutline(mnear.x, mnear.y, mfar.x, mfar.y)
  fitPondReach(forestPond)
  fitPondReach(meadowPond)
  const ponds: Pond[] = [
    forestPond,
    { cx: 23.2, cy: 17.4, rx: 1.45, ry: 0.95, salt: 1.1 },
    { cx: 57.2, cy: 23.5, rx: 2.1, ry: 0.85, salt: 1.6 },
    meadowPond,
  ]
  const roads: Road[] = EDGES.map((edge, index) => {
    const a = nodeById(edge.a)
    const b = nodeById(edge.b)
    const intoBridge = !!edge.bridge || (edge.a === 'gate' && edge.b === 'mnear') || edge.a === 'mfar' || edge.b === 'mfar' || edge.a === 'cotbend'
    return {
      points: bend(a, b, index + 1, intoBridge ? 0 : 0.55),
      half: 0.5,
      kind: 'path',
      salt: 0.35 + index * 0.17,
      bridge: edge.bridge,
    }
  })
  alignBridgeApproaches(roads, bridges)
  const nearRoad = (x: number, y: number, gap: number) => {
    for (const road of roads) {
      const line = roadLine(road)
      for (let i = 0; i < line.length - 1; i++) {
        if (distSeg(line[i].x, line[i].y, line[i + 1].x, line[i + 1].y, x, y) < gap) return true
      }
    }
    return bridges.some((span) => distSeg(span.x1, span.y1, span.x2, span.y2, x, y) < gap)
  }
  const wet = (x: number, y: number, pad: number) => {
    for (const pond of ponds) {
      const poly = pondOutline(pond)
      if (pointInPolygon(poly, x, y) || distanceToPolygon(poly, x, y) < pad) return true
    }
    return false
  }
  const dryLand = (x: number, y: number, shore = 1.35) =>
    x >= 3 && y >= 3 && x < W - 3 && y < H - 3 && pointInPolygon(island, x, y) && distanceToPolygon(island, x, y) > shore && !wet(x, y, 1.15)

  const at = (x: number, y: number) => y * W + x
  const solid = new Array<boolean>(W * H).fill(false)
  const fluid = new Array<boolean>(W * H).fill(false)
  const water: { x: number; y: number }[] = []
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const cx = x + 0.5
      const cy = y + 0.5
      const sea = !pointInPolygon(island, cx, cy)
      const pond = ponds.some((item) => insidePond(item, cx, cy))
      if (sea || pond || x < 2 || y < 2 || x >= W - 2 || y >= H - 2) {
        solid[at(x, y)] = true
        if (sea || pond) {
          fluid[at(x, y)] = true
          water.push({ x, y })
        }
      }
    }
  }
  const carve = (x1: number, y1: number, x2: number, y2: number) => {
    const dx = x2 - x1
    const dy = y2 - y1
    const len = Math.hypot(dx, dy) || 1
    for (let t = 0; t <= 1; t += 0.45 / len) {
      const x = x1 + dx * t
      const y = y1 + dy * t
      for (let cy = Math.floor(y - 1); cy <= Math.ceil(y + 1); cy++) {
        for (let cx = Math.floor(x - 1); cx <= Math.ceil(x + 1); cx++) {
          if (cx < 0 || cy < 0 || cx >= W || cy >= H) continue
          if (Math.hypot(cx + 0.5 - x, cy + 0.5 - y) > 0.85) continue
          solid[at(cx, cy)] = false
          fluid[at(cx, cy)] = false
        }
      }
    }
  }
  for (const span of bridges) carve(span.x1, span.y1, span.x2, span.y2)

  const letters: LetterSpot[] = []
  const take = (letter: string, area: 'desert' | 'forest' | 'meadow', x: number, y: number) => {
    for (let ring = 0; ring <= 8; ring += 0.5) {
      const steps = ring === 0 ? 1 : 10
      for (let i = 0; i < steps; i++) {
        const ang = (i / steps) * Math.PI * 2
        const px = Math.round(x + Math.cos(ang) * ring)
        const py = Math.round(y + Math.sin(ang) * ring * 0.85)
        if (area === 'desert' && px > 34) continue
        if (area === 'forest' && px < 46) continue
        if (area === 'meadow' && py < 29) continue
        if (!dryLand(px + 0.5, py + 0.5, 1.5)) continue
        if (nearRoad(px + 0.5, py + 0.5, 1.55)) continue
        const apart = area === 'meadow' ? 2.15 : 3.6
        if (letters.some((cell) => Math.hypot(cell.x - px, cell.y - py) < apart)) continue
        const theme = area === 'desert' ? 'rock' : area === 'forest' ? 'stump' : 'post'
        letters.push({ letter, x: px, y: py, theme, area })
        return
      }
    }
  }
  const sounds = soundRound()
  const desertWish: [string, number, number][] = [
    [sounds[0], 13, 16],
    [sounds[1], 17, 11],
    [sounds[2], 22, 15],
    [sounds[3], 12, 23],
    [sounds[4], 28, 20],
    [sounds[5], 24, 11],
    [sounds[6], 16, 25],
    [sounds[7], 31, 16],
  ]
  for (const [letter, x, y] of desertWish) take(letter, 'desert', x, y)
  const forestWish: [string, number, number][] = [
    ['M', 52, 16],
    ['A', 48, 13],
    ['P', 58, 18],
    ['T', 63, 13],
    ['I', 50, 20],
    ['N', 60, 12],
    ['S', 54, 10],
  ]
  for (const [letter, x, y] of forestWish) take(letter, 'forest', x, y)
  const meadowWish: [string, number, number][] = [
    ['B', 40, 30], ['F', 46, 30], ['L', 39, 31], ['P', 52, 33],
    ['G', 41, 33], ['O', 46, 34], ['C', 44, 32], ['K', 50, 34],
    ['E', 37, 32], ['U', 48, 36], ['R', 42, 35], ['H', 53, 34],
    ['T', 38, 34], ['D', 45, 31], ['N', 51, 31],
    ['S', 36, 31], ['A', 37, 34], ['M', 43, 36], ['D', 36, 30],
  ]
  for (const [letter, x, y] of meadowWish) take(letter, 'meadow', x, y)

  const houses: OverMap['houses'] = []
  const cabin = { x: 51, y: 7, roof: 'blue' as const, spot: null }
  const cabinLand = [0, 1, 2].every((dy) => [0, 1, 2].every((dx) => dryLand(cabin.x + dx + 0.5, cabin.y + dy + 0.5, 0.8)))
  if (cabinLand && !nearRoad(cabin.x + 1.5, cabin.y + 1.5, 1.6)) houses.push(cabin)
  for (const house of houses) {
    for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) solid[at(house.x + dx, house.y + dy)] = true
  }

  const tooClose = (x: number, y: number, gap: number) =>
    letters.some((cell) => Math.hypot(cell.x + 0.5 - x, cell.y + 0.5 - y) < gap) ||
    houses.some((house) => Math.hypot(house.x + 1.5 - x, house.y + 1.5 - y) < gap + 1.2)

  const trees: OverMap['trees'] = []
  const pushTree = (x: number, y: number, kind: OverMap['trees'][number]['kind'], scale: number, gap: number) => {
    if (!dryLand(x + 0.5, y + 0.5, 1.6) || nearRoad(x + 0.5, y + 0.5, 1.45) || tooClose(x + 0.5, y + 0.5, gap)) return false
    if (trees.some((tree) => Math.hypot(tree.x - x, tree.y - y) < 2.15)) return false
    trees.push({ x, y, kind, scale })
    solid[at(x, y)] = true
    return true
  }
  for (let y = 3; y < H - 3; y++) {
    for (let x = 3; x < W - 3; x++) {
      if (x < 40 || y > 29) continue
      if (hash(x, y, 4) > 0.2) continue
      const kind = hash(x, y, 6) < 0.55 ? 'leaf' : 'palm'
      pushTree(x, y, kind, 0.85 + hash(x, y, 2) * 0.35, kind === 'palm' ? 2.35 : 2.15)
    }
  }
  for (let y = 4; y < 30 && trees.filter((tree) => tree.kind === 'leaf').length < 34; y++) {
    for (let x = 46; x < W - 4 && trees.filter((tree) => tree.kind === 'leaf').length < 34; x++) {
      if (hash(x, y, 8) > 0.72) continue
      pushTree(x, y, 'leaf', 0.9 + hash(x, y, 3) * 0.25, 2.15)
    }
  }
  for (let i = 0; i < 16; i++) {
    const ang = hash(i, 2, 5) * Math.PI * 2
    const x = Math.round(23.2 + Math.cos(ang) * (2.3 + hash(i, 4, 5)))
    const y = Math.round(17.4 + Math.sin(ang) * (1.7 + hash(i, 6, 5)))
    pushTree(x, y, 'palm', 0.95, 2.4)
  }
  for (let y = 4; y < H - 4 && trees.filter((tree) => tree.kind === 'cactus').length < 12; y++) {
    for (let x = 4; x < 36 && trees.filter((tree) => tree.kind === 'cactus').length < 12; x++) {
      if (hash(x, y, 12) > 0.09) continue
      pushTree(x, y, 'cactus', 0.9 + hash(x, y, 7) * 0.25, 2.3)
    }
  }
  for (let y = 30; y < H - 4 && trees.filter((tree) => tree.y >= 30).length < 14; y++) {
    for (let x = 38; x < 68 && trees.filter((tree) => tree.y >= 30).length < 14; x++) {
      if (hash(x, y, 21) > 0.14) continue
      pushTree(x, y, 'leaf', 0.88, 2.3)
    }
  }
  for (const tree of trees) {
    for (const span of bridges) {
      const footX = tree.x + 0.5
      const footY = tree.y + 0.5
      const gap = distSeg(span.x1, span.y1, span.x2, span.y2, footX, footY)
      if (gap >= 2.2) continue
      const dx = span.x2 - span.x1
      const dy = span.y2 - span.y1
      const len = Math.hypot(dx, dy) || 1
      let nx = -dy / len
      let ny = dx / len
      if ((footX - span.x1) * nx + (footY - span.y1) * ny < 0) {
        nx = -nx
        ny = -ny
      }
      const shift = 2.45 - gap
      const nxCell = Math.round(tree.x + nx * shift)
      const nyCell = Math.round(tree.y + ny * shift)
      if (!dryLand(nxCell + 0.5, nyCell + 0.5, 1.5) || nearRoad(nxCell + 0.5, nyCell + 0.5, 1.6)) continue
      if (trees.some((other) => other !== tree && Math.hypot(other.x - nxCell, other.y - nyCell) < 2.1)) continue
      solid[at(tree.x, tree.y)] = false
      tree.x = nxCell
      tree.y = nyCell
      solid[at(tree.x, tree.y)] = true
    }
  }

  const bushes: OverMap['bushes'] = []
  const pushBush = (x: number, y: number, kind?: 'shrub') => {
    if (bushes.length >= (kind === 'shrub' ? 28 : 18) && kind !== 'shrub') return
    if (kind === 'shrub' && bushes.filter((bush) => bush.kind === 'shrub').length >= 12) return
    if (!dryLand(x + 0.5, y + 0.5, 1.4) || nearRoad(x + 0.5, y + 0.5, 1.3)) return
    if (tooClose(x + 0.5, y + 0.5, 1.9)) return
    if (bushes.some((bush) => Math.hypot(bush.x - x, bush.y - y) < 1.8)) return
    if (trees.some((tree) => Math.hypot(tree.x - x, tree.y - y) < 1.7)) return
    bushes.push(kind ? { x, y, kind } : { x, y })
    solid[at(x, y)] = true
  }
  for (let y = 4; y < H - 4; y++) {
    for (let x = 44; x < W - 4; x++) {
      if (hash(x, y, 11) > 0.14) continue
      pushBush(x, y)
    }
  }
  for (let y = 4; y < H - 4; y++) {
    for (let x = 6; x < 36; x++) {
      if (hash(x, y, 13) > 0.08) continue
      pushBush(x, y, 'shrub')
    }
  }

  const decor: OverMap['decor'] = []
  const pushDecor = (x: number, y: number, tile: number, gap: number) => {
    if (!dryLand(x + 0.5, y + 0.5, 1.2) || nearRoad(x + 0.5, y + 0.5, 1.15)) return
    if (tooClose(x + 0.5, y + 0.5, gap)) return
    if (decor.some((item) => Math.hypot(item.x - x, item.y - y) < 1.5)) return
    decor.push({ x, y, tile })
  }
  for (let y = 4; y < H - 4; y++) {
    for (let x = 6; x < 36; x++) {
      if (hash(x, y, 15) > 0.07) continue
      pushDecor(x, y, 29 + (Math.floor(hash(x, y, 16) * 3) % 3), 1.7)
    }
  }
  for (let y = 4; y < H - 4; y++) {
    for (let x = 46; x < W - 4; x++) {
      if (hash(x, y, 17) > 0.06) continue
      pushDecor(x, y, 2, 1.6)
    }
  }
  for (let y = 30; y < H - 4; y++) {
    for (let x = 38; x < 68; x++) {
      if (hash(x, y, 23) > 0.1) continue
      pushDecor(x, y, 2, 1.5)
    }
  }

  const props = (
    [
      { x: 27.2, y: 16.4, kind: 'gazebo', scale: 0.92 },
      { x: 47.4, y: 9.1, kind: 'treehouse', scale: 1 },
    ] as Prop[]
  ).filter((prop) => dryLand(prop.x, prop.y, 1.1) && !nearRoad(prop.x, prop.y, 1.5) && !tooClose(prop.x, prop.y, 2.2))
  const cottage = { x: 56, y: 28, kind: 'cottage' as const, scale: 1 }
  if (dryLand(cottage.x, cottage.y, 0.9) && !tooClose(cottage.x, cottage.y, 1.35)) props.push(cottage)
  const lighthouse = { x: 65.1, y: 18.55, kind: 'lighthouse' as const, scale: 0.92 }
  if (dryLand(lighthouse.x, lighthouse.y, 0.85) && !tooClose(lighthouse.x, lighthouse.y, 1.2)) props.push(lighthouse)
  const range = { x: 40.2, y: 23.7, kind: 'targets' as const, scale: 1 }
  if (dryLand(range.x, range.y, 0.9) && !tooClose(range.x, range.y, 1.4)) props.push(range)
  const barn = { x: 36.2, y: 31.9, kind: 'barn' as const, scale: 1 }
  if (dryLand(barn.x, barn.y, 0.9) && !tooClose(barn.x, barn.y, 1.3)) props.push(barn)
  const bakery = { x: 31.2, y: 23.9, kind: 'bakery' as const, scale: 1 }
  if (dryLand(bakery.x, bakery.y, 0.9) && !tooClose(bakery.x, bakery.y, 1.3)) props.push(bakery)
  const stall = { x: 44.1, y: 21.8, kind: 'market' as const, scale: 1 }
  if (dryLand(stall.x, stall.y, 0.9) && !tooClose(stall.x, stall.y, 1.3)) props.push(stall)
  // Reward landmark. Added after letters so the learning path stays put.
  const outpost = { x: 46.6, y: 37.8, kind: 'outpost' as const, scale: 1 }
  if (dryLand(outpost.x, outpost.y, 0.9) && !tooClose(outpost.x, outpost.y, 1.3)) {
    props.push(outpost)
    const trail = bend({ id: 'barn', x: 36.2, y: 32.7 }, { id: 'outpost', x: outpost.x, y: outpost.y + 0.7 }, 9, 0.35)
    roads.push({ points: trail, half: 0.5, kind: 'path', salt: 1.15, bridge: false })
    for (let i = 0; i < trail.length - 1; i++) {
      const a = trail[i]!
      const b = trail[i + 1]!
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1
      for (let t = 0; t <= 1; t += 0.4 / len) {
        const x = a.x + (b.x - a.x) * t
        const y = a.y + (b.y - a.y) * t
        for (let cy = Math.floor(y - 1); cy <= Math.ceil(y + 1); cy++) {
          for (let cx = Math.floor(x - 1); cx <= Math.ceil(x + 1); cx++) {
            if (cx < 0 || cy < 0 || cx >= W || cy >= H) continue
            if (Math.hypot(cx + 0.5 - x, cy + 0.5 - y) > 0.9) continue
            if (fluid[at(cx, cy)]) continue
            solid[at(cx, cy)] = false
          }
        }
      }
    }
    for (let i = trees.length - 1; i >= 0; i--) {
      if (Math.hypot(trees[i]!.x + 0.5 - outpost.x, trees[i]!.y + 0.5 - outpost.y) < 2.4) {
        solid[at(trees[i]!.x, trees[i]!.y)] = false
        trees.splice(i, 1)
      }
    }
    for (let i = bushes.length - 1; i >= 0; i--) {
      if (Math.hypot(bushes[i]!.x + 0.5 - outpost.x, bushes[i]!.y + 0.5 - outpost.y) < 2.2) {
        solid[at(bushes[i]!.x, bushes[i]!.y)] = false
        bushes.splice(i, 1)
      }
    }
  }

  // Sailboat dock on the west shore, with a short trail back to camp.
  let sail: { x: number; y: number } | null = null
  for (let y = 18; y <= 26 && !sail; y += 1) {
    for (let x = 8; x <= 14; x += 1) {
      const px = x + 0.4
      const py = y + 0.4
      if (!pointInPolygon(island, px, py)) continue
      const shore = distanceToPolygon(island, px, py)
      if (shore < 0.7 || shore > 2.6) continue
      if (wet(px, py, 1.1) || tooClose(px, py, 2.2)) continue
      sail = { x: px, y: py }
      break
    }
  }
  if (sail) {
    const harbor = placeHarbor(island, sail.x, sail.y, -1)
    props.push({ x: harbor.dock.x, y: harbor.dock.y, kind: 'sail', scale: 1 })
    props.push({ x: harbor.boat.x, y: harbor.boat.y, kind: 'boat', scale: 0.95 })
    bridges.push(harbor.bridge)
    const trail = bend({ id: 'camp', x: 15, y: 20 }, { id: 'sail', x: harbor.shore.x, y: harbor.shore.y }, 4, 0.3)
    roads.push({ points: trail, half: 0.5, kind: 'path', salt: 1.4, bridge: false })
    roads.push(harbor.road)
    alignBridgeApproaches(roads, bridges)
    for (let i = 0; i < trail.length - 1; i++) {
      const a = trail[i]!
      const b = trail[i + 1]!
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1
      for (let t = 0; t <= 1; t += 0.4 / len) {
        const x = a.x + (b.x - a.x) * t
        const y = a.y + (b.y - a.y) * t
        for (let cy = Math.floor(y - 1); cy <= Math.ceil(y + 1); cy++) {
          for (let cx = Math.floor(x - 1); cx <= Math.ceil(x + 1); cx++) {
            if (cx < 0 || cy < 0 || cx >= W || cy >= H) continue
            if (Math.hypot(cx + 0.5 - x, cy + 0.5 - y) > 0.9) continue
            if (fluid[at(cx, cy)]) continue
            solid[at(cx, cy)] = false
          }
        }
      }
    }
  }

  const spawn = { x: 15.4, y: 20.3 }
  const keepOpen = [spawn, PHONICS_FOREST_SPAWN, PHONICS_MEADOW_SPAWN, ...MEADOW_PICTURES]
  for (const spot of keepOpen) {
    solid[at(Math.floor(spot.x), Math.floor(spot.y))] = false
    fluid[at(Math.floor(spot.x), Math.floor(spot.y))] = false
  }
  for (const cell of letters) {
    solid[at(cell.x, cell.y)] = false
    fluid[at(cell.x, cell.y)] = false
  }
  for (let i = trees.length - 1; i >= 0; i--) {
    const tree = trees[i]!
    const nearMouth = bridges.some((bridge) => Math.hypot(tree.x + 0.5 - bridge.x1, tree.y + 0.5 - bridge.y1) < 2.45 || Math.hypot(tree.x + 0.5 - bridge.x2, tree.y + 0.5 - bridge.y2) < 2.45)
    if (!nearMouth) continue
    solid[at(tree.x, tree.y)] = false
    trees.splice(i, 1)
  }
  clearBuildingPads({ w: W, h: H, solid, fluid, trees, bushes }, padsForProps(props, houses), houses)
  for (let i = bushes.length - 1; i >= 0; i--) {
    const bush = bushes[i]
    if (MEADOW_PICTURES.some((spot) => Math.hypot(bush.x + 0.5 - spot.x, bush.y + 0.5 - spot.y) < 2.3)) bushes.splice(i, 1)
  }
  for (let i = decor.length - 1; i >= 0; i--) {
    const bit = decor[i]
    if (bit.tile === 2 && MEADOW_PICTURES.some((spot) => Math.hypot(bit.x + 0.5 - spot.x, bit.y + 0.5 - spot.y) < 2.1)) decor.splice(i, 1)
  }
  for (let i = water.length - 1; i >= 0; i--) {
    if (!fluid[at(water[i].x, water[i].y)]) water.splice(i, 1)
  }
  const glints: OverMap['glints'] = []
  for (let i = 0; i < island.length; i += 4) {
    const p = island[i]
    const n = island[(i + 1) % island.length]
    const dx = n.x - p.x
    const dy = n.y - p.y
    const len = Math.hypot(dx, dy) || 1
    glints.push({ x: p.x + (-dy / len) * 0.45, y: p.y + (dx / len) * 0.45, phase: i * 0.3 })
  }

  return {
    w: W,
    h: H,
    ground: new Array<number>(W * H).fill(0),
    solid,
    trees,
    bushes,
    houses,
    spots: [],
    coins: [],
    letters,
    spawn,
    decor,
    water,
    signs: [],
    roads,
    ponds,
    clearings: [
      { cx: 14.5, cy: 16.5, rx: 3.1, ry: 1.15, salt: 0.3 },
      { cx: 23.5, cy: 14.2, rx: 2.6, ry: 0.95, salt: 0.8 },
      { cx: 11.5, cy: 21.5, rx: 2.2, ry: 0.85, salt: -0.4 },
      { cx: 28.5, cy: 18.5, rx: 1.8, ry: 0.7, salt: 1.2 },
    ],
    fluid,
    glints,
    island,
    graph: { nodes: NODES.map((node) => ({ ...node })), edges: EDGES.map((edge) => ({ ...edge })) },
    bridges,
    props,
    biomes: [
      { name: 'desert', minX: 6, maxX: 39, tint: 'rgba(214, 170, 96, 0.0)' },
      { name: 'forest', minX: 42, maxX: 72, tint: 'rgba(64, 130, 72, 0.0)' },
      { name: 'meadow', minX: 36, maxX: 70, tint: 'rgba(170, 200, 90, 0.0)' },
    ],
  }
}
