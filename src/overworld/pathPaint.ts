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
export function paintBiomeGround(g: CanvasRenderingContext2D, map: OverMap, X: XY, Y: XY, tp: number, grass?: Pt[]): void {
  const forestTex = islandTexture('tex_forest')
  const forest = map.biomes?.find((biome) => biome.name === 'forest')
  const seam = forest?.minX ?? 42
  g.save()
  tracePoly(g, grass && grass.length > 3 ? grass : map.island, X, Y)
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

/** One sea colour for the baked map and the overview letterbox. */
export const SEA_COLOR = '#156a9e'

function chaikinClosed(poly: Pt[], passes: number): Pt[] {
  let cur = poly
  for (let pass = 0; pass < passes; pass++) {
    const next: Pt[] = []
    for (let i = 0; i < cur.length; i++) {
      const a = cur[i]
      const b = cur[(i + 1) % cur.length]
      next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 })
      next.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 })
    }
    cur = next
  }
  return cur
}

function catmull1(a: number, b: number, c: number, d: number, t: number): number {
  const t2 = t * t
  const t3 = t2 * t
  return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
}

function catmullClosed(poly: Pt[], per: number): Pt[] {
  const n = poly.length
  const out: Pt[] = []
  for (let i = 0; i < n; i++) {
    const p0 = poly[(i - 1 + n) % n]
    const p1 = poly[i]
    const p2 = poly[(i + 1) % n]
    const p3 = poly[(i + 2) % n]
    for (let s = 0; s < per; s++) {
      const t = s / per
      out.push({ x: catmull1(p0.x, p1.x, p2.x, p3.x, t), y: catmull1(p0.y, p1.y, p2.y, p3.y, t) })
    }
  }
  return out
}

function smoothNoise(i: number, period: number, salt: number): number {
  const x = i / Math.max(0.001, period)
  const i0 = Math.floor(x)
  const f = x - i0
  const u = f * f * (3 - 2 * f)
  return hash(i0, salt, 1) * (1 - u) + hash(i0 + 1, salt, 1) * u
}

function signedArea(poly: Pt[]): number {
  let area = 0
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]
    const q = poly[(i + 1) % poly.length]
    if (!p || !q) continue
    area += p.x * q.y - q.x * p.y
  }
  return area
}

/** Outward normals from the winding, so a bend does not push the edge into the sea. */
function shift(poly: Pt[], dist: (i: number, n: number) => number): Pt[] {
  const n = poly.length
  const ccw = signedArea(poly) > 0
  return poly.map((p, i) => {
    const prev = poly[(i - 1 + n) % n]
    const next = poly[(i + 1) % n]
    if (!p || !prev || !next) return p ?? { x: 0, y: 0 }
    const dx = next.x - prev.x
    const dy = next.y - prev.y
    let nx = ccw ? dy : -dy
    let ny = ccw ? -dx : dx
    const len = Math.hypot(nx, ny) || 1
    nx /= len
    ny /= len
    const d = dist(i, n)
    return { x: p.x + nx * d, y: p.y + ny * d }
  })
}

/** Smooth the outline, then displace it with a few octaves so no run stays straight. */
export function organicShore(poly: Pt[], amp = 1): Pt[] {
  if (poly.length < 4) return poly.slice()
  const smooth = catmullClosed(chaikinClosed(poly, 2), 2)
  return shift(smooth, (i) => {
    const wave = Math.sin(i * 0.31) * 0.55 + Math.sin(i * 0.13 + 1.1) * 0.85
    const fine = (smoothNoise(i, 6, 13) - 0.5) * 0.28
    return (wave * 0.5 + fine) * amp
  })
}

/** Sand between grass and the sea. About 0.6 of the hero's width, and never less. */
const MIN_BEACH = 0.85

/** Grass edge inset along the shore normal, so the beach stays in front of the water. */
export function grassSeam(coast: Pt[]): Pt[] {
  return shift(coast, (i, n) => {
    const broad = (smoothNoise(i, Math.max(24, n / 6), 21) - 0.28) * 0.7
    const mid = (smoothNoise(i, 20, 29) - 0.5) * 0.28
    return -(MIN_BEACH + 0.55 + Math.max(0, 0.1 + broad + mid))
  })
}

