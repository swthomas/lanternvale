import { islandSprite, islandTexture, type IslandSpriteName, type IslandTextureName } from './islandArt.ts'
import { hash, insidePond, pondOutline, roadLine, type OverMap } from './map.ts'

type Pt = { x: number; y: number }
type XY = (n: number) => number

const PATH_HALF = 0.5

function distSeg(ax: number, ay: number, bx: number, by: number, x: number, y: number): number {
  const dx = bx - ax
  const dy = by - ay
  const l2 = dx * dx + dy * dy || 1
  let t = ((x - ax) * dx + (y - ay) * dy) / l2
  if (t < 0) t = 0
  else if (t > 1) t = 1
  return Math.hypot(x - (ax + dx * t), y - (ay + dy * t))
}

function pattern(g: CanvasRenderingContext2D, image: HTMLImageElement, tiles: number, tp: number): CanvasPattern | string {
  const size = Math.max(48, Math.round(tp * tiles))
  const tile = document.createElement('canvas')
  tile.width = size
  tile.height = size
  const tg = tile.getContext('2d')
  if (!tg) return '#c4a06a'
  tg.imageSmoothingEnabled = true
  tg.drawImage(image, 0, 0, size, size)
  return g.createPattern(tile, 'repeat') ?? '#c4a06a'
}

function tracePoly(g: CanvasRenderingContext2D, poly: Pt[], X: XY, Y: XY): void {
  g.beginPath()
  poly.forEach((p, i) => (i === 0 ? g.moveTo(X(p.x), Y(p.y)) : g.lineTo(X(p.x), Y(p.y))))
  g.closePath()
}

function fillPoly(g: CanvasRenderingContext2D, poly: Pt[], X: XY, Y: XY, style: string | CanvasPattern): void {
  tracePoly(g, poly, X, Y)
  g.fillStyle = style
  g.fill()
}

/** A soft white mask, opaque on one side of a wavy line. */
function wavyMask(
  width: number,
  height: number,
  X: XY,
  Y: XY,
  edge: (t: number) => Pt,
  from: number,
  to: number,
  step: number,
  close: (g: CanvasRenderingContext2D) => void,
  blur: number,
): HTMLCanvasElement {
  const mask = document.createElement('canvas')
  mask.width = width
  mask.height = height
  const mg = mask.getContext('2d')
  if (!mg) return mask
  mg.fillStyle = '#ffffff'
  mg.beginPath()
  for (let t = from; t <= to; t += step) {
    const p = edge(t)
    if (t === from) mg.moveTo(X(p.x), Y(p.y))
    else mg.lineTo(X(p.x), Y(p.y))
  }
  close(mg)
  mg.fill()
  if (blur <= 0) return mask
  const soft = document.createElement('canvas')
  soft.width = width
  soft.height = height
  const sg = soft.getContext('2d')
  if (!sg) return mask
  sg.filter = `blur(${blur}px)`
  sg.drawImage(mask, 0, 0)
  return soft
}

/** Grass gives way to sand along a wavy line, not a straight cut. */
export function maskGrassFromDesert(ctx: CanvasRenderingContext2D, map: OverMap, X: XY, Y: XY, tp: number, seam: number): void {
  const soft = wavyMask(
    ctx.canvas.width,
    ctx.canvas.height,
    X,
    Y,
    (y) => ({
      x: seam + Math.sin(y * 0.46) * 3.4 + Math.sin(y * 0.15 + 0.8) * 1.5,
      y,
    }),
    -2,
    map.h + 2,
    0.28,
    (g) => {
      g.lineTo(ctx.canvas.width + 8, ctx.canvas.height + 8)
      g.lineTo(ctx.canvas.width + 8, -8)
      g.closePath()
    },
    tp * 1.15,
  )
  ctx.drawImage(soft, 0, 0)
}

