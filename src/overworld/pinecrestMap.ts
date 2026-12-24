/** Pinecrest Ridge. A second island with a creek, a repairable bridge, and a pine glade. */
import { alignBridgeApproaches, distanceToPolygon, fitPondReach, hash, insidePond, pointInPolygon, pondOutline, roadLine, type OverMap, type Pond, type Prop, type Road } from './map.ts'
import { placeHarbor } from './harborMap.ts'

const W = 64
const H = 42
const CX = 32
const CY = 20

export const PINE_SPAWN = { x: 14.6, y: 20.4 }
export const PINE_DOCK = { x: 11.4, y: 20.2 }
export const PINE_BRIDGE = { x1: 29.4, y1: 20.2, x2: 35.6, y2: 20.2, half: 0.55 }
export const PINE_CHEST = { x: 42.4, y: 17.8 }
export const PINE_RETURN = { x: 15.2, y: 20.4 }
export const PINE_LODGE = { x: 21.6, y: 11.2 }
export const PINE_LODGE_PORCH = { x: 21.6, y: 13.15 }
export const PINE_CAMP = { x: 19.2, y: 28.1 }
export const PINE_CAMP_STAND = { x: 19.2, y: 29.55 }

function coast(angle: number): { x: number; y: number } {
  let scale = 1
  scale += Math.sin(angle * 2 + 0.7) * 0.04
  scale += Math.sin(angle * 3 + 1.6) * 0.025
  scale += Math.sin(angle * 5 + 0.3) * 0.015
  const rx = 22.4 * scale
  const ry = 13.2 * scale
  let x = CX + Math.cos(angle) * rx
  let y = CY + Math.sin(angle) * ry
  const north = Math.max(0, Math.cos(angle + 1.4))
  y -= north * 1.6
  const east = Math.max(0, Math.cos(angle))
  x += east * 1.1
  return { x, y }
}

function outline(): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = []
  for (let i = 0; i < 72; i++) pts.push(coast((i / 72) * Math.PI * 2))
  return pts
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