/** Cut a sand beach of at least MIN_BEACH out of whatever was just drawn. */
export function keepSandBeach(g: CanvasRenderingContext2D, coast: Pt[], X: XY, Y: XY, tp: number): void {
  if (coast.length < 4) return
  const radius = 1.05 * tp
  g.save()
  g.globalCompositeOperation = 'destination-in'
  g.fillStyle = '#fff'
  tracePoly(g, coast, X, Y)
  g.fill()
  g.globalCompositeOperation = 'destination-out'
  g.fillStyle = '#000'
  for (const p of coast) {
    g.beginPath()
    g.arc(X(p.x), Y(p.y), radius, 0, Math.PI * 2)
    g.fill()
  }
  g.restore()
}

/** A gentle organic pond outline. Smaller wobble than the island coast. */
export function pondShore(outline: Pt[], salt: number): Pt[] {
  if (outline.length < 4) return outline.slice()
  const smooth = catmullClosed(chaikinClosed(outline, 2), 1)
  return shift(smooth, (i, n) => {
    const turn = (i / n) * Math.PI * 2
    return Math.sin(turn * 3 + salt) * 0.11 + Math.sin(turn * 5 + salt * 1.7) * 0.05
  })
}

function blurOnto(g: CanvasRenderingContext2D, draw: (lg: CanvasRenderingContext2D) => void, radius: number): void {
  const layer = document.createElement('canvas')
  layer.width = g.canvas.width
  layer.height = g.canvas.height
  const lg = layer.getContext('2d')
  if (!lg) return
  draw(lg)
  const soft = document.createElement('canvas')
  soft.width = layer.width
  soft.height = layer.height
  const sg = soft.getContext('2d')
  if (!sg) return
  sg.filter = `blur(${Math.max(2, radius)}px)`
  sg.drawImage(layer, 0, 0)
  g.drawImage(soft, 0, 0)
}

/** Push each vertex along the outward normal by a noisy amount, so the seam is not a smooth curve. */
export function breakEdge(poly: Pt[], amp: number, salt: number): Pt[] {
  const c = centroid(poly)
  return poly.map((p, i) => {
    const dx = p.x - c.x
    const dy = p.y - c.y
    const len = Math.hypot(dx, dy) || 1
    const n = (hash(i, salt, 2) - 0.45) * amp + Math.sin(i * 0.47 + salt) * amp * 0.4
    return { x: p.x + (dx / len) * n, y: p.y + (dy / len) * n }
  })
}

function ringBetween(g: CanvasRenderingContext2D, inner: Pt[], outer: Pt[], X: XY, Y: XY, style: string | CanvasPattern): void {
  g.beginPath()
  inner.forEach((p, i) => (i === 0 ? g.moveTo(X(p.x), Y(p.y)) : g.lineTo(X(p.x), Y(p.y))))
  for (let i = outer.length - 1; i >= 0; i--) g.lineTo(X(outer[i].x), Y(outer[i].y))
  g.closePath()
  g.fillStyle = style
  g.fill()
}

/** A darker grass rim. The wide sand blur used to hide the seam; tufts do that job now. */
export function featherGrassEdge(g: CanvasRenderingContext2D, poly: Pt[], X: XY, Y: XY, sand: CanvasPattern | string, tp: number): void {
  void sand
  g.save()
  g.lineJoin = 'round'
  g.lineCap = 'round'
  g.strokeStyle = 'rgba(42, 102, 46, 0.55)'
  g.lineWidth = Math.max(2, tp * 0.12)
  tracePoly(g, poly, X, Y)
  g.stroke()
  g.restore()
}

function traceRing(g: CanvasRenderingContext2D, poly: Pt[], X: XY, Y: XY): void {
  g.beginPath()
  poly.forEach((p, i) => (i === 0 ? g.moveTo(X(p.x), Y(p.y)) : g.lineTo(X(p.x), Y(p.y))))
  g.closePath()
}

