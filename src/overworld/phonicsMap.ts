import type { LetterSpot, OverMap, Pond } from './map.ts'
import { insidePond } from './map.ts'
import { soundRound } from './phonics.ts'

const W = 78
const H = 36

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

function outline(): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = []
  for (let i = 0; i < 72; i++) {
    const angle = (i / 72) * Math.PI * 2
    pts.push({ x: 38 + Math.cos(angle) * 32, y: 16 + Math.sin(angle) * 10 })
  }
  return pts
}

/** Desert on the west, forest on the east, joined by a bridge over a pond. */
export function buildPhonicsWorld(): OverMap {
  const island = outline()
  const pond: Pond = { cx: 38, cy: 16, rx: 3.1, ry: 2.4, salt: 0.4 }
  const bridge = { x1: 33.2, y1: 16, x2: 42.8, y2: 16, half: 0.55 }
  const at = (x: number, y: number) => y * W + x
  const solid = new Array<boolean>(W * H).fill(false)
  const fluid = new Array<boolean>(W * H).fill(false)
  const water: { x: number; y: number }[] = []
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const cx = x + 0.5
      const cy = y + 0.5
      const sea = !inPoly(island, cx, cy)
      const wet = insidePond(pond, cx, cy)
      if (sea || wet || x < 2 || y < 2 || x >= W - 2 || y >= H - 2) {
        solid[at(x, y)] = true
        if (sea || wet) {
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
    for (let t = 0; t <= 1; t += 0.5 / len) {
      const x = x1 + dx * t
      const y = y1 + dy * t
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
  carve(bridge.x1, bridge.y1, bridge.x2, bridge.y2)
  const sounds = soundRound()
  const desert: LetterSpot[] = sounds.map((letter, index) => ({
    letter,
    x: 12 + (index % 4) * 4,
    y: index < 4 ? 11 : 21,
    theme: 'rock',
    area: 'desert',
  }))
  const forestLetters = ['S', 'A', 'T', 'P', 'I', 'N', 'M']
  const forest: LetterSpot[] = forestLetters.map((letter, index) => ({
    letter,
    x: 48 + (index % 4) * 4,
    y: index < 4 ? 11 : 21,
    theme: 'stone',
    area: 'forest',
  }))
  for (const cell of [...desert, ...forest]) solid[at(cell.x, cell.y)] = false
  const trees: OverMap['trees'] = []
  for (let i = 0; i < 16; i++) {
    const x = 46 + (i % 8) * 3
    const y = i < 8 ? 8 : 24
    if (!inPoly(island, x + 0.5, y + 0.5)) continue
    if (forest.some((cell) => Math.hypot(cell.x - x, cell.y - y) < 2.2)) continue
    trees.push({ x, y, kind: 'leaf', scale: 1 })
  }
  for (let i = 0; i < 6; i++) {
    const x = 10 + i * 4
    const y = i % 2 === 0 ? 8 : 24
    if (!inPoly(island, x + 0.5, y + 0.5)) continue
    trees.push({ x, y, kind: 'palm', scale: 0.9 })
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
    letters: [...desert, ...forest],
    spawn: { x: 14, y: 16 },
    decor: [],
    water,
    signs: [],
    roads: [
      { points: [{ x: 12, y: 16 }, { x: 22, y: 16 }, { x: 33.2, y: 16 }], half: 0.5, kind: 'path', salt: 0.2 },
      { points: [{ x: 33.2, y: 16 }, { x: 38, y: 16 }, { x: 42.8, y: 16 }], half: 0.55, kind: 'path', salt: 0.4, bridge: true },
      { points: [{ x: 42.8, y: 16 }, { x: 54, y: 16 }, { x: 64, y: 16 }], half: 0.5, kind: 'path', salt: 0.6 },
    ],
    ponds: [pond],
    clearings: [],
    fluid,
    glints: [],
    island,
    graph: {
      nodes: [
        { id: 'desert', x: 12, y: 16 },
        { id: 'near', x: 33.2, y: 16 },
        { id: 'far', x: 42.8, y: 16 },
        { id: 'forest', x: 64, y: 16 },
      ],
      edges: [
        { a: 'desert', b: 'near', bridge: false },
        { a: 'near', b: 'far', bridge: true },
        { a: 'far', b: 'forest', bridge: false },
      ],
    },
    bridges: [bridge],
    props: [],
    biomes: [
      { name: 'desert', minX: 4, maxX: 34, tint: 'rgba(214, 170, 96, 0.38)' },
      { name: 'forest', minX: 42, maxX: 72, tint: 'rgba(64, 130, 72, 0.28)' },
    ],
  }
}