export function buildPinecrest(bridgeOpen: boolean): OverMap {
  const island = outline()
  const creek: Pond = { cx: 32.5, cy: 20.2, rx: 1.7, ry: 1.7, salt: 0.8 }
  const left: { x: number; y: number }[] = []
  const right: { x: number; y: number }[] = []
  for (let i = 0; i < 18; i++) {
    const y = 6.2 + i * 1.55
    const x = 32.5 + Math.sin(i * 0.48) * 1.15 + Math.sin(i * 0.19) * 0.35
    const half = 1.25 + Math.sin(i * 0.7) * 0.18
    left.push({ x: x - half, y })
    right.push({ x: x + half, y })
  }
  creek.outline = [...left, ...right.reverse()]
  fitPondReach(creek)
  const ponds = [creek]
  const roads: Road[] = [
    { points: [{ x: 12.2, y: 20.2 }, { x: 16.4, y: 20.6 }, { x: 22.2, y: 19.6 }, { x: 27.6, y: 20.2 }, { x: PINE_BRIDGE.x1, y: PINE_BRIDGE.y1 }], half: 0.55, kind: 'path', salt: 0.4, bridge: false },
    { points: [{ x: PINE_BRIDGE.x2, y: PINE_BRIDGE.y2 }, { x: 37.4, y: 20.2 }, { x: 38.6, y: 19.2 }, { x: 41.2, y: 18.4 }, { x: 42.6, y: 18.2 }], half: 0.55, kind: 'path', salt: 0.9, bridge: false },
    { points: [{ x: 21.8, y: 19.7 }, { x: 21.7, y: 16.6 }, { x: 21.6, y: 13.3 }], half: 0.48, kind: 'path', salt: 1.2, bridge: false },
    { points: [{ x: 19.6, y: 20.4 }, { x: 19.4, y: 24.2 }, { x: 19.2, y: 29.4 }], half: 0.48, kind: 'path', salt: 1.6, bridge: false },
  ]
  if (bridgeOpen) {
    roads.push({ points: [{ x: PINE_BRIDGE.x1, y: PINE_BRIDGE.y1 }, { x: PINE_BRIDGE.x2, y: PINE_BRIDGE.y2 }], half: 0.5, kind: 'path', salt: 0.2, bridge: true })
  }
  const harbor = placeHarbor(island, 13.4, 20.2, -1)
  // One straight beach trail from the inland path into the pier mouth. No junction blob on the sand.
  roads[0] = {
    ...roads[0]!,
    points: [{ x: harbor.shore.x, y: harbor.shore.y }, { x: 16.4, y: harbor.shore.y }, { x: 22.2, y: 19.6 }, { x: 27.6, y: 20.2 }, { x: PINE_BRIDGE.x1, y: PINE_BRIDGE.y1 }],
  }
  roads.push(harbor.road)
  const bridges = bridgeOpen ? [{ ...PINE_BRIDGE }, harbor.bridge] : [harbor.bridge]
  alignBridgeApproaches(roads, bridges)
  const nearRoad = (x: number, y: number, gap: number) =>
    roads.some((road) => {
      const line = roadLine(road)
      for (let i = 0; i < line.length - 1; i++) {
        if (distSeg(line[i]!.x, line[i]!.y, line[i + 1]!.x, line[i + 1]!.y, x, y) < gap) return true
      }
      return false
    })
  const wet = (x: number, y: number, pad: number) =>
    ponds.some((pond) => {
      const poly = pondOutline(pond)
      return pointInPolygon(poly, x, y) || distanceToPolygon(poly, x, y) < pad
    })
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
  if (bridgeOpen) {
    for (let t = 0; t <= 1; t += 0.08) {
      const x = PINE_BRIDGE.x1 + (PINE_BRIDGE.x2 - PINE_BRIDGE.x1) * t
      const y = PINE_BRIDGE.y1
      for (let cy = Math.floor(y - 1); cy <= Math.ceil(y + 1); cy++) {
        for (let cx = Math.floor(x - 1); cx <= Math.ceil(x + 1); cx++) {
          if (cx < 0 || cy < 0 || cx >= W || cy >= H) continue
          if (Math.hypot(cx + 0.5 - x, cy + 0.5 - y) > 0.9) continue
          solid[at(cx, cy)] = false
          fluid[at(cx, cy)] = false
        }
      }
    }
  }
  const trees: OverMap['trees'] = []
  for (let y = 4; y < H - 4; y++) {
    for (let x = 4; x < W - 4; x++) {
      if (hash(x, y, 41) > 0.08) continue
      const px = x + 0.5
      const py = y + 0.5
      if (!pointInPolygon(island, px, py) || distanceToPolygon(island, px, py) < 1.6) continue
      if (wet(px, py, 1.4) || nearRoad(px, py, 1.5)) continue
      if (Math.hypot(px - PINE_CHEST.x, py - PINE_CHEST.y) < 2.2) continue
      if (Math.hypot(px - PINE_DOCK.x, py - PINE_DOCK.y) < 2.4) continue
      if (Math.hypot(px - PINE_LODGE.x, py - PINE_LODGE.y) < 2.6) continue
      if (Math.hypot(px - PINE_CAMP.x, py - PINE_CAMP.y) < 2.4) continue
      trees.push({ x, y, kind: 'pine', scale: 0.85 + hash(x, y, 7) * 0.3 })
      solid[at(x, y)] = true
    }
  }
  for (const spot of [PINE_SPAWN, PINE_RETURN, { x: 28.2, y: 20.2 }, { x: 37.2, y: 20.2 }, PINE_CHEST, PINE_LODGE_PORCH, PINE_CAMP_STAND]) {
    solid[at(Math.floor(spot.x), Math.floor(spot.y))] = false
  }
  for (let i = trees.length - 1; i >= 0; i--) {
    const tree = trees[i]!
    const nearMouth = bridges.some((bridge) => Math.hypot(tree.x + 0.5 - bridge.x1, tree.y + 0.5 - bridge.y1) < 2.45 || Math.hypot(tree.x + 0.5 - bridge.x2, tree.y + 0.5 - bridge.y2) < 2.45)
    if (!nearMouth) continue
    solid[at(tree.x, tree.y)] = false
    trees.splice(i, 1)
  }
  const blockAround = (spot: { x: number; y: number }, radius: number, keep: { x: number; y: number }) => {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (Math.hypot(x + 0.5 - spot.x, y + 0.5 - spot.y) > radius) continue
        if (Math.floor(keep.x) === x && Math.floor(keep.y) === y) continue
        solid[at(x, y)] = true
      }
    }
    solid[at(Math.floor(keep.x), Math.floor(keep.y))] = false
  }
  blockAround(PINE_LODGE, 1.15, PINE_LODGE_PORCH)
  blockAround(PINE_CAMP, 0.95, PINE_CAMP_STAND)
  const decor: OverMap['decor'] = []
  const banks = pondOutline(creek)
  for (let i = 0; i < banks.length; i += 2) {
    const p = banks[i]!
    if (Math.abs(p.y - PINE_BRIDGE.y1) < 2.3) continue
    if (distSeg(PINE_BRIDGE.x1, PINE_BRIDGE.y1, PINE_BRIDGE.x2, PINE_BRIDGE.y2, p.x, p.y) < 1.8) continue
    if (!pointInPolygon(island, p.x, p.y)) continue
    decor.push({ x: p.x - 0.4, y: p.y - 0.2, tile: i % 4 === 0 ? 30 : 31 })
  }
  const props: Prop[] = [
    { x: harbor.dock.x, y: harbor.dock.y, kind: 'sail', scale: 1 },
    { x: harbor.boat.x, y: harbor.boat.y, kind: 'boat', scale: 0.95 },
    { x: PINE_CHEST.x, y: PINE_CHEST.y, kind: 'chest', scale: 1 },
    { x: PINE_LODGE.x, y: PINE_LODGE.y, kind: 'lodge', scale: 1 },
    { x: PINE_CAMP.x, y: PINE_CAMP.y, kind: 'campfire', scale: 1 },
  ]
  const glints: OverMap['glints'] = []
  for (let i = 0; i < island.length; i += 4) {
    const p = island[i]!
    const n = island[(i + 1) % island.length]!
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
    bushes: [],
    houses: [],
    spots: [],
    coins: [],
    letters: [],
    spawn: { ...PINE_SPAWN },
    decor,
    water,
    signs: [],
    roads,
    ponds,
    clearings: [],
    fluid,
    glints,
    island,
    graph: { nodes: [], edges: [] },
    bridges,
    props,
    biomes: [
      { name: 'forest', minX: 4, maxX: 62, tint: 'rgba(40, 90, 60, 0)' },
      { name: 'meadow', minX: 8, maxX: 34, tint: 'rgba(120, 160, 80, 0)' },
    ],
  }
}