/** Turquoise over sand next to the beach, fading into the sea. No stamped bubbles. */
export function paintFeatheredCoast(g: CanvasRenderingContext2D, coast: Pt[], X: XY, Y: XY, tp: number, sand: string | CanvasPattern): void {
  if (coast.length < 4) return
  const lip = shift(coast, (i) => 0.12 + (smoothNoise(i, 28, 4) - 0.45) * 0.16)
  const mid = shift(coast, (i) => 0.42 + (smoothNoise(i, 18, 6) - 0.35) * 0.36)
  const far = shift(coast, (i) => 0.62 + (smoothNoise(i, 22, 9) - 0.4) * 0.28)
  blurOnto(
    g,
    (lg) => {
      lg.globalAlpha = 0.8
      ringBetween(lg, coast, lip, X, Y, sand)
      ringBetween(lg, lip, mid, X, Y, 'rgba(150, 214, 196, 0.72)')
      ringBetween(lg, mid, far, X, Y, 'rgba(36, 132, 176, 0.4)')
      lg.globalCompositeOperation = 'destination-out'
      lg.globalAlpha = 1
      traceRing(lg, shift(coast, () => -0.08), X, Y)
      lg.fill()
    },
    tp * 0.42,
  )
}

/** A damp, uneven band of sand just inside the beach. Foam is drawn later, animated. */
export function softenShores(g: CanvasRenderingContext2D, map: OverMap, X: XY, Y: XY, tp: number): void {
  void tp
  const coast = organicShore(map.island)
  if (coast.length < 4) return
  const damp = shift(coast, (i, n) => -(0.18 + (smoothNoise(i, n / 5, 12) - 0.4) * 0.28))
  g.save()
  g.globalAlpha = 0.48
  ringBetween(g, damp, coast, X, Y, 'rgba(186, 148, 92, 1)')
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
  g.globalAlpha = 1
  g.lineWidth = PATH_HALF * 1.7 * tp
  for (const road of roads) {
    const line = roadLine(road)
    if (line.length < 2) continue
    g.beginPath()
    line.forEach((p, i) => (i === 0 ? g.moveTo(X(p.x), Y(p.y)) : g.lineTo(X(p.x), Y(p.y))))
    g.stroke()
    for (let i = 1; i < line.length; i += 2) {
      if (hash(i, road.salt * 20, 7) < 0.35) continue
      const prev = line[i - 1]
      const dx = line[i].x - prev.x
      const dy = line[i].y - prev.y
      const len = Math.hypot(dx, dy) || 1
      const side = hash(i, 3, 8) > 0.5 ? 1 : -1
      const reach = PATH_HALF * (0.55 + hash(i, 4, 9) * 0.7)
      const x = line[i].x + (-dy / len) * side * reach
      const y = line[i].y + (dx / len) * side * reach
      g.globalAlpha = 0.75
      g.beginPath()
      g.ellipse(X(x), Y(y), tp * (0.1 + hash(i, 5, 1) * 0.16), tp * (0.07 + hash(i, 6, 2) * 0.08), i, 0, Math.PI * 2)
      g.fill()
    }
  }
  g.globalAlpha = 1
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

function paintReed(g: CanvasRenderingContext2D, x: number, y: number, tp: number, salt: number): void {
  g.save()
  g.translate(x, y)
  g.strokeStyle = '#2f6d3c'
  g.fillStyle = '#3d8a4a'
  g.lineWidth = Math.max(1, tp * 0.028)
  g.lineCap = 'round'
  for (let k = 0; k < 3; k++) {
    const lean = (k - 1) * tp * 0.07 + (hash(salt, k, 2) - 0.5) * tp * 0.04
    const h = tp * (0.38 + hash(salt, k, 3) * 0.22)
    g.beginPath()
    g.moveTo(0, 0)
    g.quadraticCurveTo(lean * 0.4, -h * 0.45, lean, -h)
    g.stroke()
    g.beginPath()
    g.ellipse(lean, -h, tp * 0.035, tp * 0.07, lean * 0.02, 0, Math.PI * 2)
    g.fill()
  }
  g.restore()
}

/** A narrow damp-sand ring, then a shallow rim and a deeper center. No blur halo. */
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
  void shallow
  void deep
  for (const pond of map.ponds) {
    const shore = pondShore(pondOutline(pond), pond.salt)
    const bank = shift(shore, (i, n) => 0.2 + (smoothNoise(i, Math.max(8, n / 4), pond.salt * 5 + 2) - 0.5) * 0.08)
    fillPoly(g, bank, X, Y, sand)
    g.save()
    g.globalAlpha = 0.45
    ringBetween(g, shore, bank, X, Y, 'rgba(150, 116, 72, 1)')
    g.restore()
    const c = centroid(shore)
    let maxR = 1
    for (const p of shore) maxR = Math.max(maxR, Math.hypot(X(p.x) - X(c.x), Y(p.y) - Y(c.y)))
    g.save()
    traceRing(g, shore, X, Y)
    g.clip()
    const grad = g.createRadialGradient(X(c.x), Y(c.y), maxR * 0.08, X(c.x), Y(c.y), maxR)
    grad.addColorStop(0, '#165e8c')
    grad.addColorStop(0.42, '#2a86ae')
    grad.addColorStop(0.78, '#6eb8ae')
    grad.addColorStop(1, '#c5d7a6')
    g.fillStyle = grad
    g.fillRect(0, 0, g.canvas.width, g.canvas.height)
    g.restore()
    if (pond.cx < 32 && pond.cy < 22) {
      const rock = islandSprite('rock_b')
      const spots = [0.4, 2.2, 4.1]
      spots.forEach((turn, index) => {
        const p = shore[Math.floor((turn / (Math.PI * 2)) * shore.length) % shore.length]
        if (!p) return
        if (index === 1 && rock) {
          const s = tp * 0.42
          g.drawImage(rock, X(p.x) - s / 2, Y(p.y) - s * 0.7, s, s * (rock.height / Math.max(1, rock.width)))
        } else {
          paintReed(g, X(p.x), Y(p.y), tp, pond.salt + index)
        }
      })
    }
  }
}

