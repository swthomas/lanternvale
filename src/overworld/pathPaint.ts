import { islandSprite, islandTexture, type IslandSpriteName, type IslandTextureName } from './islandArt.ts'
import { hash, insidePond, pointInPolygon, pondOutline, roadLine, type OverMap } from './map.ts'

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

function strokeRing(g: CanvasRenderingContext2D, ring: Pt[], X: XY, Y: XY): void {
  g.beginPath()
  ring.forEach((p, i) => (i === 0 ? g.moveTo(X(p.x), Y(p.y)) : g.lineTo(X(p.x), Y(p.y))))
  g.closePath()
}

/** One soft turquoise fringe around the island, instead of stacked colour bands. */
export function paintFeatheredCoast(g: CanvasRenderingContext2D, coast: Pt[], X: XY, Y: XY, tp: number): void {
  if (coast.length < 4) return
  const width = g.canvas.width
  const height = g.canvas.height
  const mask = document.createElement('canvas')
  mask.width = width
  mask.height = height
  const mg = mask.getContext('2d')
  if (!mg) return
  mg.fillStyle = '#ffffff'
  mg.fillRect(0, 0, width, height)
  mg.globalCompositeOperation = 'destination-out'
  strokeRing(mg, coast, X, Y)
  mg.fill()
  const soft = document.createElement('canvas')
  soft.width = width
  soft.height = height
  const sg = soft.getContext('2d')
  if (!sg) return
  sg.filter = `blur(${Math.max(8, tp * 1.35)}px)`
  sg.drawImage(mask, 0, 0)
  const fringe = document.createElement('canvas')
  fringe.width = width
  fringe.height = height
  const fg = fringe.getContext('2d')
  if (!fg) return
  fg.fillStyle = 'rgba(126, 206, 214, 0.9)'
  fg.fillRect(0, 0, width, height)
  fg.globalCompositeOperation = 'destination-in'
  fg.drawImage(soft, 0, 0)
  g.drawImage(fringe, 0, 0)
}