/** Forest floor and meadow colour, feathered into the grass. */
export function paintBiomeGround(g: CanvasRenderingContext2D, map: OverMap, X: XY, Y: XY, tp: number): void {
  const forestTex = islandTexture('tex_forest')
  const forest = map.biomes?.find((biome) => biome.name === 'forest')
  const seam = forest?.minX ?? 42
  g.save()
  tracePoly(g, map.island, X, Y)
  g.clip()
  if (forestTex) {
    const layer = document.createElement('canvas')
    layer.width = g.canvas.width
    layer.height = g.canvas.height
    const lg = layer.getContext('2d')
    if (lg) {
      lg.fillStyle = pattern(lg, forestTex, 6.5, tp)
      lg.fillRect(0, 0, layer.width, layer.height)
      lg.globalCompositeOperation = 'destination-in'
      const mask = wavyMask(
        layer.width,
        layer.height,
        X,
        Y,
        (y) => ({
          x: seam + 1.2 + Math.sin(y * 0.41 + 1.4) * 2.8 + Math.sin(y * 0.12) * 1.2,
          y,
        }),
        -2,
        map.h + 2,
        0.28,
        (mg) => {
          mg.lineTo(layer.width + 8, layer.height + 8)
          mg.lineTo(layer.width + 8, -8)
          mg.closePath()
        },
        tp * 1.35,
      )
      lg.drawImage(mask, 0, 0)
      g.drawImage(layer, 0, 0)
    }
  }
  const meadow = document.createElement('canvas')
  meadow.width = g.canvas.width
  meadow.height = g.canvas.height
  const mg = meadow.getContext('2d')
  if (mg) {
    mg.fillStyle = 'rgba(190, 214, 122, 0.42)'
    mg.fillRect(0, 0, meadow.width, meadow.height)
    mg.globalCompositeOperation = 'destination-in'
    const mask = wavyMask(
      meadow.width,
      meadow.height,
      X,
      Y,
      (x) => ({
        x,
        y: 29.2 + Math.sin(x * 0.31) * 1.7 + Math.sin(x * 0.11 + 2) * 0.8,
      }),
      -2,
      map.w + 2,
      0.35,
      (cg) => {
        cg.lineTo(meadow.width + 8, meadow.height + 8)
        cg.lineTo(-8, meadow.height + 8)
        cg.closePath()
      },
      tp * 1.2,
    )
    mg.drawImage(mask, 0, 0)
    g.drawImage(meadow, 0, 0)
  }
  g.restore()
  scatterEdgeProps(g, map, X, Y, tp, seam)
}

/** Sand strokes along the grass edge so the village green does not end in a hard line. */
export function featherGrassEdge(g: CanvasRenderingContext2D, poly: Pt[], X: XY, Y: XY, sand: CanvasPattern | string, tp: number): void {
  g.save()
  g.lineJoin = 'round'
  g.lineCap = 'round'
  g.strokeStyle = sand
  for (const [width, alpha] of [
    [1.15, 0.22],
    [0.62, 0.38],
    [0.28, 0.5],
  ] as const) {
    g.globalAlpha = alpha
    g.lineWidth = tp * width
    tracePoly(g, poly, X, Y)
    g.stroke()
  }
  g.restore()
}

/** Wet sand and foam where land meets the sea or a pond. */
export function softenShores(g: CanvasRenderingContext2D, map: OverMap, X: XY, Y: XY, tp: number): void {
  const coast = map.island
  if (coast.length < 4) return
  g.save()
  g.lineJoin = 'round'
  g.lineCap = 'round'
  tracePoly(g, coast, X, Y)
  g.clip()
  for (const [width, alpha] of [
    [1.7, 0.16],
    [0.9, 0.28],
    [0.38, 0.4],
  ] as const) {
    g.globalAlpha = alpha
    g.strokeStyle = 'rgba(150, 116, 70, 1)'
    g.lineWidth = tp * width
    tracePoly(g, coast, X, Y)
    g.stroke()
  }
  g.restore()
  const foam = islandTexture('shore_foam')
  if (foam) {
    stampAlong(g, coast, true, X, Y, tp, foam, 1.8, 0.85, 0.9)
    for (const pond of map.ponds) {
      const shore = pondOutline(pond)
      stampAlong(g, shore, true, X, Y, tp, foam, 1.5, 0.7, 0.85)
    }
  }
}

function stampAlong(
  g: CanvasRenderingContext2D,
  ring: Pt[],
  closed: boolean,
  X: XY,
  Y: XY,
  tp: number,
  image: HTMLImageElement,
  every: number,
  tiles: number,
  alpha: number,
): void {
  let acc = 0
  const last = closed ? ring.length : ring.length - 1
  for (let i = 0; i < last; i++) {
    const a = ring[i]
    const b = ring[(i + 1) % ring.length]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len = Math.hypot(dx, dy) || 1
    const steps = Math.max(1, Math.ceil(len / 0.25))
    for (let s = 0; s < steps; s++) {
      acc += len / steps
      if (acc < every) continue
      acc = 0
      const t = s / steps
      const x = a.x + dx * t
      const y = a.y + dy * t
      const ang = Math.atan2(dy, dx)
      const w = tp * tiles * (0.85 + hash(i, s, 3) * 0.3)
      const h = w * (image.height / image.width)
      g.save()
      g.translate(X(x), Y(y))
      g.rotate(ang)
      g.globalAlpha = alpha
      g.drawImage(image, -w / 2, -h * 0.35, w, h)
      g.restore()
    }
  }
}