/** Grass blades, pebbles, shells, and flowers sitting on the seams. No creatures. */
export function paintSeamLife(g: CanvasRenderingContext2D, map: OverMap, grass: Pt[], X: XY, Y: XY, tp: number): void {
  const tufts = (['path_bit_0', 'path_bit_1', 'path_bit_2'] as IslandTextureName[])
    .map((name) => islandTexture(name))
    .filter((image): image is HTMLImageElement => !!image)
  const c = centroid(grass)
  const desertEdge = map.biomes?.find((biome) => biome.name === 'desert')?.maxX
  for (let i = 0; i < grass.length; i += 2) {
    if (hash(i, 14, 3) < 0.42) continue
    const p = grass[i]
    if (desertEdge != null && p.x < desertEdge - 1) continue
    const dx = p.x - c.x
    const dy = p.y - c.y
    const len = Math.hypot(dx, dy) || 1
    const d = -0.08 + hash(i, 15, 4) * 0.14
    const x = p.x + (dx / len) * d
    const y = p.y + (dy / len) * d
    if (blockedProp(map, x, y)) continue
    g.save()
    g.translate(X(x), Y(y))
    g.rotate(hash(i, 16, 5) * Math.PI)
    const tuft = tufts[i % Math.max(1, tufts.length)]
    if (tuft && hash(i, 17, 6) > 0.35) {
      const s = tp * (0.36 + hash(i, 18, 7) * 0.22)
      g.drawImage(tuft, -s / 2, -s * 0.7, s, s * (tuft.height / tuft.width))
    } else {
      const name: IslandSpriteName = hash(i, 19, 8) > 0.66 ? 'shell_scallop' : hash(i, 19, 8) > 0.33 ? 'flowers' : 'rock_a'
      const image = islandSprite(name)
      if (image) {
        const s = tp * 0.42
        g.drawImage(image, -s / 2, -s * 0.6, s, s * (image.height / Math.max(1, image.width)))
      }
    }
    g.restore()
  }
}

const foamCache = new WeakMap<OverMap, Pt[][]>()

function foamRings(map: OverMap): Pt[][] {
  const hit = foamCache.get(map)
  if (hit) return hit
  const rings = [organicShore(map.island), ...map.ponds.map((pond) => pondShore(pondOutline(pond), pond.salt))]
  foamCache.set(map, rings)
  return rings
}