/** Wet sand inside the beach, and a thin foam line that follows the shore. */
export function softenShores(g: CanvasRenderingContext2D, map: OverMap, X: XY, Y: XY, tp: number): void {
  const coast = map.island
  if (coast.length < 4) return
  g.save()
  g.lineJoin = 'round'
  g.lineCap = 'round'
  g.filter = `blur(${Math.max(4, tp * 0.42)}px)`
  g.strokeStyle = 'rgba(168, 132, 86, 0.55)'
  g.lineWidth = tp * 0.85
  strokeRing(g, coast, X, Y)
  g.stroke()
  g.restore()
  g.save()
  g.lineJoin = 'round'
  g.lineCap = 'round'
  g.strokeStyle = 'rgba(255, 252, 246, 0.34)'
  g.lineWidth = Math.max(2.2, tp * 0.09)
  g.filter = `blur(${Math.max(1, tp * 0.08)}px)`
  strokeRing(g, coast, X, Y)
  g.stroke()
  g.filter = 'none'
  g.strokeStyle = 'rgba(255, 252, 246, 0.7)'
  g.lineWidth = Math.max(1.1, tp * 0.035)
  strokeRing(g, coast, X, Y)
  g.stroke()
  g.restore()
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
  const roads = map.roads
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

function inWater(map: OverMap, x: number, y: number): boolean {
  if (map.island.length > 0 && !pointInPolygon(map.island, x, y)) return true
  return map.ponds.some((pond) => pointInPolygon(pondOutline(pond), x, y))
}

/** Wooden decks only where there is water, plus a short post on each bank. */
export function paintWoodenBridges(g: CanvasRenderingContext2D, map: OverMap, X: XY, Y: XY, tp: number): void {
  const deck = islandTexture('bridge_deck')
  const end = islandTexture('bridge_end')
  if (!deck || !end) return
  for (const bridge of map.bridges) {
    const dx = bridge.x2 - bridge.x1
    const dy = bridge.y2 - bridge.y1
    const len = Math.hypot(dx, dy) || 1
    const ang = Math.atan2(dy, dx)
    let first = 1
    let last = 0
    for (let i = 0; i <= 48; i++) {
      const t = i / 48
      if (!inWater(map, bridge.x1 + dx * t, bridge.y1 + dy * t)) continue
      if (t < first) first = t
      if (t > last) last = t
    }
    if (last <= first) continue
    const span = len * tp
    const abut = 0.36 / len
    const t0 = Math.max(0, first - abut)
    const t1 = Math.min(1, last + abut)
    const x0 = (t0 - 0.5) * span
    const x1 = (t1 - 0.5) * span
    const deckH = (bridge.half * 2 + 0.42) * tp
    g.save()
    g.translate(X((bridge.x1 + bridge.x2) / 2), Y((bridge.y1 + bridge.y2) / 2))
    g.rotate(ang)
    const wx0 = (first - 0.5) * span
    const wx1 = (last - 0.5) * span
    const shade = g.createLinearGradient(0, deckH * 0.02, 0, deckH * 0.62)
    shade.addColorStop(0, 'rgba(24, 48, 64, 0)')
    shade.addColorStop(0.5, 'rgba(24, 48, 64, 0.2)')
    shade.addColorStop(1, 'rgba(24, 48, 64, 0)')
    g.fillStyle = shade
    g.beginPath()
    g.roundRect(wx0, -deckH * 0.22, Math.max(1, wx1 - wx0), deckH * 0.46, deckH * 0.18)
    g.fill()
    const unit = deckH * (deck.width / deck.height)
    for (let x = x0; x < x1 - 0.5; x += unit * 0.96) {
      const w = Math.min(unit, x1 - x)
      g.drawImage(deck, 0, 0, deck.width * (w / unit), deck.height, x, -deckH / 2, w, deckH)
    }
    const cap = Math.min(tp * 0.72, (x1 - x0) * 0.22)
    g.drawImage(end, x0 - cap * 0.15, -deckH / 2, cap, deckH)
    g.save()
    g.translate(x1 + cap * 0.15, 0)
    g.scale(-1, 1)
    g.drawImage(end, 0, -deckH / 2, cap, deckH)
    g.restore()
    g.restore()
  }
}

function centroid(poly: Pt[]): Pt {
  let x = 0
  let y = 0
  for (const p of poly) {
    x += p.x
    y += p.y
  }
  return { x: x / poly.length, y: y / poly.length }
}

function scaleAbout(poly: Pt[], c: Pt, scale: number): Pt[] {
  return poly.map((p) => ({ x: c.x + (p.x - c.x) * scale, y: c.y + (p.y - c.y) * scale }))
}

/** Feathered banks, then shallow and deep water. No hard sand rim. */
export function repaintPonds(
  g: CanvasRenderingContext2D,
  map: OverMap,
  X: XY,
  Y: XY,
  tp: number,
  sand: string | CanvasPattern,
  shallow: string | CanvasPattern,
  deep: string | CanvasPattern,
): void {
  for (const pond of map.ponds) {
    const shore = pondOutline(pond)
    const c = centroid(shore)
    g.save()
    g.filter = `blur(${Math.max(3, tp * 0.28)}px)`
    g.globalAlpha = 0.85
    fillPoly(g, scaleAbout(shore, c, 1.22), X, Y, sand)
    g.restore()
    fillPoly(g, shore, X, Y, shallow)
    fillPoly(g, scaleAbout(shore, c, 0.62), X, Y, deep)
    g.save()
    g.lineJoin = 'round'
    g.lineCap = 'round'
    g.strokeStyle = 'rgba(255, 252, 246, 0.4)'
    g.lineWidth = Math.max(1, tp * 0.04)
    g.filter = `blur(${Math.max(1, tp * 0.06)}px)`
    strokeRing(g, shore, X, Y)
    g.stroke()
    g.restore()
  }
}