function nearPath(map: OverMap, x: number, y: number, gap: number): boolean {
  for (const road of map.roads) {
    const line = roadLine(road)
    for (let i = 0; i < line.length - 1; i++) {
      if (distSeg(line[i].x, line[i].y, line[i + 1].x, line[i + 1].y, x, y) < gap) return true
    }
  }
  for (const bridge of map.bridges) {
    if (distSeg(bridge.x1, bridge.y1, bridge.x2, bridge.y2, x, y) < bridge.half + gap) return true
  }
  return false
}

function blockedProp(map: OverMap, x: number, y: number): boolean {
  if (nearPath(map, x, y, 0.85)) return true
  if (map.ponds.some((pond) => insidePond(pond, x, y))) return true
  for (const letter of map.letters) {
    if (Math.hypot(letter.x + 0.5 - x, letter.y + 0.5 - y) < 1.35) return true
  }
  for (const house of map.houses) {
    if (x > house.x - 0.4 && x < house.x + 3.2 && y > house.y - 0.4 && y < house.y + 3.4) return true
  }
  for (const prop of map.props) {
    if (Math.hypot(prop.x - x, prop.y - y) < 1.8) return true
  }
  return false
}

function scatterEdgeProps(g: CanvasRenderingContext2D, map: OverMap, X: XY, Y: XY, tp: number, seam: number): void {
  const props: IslandSpriteName[] = ['rock_a', 'rock_b', 'rock_c', 'flowers', 'shrub']
  const bits = (['path_bit_0', 'path_bit_1', 'path_bit_2', 'path_bit_4', 'path_bit_6'] as IslandTextureName[])
    .map((name) => islandTexture(name))
    .filter((image): image is HTMLImageElement => !!image)
  const drop = (x: number, y: number, salt: number) => {
    if (blockedProp(map, x, y)) return
    const useBit = hash(salt, 2, 1) > 0.55 && bits.length
    g.save()
    g.translate(X(x), Y(y))
    g.rotate(hash(salt, 4, 2) * Math.PI)
    if (useBit) {
      const image = bits[Math.floor(hash(salt, 5, 3) * bits.length) % bits.length]
      const s = tp * (0.42 + hash(salt, 6, 4) * 0.28)
      g.drawImage(image, -s / 2, -s / 2, s, s * (image.height / image.width))
    } else {
      const name = props[Math.floor(hash(salt, 7, 5) * props.length) % props.length]
      const image = islandSprite(name)
      if (image) {
        const s = tp * (name === 'shrub' ? 0.7 : 0.55)
        g.drawImage(image, -s / 2, -s * 0.8, s, s * (image.height / Math.max(1, image.width)))
      }
    }
    g.restore()
  }
  const coast = map.island
  for (let i = 0; i < coast.length; i += 2) {
    if (hash(i, 11, 6) < 0.45) continue
    const p = coast[i]
    const n = coast[(i + 1) % coast.length]
    const inward = 0.55 + hash(i, 12, 7) * 0.7
    const dx = p.x - n.x
    const dy = p.y - n.y
    drop(p.x - dy * 0.15 * inward, p.y + dx * 0.15 * inward, i + 20)
  }
  for (let y = 4; y < map.h - 2; y += 1.7) {
    const x = seam + Math.sin(y * 0.46) * 3.2
    if (hash(Math.round(y * 10), 15, 8) < 0.4) continue
    drop(x, y, Math.round(y * 10))
  }
}

function dirtImage(): HTMLImageElement | null {
  return islandTexture('tex_dirt') ?? islandTexture('tex_planks')
}