/** Two broken foam lines, close to the sand, drifting slowly. */
export function drawAnimatedFoam(
  g: CanvasRenderingContext2D,
  map: OverMap,
  screenX: (x: number) => number,
  screenY: (y: number) => number,
  tilePx: number,
  time: number,
  view: { w: number; h: number },
): void {
  g.save()
  g.lineCap = 'round'
  g.lineWidth = Math.max(1.1, tilePx * 0.028)
  for (const ring of foamRings(map)) {
    if (ring.length < 8) continue
    const c = centroid(ring)
    const n = ring.length
    const pond = ring !== foamRings(map)[0]
    for (const band of [0.03, 0.11]) {
      for (let i = 0; i < n; i += 2) {
        const phase = hash(i, n, band * 10)
        if (pond) continue
        if ((phase + time * 0.08) % 1 > 0.18) continue
        const a = ring[i]
        const ax = screenX(a.x)
        const ay = screenY(a.y)
        if (ax < -24 || ay < -24 || ax > view.w + 24 || ay > view.h + 24) continue
        const prev = ring[(i - 1 + n) % n]
        const next = ring[(i + 1) % n]
        let nx = -(next.y - prev.y)
        let ny = next.x - prev.x
        const len = Math.hypot(nx, ny) || 1
        nx /= len
        ny /= len
        if (nx * (a.x - c.x) + ny * (a.y - c.y) < 0) {
          nx = -nx
          ny = -ny
        }
        const wob = band + Math.sin(time * 1.1 + i * 0.2) * 0.02
        const b = ring[Math.min(n - 1, i + 1)]
        g.globalAlpha = 0.35 + 0.3 * (0.5 + 0.5 * Math.sin(time * 1.4 + phase * 5))
        g.strokeStyle = 'rgba(255, 252, 246, 1)'
        g.beginPath()
        g.moveTo(screenX(a.x + nx * wob), screenY(a.y + ny * wob))
        g.lineTo(screenX(b.x + nx * wob), screenY(b.y + ny * wob))
        g.stroke()
      }
    }
  }
  g.restore()
}

/** Ragged tufts along the grass edge. Tongues stay on the sand and never reach the sea. */
export function paintSeamPatches(
  g: CanvasRenderingContext2D,
  map: OverMap,
  grass: Pt[],
  coast: Pt[],
  X: XY,
  Y: XY,
  tp: number,
  grassPat: string | CanvasPattern,
  sandPat: string | CanvasPattern,
): void {
  void coast
  void grassPat
  if (grass.length < 8) return
  const tufts = (['path_bit_0', 'path_bit_1', 'path_bit_2'] as IslandTextureName[])
    .map((name) => islandTexture(name))
    .filter((image): image is HTMLImageElement => !!image)
  const desertEdge = map.biomes?.find((biome) => biome.name === 'desert')?.maxX
  const c = centroid(grass)
  for (let i = 0; i < grass.length; i += 3) {
    const a = grass[i]
    if (!a) continue
    if (desertEdge != null && a.x < desertEdge - 1) continue
    const dx = a.x - c.x
    const dy = a.y - c.y
    const len = Math.hypot(dx, dy) || 1
    const ux = dx / len
    const uy = dy / len
    if (hash(i, 46, 9) < 0.4) {
      const bite = 0.1 + hash(i, 47, 1) * 0.14
      const side = (hash(i, 52, 3) - 0.5) * 0.2
      g.fillStyle = sandPat
      g.beginPath()
      g.moveTo(X(a.x + uy * 0.08), Y(a.y - ux * 0.08))
      g.lineTo(X(a.x - uy * 0.1), Y(a.y + ux * 0.1))
      g.lineTo(X(a.x - ux * bite + uy * side), Y(a.y - uy * bite - ux * side))
      g.closePath()
      g.fill()
    }
    const tuft = tufts[i % Math.max(1, tufts.length)]
    if (tuft && hash(i, 48, 2) > 0.08) {
      const along = 0.02 + hash(i, 49, 5) * 0.08
      g.save()
      g.translate(X(a.x + ux * along), Y(a.y + uy * along))
      g.rotate(hash(i, 50, 6) * Math.PI)
      const s = tp * (0.34 + hash(i, 51, 7) * 0.22)
      g.drawImage(tuft, -s / 2, -s * 0.8, s, s * (tuft.height / tuft.width))
      g.restore()
    }
  }
}
