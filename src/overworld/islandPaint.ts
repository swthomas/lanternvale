import { islandTexture } from './islandArt.ts'
import { ISLAND_CX, ISLAND_CY } from './island.ts'
import { pondOutline, roadLine, type OverMap } from './map.ts'

/** Painted ground. Returns false when the textures are not loaded yet. */
export function paintTexturedIsland(
  g: CanvasRenderingContext2D,
  map: OverMap,
  tp: number,
  pad: number,
  theme: 'village' | 'grove',
): boolean {
  const grass = islandTexture('tex_grass')
  const sand = islandTexture('tex_sand')
  const shallow = islandTexture('tex_water_shallow')
  const deep = islandTexture('tex_water_deep')
  const planks = islandTexture('tex_planks')
  if (!grass || !sand || !shallow || !deep || !planks) return false

  const X = (x: number) => (x + pad) * tp
  const Y = (y: number) => (y + pad) * tp
  const pattern = (image: HTMLImageElement, tiles: number) => {
    const size = Math.max(8, Math.round(tp * tiles))
    const tile = document.createElement('canvas')
    tile.width = size
    tile.height = size
    const tg = tile.getContext('2d')
    if (!tg) return '#7cbe68'
    tg.imageSmoothingEnabled = true
    tg.drawImage(image, 0, 0, size, size)
    return g.createPattern(tile, 'repeat') ?? '#7cbe68'
  }
  const deepPat = pattern(deep, 6)
  const shallowPat = pattern(shallow, 5)
  const sandPat = pattern(sand, 5)
  const grassPat = pattern(grass, 4.5)
  const plankPat = pattern(planks, 1.35)

  const scalePoly = (poly: { x: number; y: number }[], scale: number) =>
    poly.map((p, i) => {
      const wobble = scale + Math.sin(i * 0.55 + 1.2) * 0.03
      return { x: ISLAND_CX + (p.x - ISLAND_CX) * wobble, y: ISLAND_CY + (p.y - ISLAND_CY) * wobble }
    })
  const trace = (poly: { x: number; y: number }[]) => {
    g.beginPath()
    poly.forEach((p, i) => (i === 0 ? g.moveTo(X(p.x), Y(p.y)) : g.lineTo(X(p.x), Y(p.y))))
    g.closePath()
  }
  const fill = (poly: { x: number; y: number }[], style: string | CanvasPattern) => {
    trace(poly)
    g.fillStyle = style
    g.fill()
  }

  g.fillStyle = deepPat
  g.fillRect(0, 0, g.canvas.width, g.canvas.height)
  const sea = g.createRadialGradient(X(ISLAND_CX), Y(ISLAND_CY), tp * 8, X(ISLAND_CX), Y(ISLAND_CY), Math.max(g.canvas.width, g.canvas.height) * 0.65)
  sea.addColorStop(0, 'rgba(46, 168, 196, 0.18)')
  sea.addColorStop(0.55, 'rgba(14, 90, 150, 0.12)')
  sea.addColorStop(1, 'rgba(6, 48, 110, 0.45)')
  g.fillStyle = sea
  g.fillRect(0, 0, g.canvas.width, g.canvas.height)
  const coast = smoothRing(map.island, 3)
  const band = document.createElement('canvas')
  band.width = g.canvas.width
  band.height = g.canvas.height
  const bg = band.getContext('2d')
  if (bg) {
    bg.imageSmoothingEnabled = true
    const rings = 28
    for (let i = rings; i >= 1; i--) {
      const t = i / rings
      const fade = (1 - t) * (1 - t)
      bg.globalAlpha = 0.05 + fade * 0.9
      bg.fillStyle = i % 2 === 0 ? shallowPat : 'rgba(110, 214, 226, 0.9)'
      bg.beginPath()
      offsetRing(coast, 0.15 + t * 3.4).forEach((p, index) => (index === 0 ? bg.moveTo(X(p.x), Y(p.y)) : bg.lineTo(X(p.x), Y(p.y))))
      bg.closePath()
      bg.fill()
    }
    bg.globalAlpha = 1
    bg.globalCompositeOperation = 'destination-out'
    bg.beginPath()
    coast.forEach((p, index) => (index === 0 ? bg.moveTo(X(p.x), Y(p.y)) : bg.lineTo(X(p.x), Y(p.y))))
    bg.closePath()
    bg.fill()
    g.drawImage(band, 0, 0)
  }
  fill(scalePoly(map.island, 1.05), sandPat)
  fill(map.island, sandPat)
  for (const bar of map.clearings) {
    g.save()
    g.translate(X(bar.cx), Y(bar.cy))
    g.rotate(bar.salt)
    g.fillStyle = sandPat
    g.beginPath()
    g.ellipse(0, 0, bar.rx * tp, bar.ry * tp, 0, 0, Math.PI * 2)
    g.fill()
    g.restore()
  }
  g.strokeStyle = 'rgba(176, 132, 78, 0.9)'
  g.lineWidth = Math.max(2, tp * 0.28)
  trace(map.island)
  g.stroke()
  const grassPoly = scalePoly(map.island, theme === 'grove' ? 0.84 : 0.8)
  fill(grassPoly, grassPat)
  g.strokeStyle = theme === 'grove' ? '#2f6a32' : '#3c7a38'
  g.lineWidth = Math.max(2, tp * 0.11)
  trace(grassPoly)
  g.stroke()
  g.strokeStyle = 'rgba(90, 120, 48, 0.35)'
  g.lineWidth = Math.max(1, tp * 0.05)
  trace(scalePoly(map.island, theme === 'grove' ? 0.9 : 0.88))
  g.stroke()

  for (const pond of map.ponds) {
    const shore = pondOutline(pond)
    fill(shore.map((p) => ({ x: pond.cx + (p.x - pond.cx) * 1.18, y: pond.cy + (p.y - pond.cy) * 1.18 })), sandPat)
    fill(shore, shallowPat)
    const inner = shore.map((p) => ({ x: pond.cx + (p.x - pond.cx) * 0.62, y: pond.cy + (p.y - pond.cy) * 0.62 }))
    fill(inner, deepPat)
    g.strokeStyle = 'rgba(186, 230, 214, 0.8)'
    g.lineWidth = Math.max(1.5, tp * 0.06)
    trace(shore)
    g.stroke()
  }

  const degree = new Map<string, number>()
  for (const edge of map.graph.edges) {
    degree.set(edge.a, (degree.get(edge.a) ?? 0) + 1)
    degree.set(edge.b, (degree.get(edge.b) ?? 0) + 1)
  }
  const nodeAt = (id: string) => map.graph.nodes.find((node) => node.id === id)
  const deck = 1.05
  const inDeck = (x: number, y: number) =>
    map.graph.nodes.some((node) => (degree.get(node.id) ?? 0) >= 3 && Math.hypot(x - node.x, y - node.y) < deck)

  for (let r = 0; r < map.roads.length; r++) {
    const road = map.roads[r]
    const line = roadLine(road)
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i]
      const b = line[i + 1]
      const mx = (a.x + b.x) / 2
      const my = (a.y + b.y) / 2
      if (inDeck(mx, my)) continue
      const dx = b.x - a.x
      const dy = b.y - a.y
      const len = Math.hypot(dx, dy)
      if (len < 0.015) continue
      const ang = Math.atan2(dy, dx)
      const half = (road.half + 0.06) * tp
      const span = len * tp + tp * 0.08
      g.save()
      g.translate(X(mx) + tp * 0.05, Y(my) + tp * 0.07)
      g.rotate(ang)
      g.fillStyle = 'rgba(70, 46, 24, 0.28)'
      g.fillRect(-span / 2, -half, span, half * 2)
      g.restore()
      g.save()
      g.translate(X(mx), Y(my))
      g.rotate(ang)
      g.fillStyle = road.bridge ? '#5c4030' : '#6b4a30'
      g.fillRect(-span / 2, -half - tp * 0.05, span, half * 2 + tp * 0.1)
      g.fillStyle = plankPat
      g.fillRect(-span / 2, -half + tp * 0.05, span, half * 2 - tp * 0.1)
      g.restore()
    }
  }

  for (const node of map.graph.nodes) {
    if ((degree.get(node.id) ?? 0) < 3) continue
    const radius = deck * tp
    const openings: number[] = []
    for (const edge of map.graph.edges) {
      const otherId = edge.a === node.id ? edge.b : edge.b === node.id ? edge.a : ''
      const other = otherId ? nodeAt(otherId) : undefined
      if (other) openings.push(Math.atan2(other.y - node.y, other.x - node.x))
    }
    g.save()
    g.translate(tp * 0.05, tp * 0.07)
    g.fillStyle = 'rgba(70, 46, 24, 0.28)'
    g.beginPath()
    g.ellipse(X(node.x), Y(node.y), radius, radius * 0.92, 0, 0, Math.PI * 2)
    g.fill()
    g.restore()
    g.save()
    g.beginPath()
    g.ellipse(X(node.x), Y(node.y), radius, radius * 0.92, 0, 0, Math.PI * 2)
    g.clip()
    g.fillStyle = plankPat
    g.fillRect(X(node.x) - radius, Y(node.y) - radius, radius * 2, radius * 2)
    g.restore()
    g.strokeStyle = '#6b4a30'
    g.lineWidth = Math.max(2, tp * 0.08)
    g.beginPath()
    let drawing = false
    for (let i = 0; i <= 48; i++) {
      const angle = (i / 48) * Math.PI * 2
      let open = false
      for (const mouth of openings) {
        let gap = Math.abs(angle - mouth)
        if (gap > Math.PI) gap = Math.PI * 2 - gap
        if (gap < 0.85) open = true
      }
      const px = X(node.x) + Math.cos(angle) * radius
      const py = Y(node.y) + Math.sin(angle) * radius * 0.92
      if (open) {
        drawing = false
        continue
      }
      if (!drawing) g.moveTo(px, py)
      else g.lineTo(px, py)
      drawing = true
    }
    g.stroke()
  }
  for (const node of map.graph.nodes) {
    if ((degree.get(node.id) ?? 0) !== 1) continue
    if (node.id === 'dock' || node.id === 'light' || node.id === 'tree') continue
    const edge = map.graph.edges.find((item) => item.a === node.id || item.b === node.id)
    const otherId = edge ? (edge.a === node.id ? edge.b : edge.a) : ''
    const other = otherId ? nodeAt(otherId) : undefined
    if (!other) continue
    const dx = node.x - other.x
    const dy = node.y - other.y
    const len = Math.hypot(dx, dy) || 1
    const ang = Math.atan2(dy, dx)
    for (let step = 0; step < 3; step++) {
      const along = 0.55 + step * 0.42
      g.save()
      g.translate(X(node.x + (dx / len) * along), Y(node.y + (dy / len) * along))
      g.rotate(ang)
      g.fillStyle = '#6b4a30'
      g.fillRect(-tp * 0.22, -tp * (0.55 - step * 0.08), tp * 0.44, tp * (1.1 - step * 0.16))
      g.fillStyle = plankPat
      g.fillRect(-tp * 0.16, -tp * (0.42 - step * 0.07), tp * 0.32, tp * (0.84 - step * 0.14))
      g.restore()
    }
  }
  return true
}

function smoothRing(poly: { x: number; y: number }[], passes: number): { x: number; y: number }[] {
  let cur = poly
  for (let pass = 0; pass < passes; pass++) {
    const next: { x: number; y: number }[] = []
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

function offsetRing(poly: { x: number; y: number }[], dist: number): { x: number; y: number }[] {
  return poly.map((point) => {
    const dx = point.x - ISLAND_CX
    const dy = point.y - ISLAND_CY
    const len = Math.hypot(dx, dy) || 1
    return { x: point.x + (dx / len) * dist, y: point.y + (dy / len) * dist }
  })
}