/** Worn dirt paths. Bridge edges are left bare so the deck can cross the water. */
export function paintDirtRoads(g: CanvasRenderingContext2D, map: OverMap, X: XY, Y: XY, tp: number): void {
  const image = dirtImage()
  if (!image) return
  const fill = pattern(g, image, 7, tp)
  const roads = map.roads.filter((road) => !road.bridge)
  g.save()
  tracePoly(g, map.island, X, Y)
  g.clip()
  g.lineCap = 'butt'
  g.lineJoin = 'round'
  g.strokeStyle = fill
  g.fillStyle = fill
  for (const [extra, alpha] of [
    [0.46, 0.28],
    [0.24, 0.55],
    [0.08, 0.85],
    [0, 1],
  ] as const) {
    g.globalAlpha = alpha
    g.lineWidth = (PATH_HALF * 2 + extra) * tp
    for (const road of roads) {
      const line = roadLine(road)
      if (line.length < 2) continue
      g.beginPath()
      line.forEach((p, i) => (i === 0 ? g.moveTo(X(p.x), Y(p.y)) : g.lineTo(X(p.x), Y(p.y))))
      g.stroke()
    }
  }
  g.globalAlpha = 1
  const degree = new Map<string, number>()
  for (const edge of map.graph.edges) {
    if (edge.bridge) continue
    degree.set(edge.a, (degree.get(edge.a) ?? 0) + 1)
    degree.set(edge.b, (degree.get(edge.b) ?? 0) + 1)
  }
  for (const node of map.graph.nodes) {
    if ((degree.get(node.id) ?? 0) < 2) continue
    if (map.ponds.some((pond) => insidePond(pond, node.x, node.y))) continue
    g.beginPath()
    g.arc(X(node.x), Y(node.y), PATH_HALF * tp, 0, Math.PI * 2)
    g.fill()
  }
  g.restore()
  const bits = (['path_bit_0', 'path_bit_1', 'path_bit_3', 'path_bit_4', 'path_bit_5', 'path_bit_7'] as IslandTextureName[])
    .map((name) => islandTexture(name))
    .filter((bit): bit is HTMLImageElement => !!bit)
  if (!bits.length) return
  for (const road of roads) {
    const line = roadLine(road)
    let acc = 0
    for (let i = 1; i < line.length; i++) {
      const dx = line[i].x - line[i - 1].x
      const dy = line[i].y - line[i - 1].y
      const len = Math.hypot(dx, dy) || 1
      acc += len
      if (acc < 0.85) continue
      acc = 0
      const side = i % 2 === 0 ? 1 : -1
      const nx = (-dy / len) * side
      const ny = (dx / len) * side
      const x = line[i].x + nx * (PATH_HALF + 0.22)
      const y = line[i].y + ny * (PATH_HALF + 0.22)
      if (map.ponds.some((pond) => insidePond(pond, x, y))) continue
      if (map.bridges.some((bridge) => distSeg(bridge.x1, bridge.y1, bridge.x2, bridge.y2, x, y) < 1.1)) continue
      const bit = bits[i % bits.length]
      const s = tp * (0.34 + hash(i, road.salt * 10, 2) * 0.16)
      g.save()
      g.translate(X(x), Y(y))
      g.rotate(hash(i, 3, 4) * Math.PI)
      g.drawImage(bit, -s / 2, -s / 2, s, s * (bit.height / bit.width))
      g.restore()
    }
  }
}

/** Wooden plank decks, with rails, a water shadow, and a post at each bank. */
export function paintWoodenBridges(g: CanvasRenderingContext2D, map: OverMap, X: XY, Y: XY, tp: number): void {
  const deck = islandTexture('bridge_deck')
  const end = islandTexture('bridge_end')
  const shadow = islandTexture('bridge_shadow')
  if (!deck || !end) return
  for (const bridge of map.bridges) {
    const dx = bridge.x2 - bridge.x1
    const dy = bridge.y2 - bridge.y1
    const len = Math.hypot(dx, dy) || 1
    const ang = Math.atan2(dy, dx)
    const deckH = (bridge.half * 2 + 0.42) * tp
    const span = (len + 0.9) * tp
    g.save()
    g.translate(X((bridge.x1 + bridge.x2) / 2), Y((bridge.y1 + bridge.y2) / 2))
    g.rotate(ang)
    if (shadow) {
      g.globalAlpha = 0.85
      g.drawImage(shadow, -span / 2, deckH * 0.22, span * 1.04, deckH * 0.7)
      g.globalAlpha = 1
    }
    const unit = deckH * (deck.width / deck.height)
    for (let x = -span / 2; x < span / 2 - 0.5; x += unit * 0.96) {
      const w = Math.min(unit, span / 2 - x)
      g.drawImage(deck, 0, 0, deck.width * (w / unit), deck.height, x, -deckH / 2, w, deckH)
    }
    const endW = deckH * (end.width / end.height)
    g.drawImage(end, -span / 2 - endW * 0.42, -deckH / 2, endW, deckH)
    g.save()
    g.translate(span / 2 + endW * 0.42, 0)
    g.scale(-1, 1)
    g.drawImage(end, 0, -deckH / 2, endW, deckH)
    g.restore()
    g.restore()
  }
}

/** Paint the ponds again so a path can never show on the water. */
export function repaintPonds(
  g: CanvasRenderingContext2D,
  map: OverMap,
  X: XY,
  Y: XY,
  sand: string | CanvasPattern,
  shallow: string | CanvasPattern,
  deep: string | CanvasPattern,
): void {
  for (const pond of map.ponds) {
    const shore = pondOutline(pond)
    fillPoly(
      g,
      shore.map((p) => ({ x: pond.cx + (p.x - pond.cx) * 1.18, y: pond.cy + (p.y - pond.cy) * 1.18 })),
      X,
      Y,
      sand,
    )
    fillPoly(g, shore, X, Y, shallow)
    fillPoly(
      g,
      shore.map((p) => ({ x: pond.cx + (p.x - pond.cx) * 0.62, y: pond.cy + (p.y - pond.cy) * 0.62 })),
      X,
      Y,
      deep,
    )
  }
}
