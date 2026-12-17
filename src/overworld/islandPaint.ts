import { islandTexture } from './islandArt.ts'
import { ISLAND_CX, ISLAND_CY } from './island.ts'
import { pondOutline, type OverMap } from './map.ts'
import { featherGrassEdge, maskGrassFromDesert, paintBiomeGround, paintDirtRoads, paintWoodenBridges, repaintPonds, softenShores } from './pathPaint.ts'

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

  const phonics = (map.biomes?.length ?? 0) > 0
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
  const deepPat = pattern(deep, phonics ? 14 : 6)
  const shallowPat = pattern(shallow, phonics ? 12 : 5)
  const sandPat = pattern(sand, 5)
  const grassPat = pattern(grass, 4.5)

  const originX = phonics ? map.island.reduce((sum, p) => sum + p.x, 0) / Math.max(1, map.island.length) : ISLAND_CX
  const originY = phonics ? map.island.reduce((sum, p) => sum + p.y, 0) / Math.max(1, map.island.length) : ISLAND_CY
  const scalePoly = (poly: { x: number; y: number }[], scale: number) =>
    poly.map((p, i) => {
      const wobble = scale + Math.sin(i * 0.55 + 1.2) * 0.03
      return { x: originX + (p.x - originX) * wobble, y: originY + (p.y - originY) * wobble }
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
  const sea = g.createRadialGradient(X(originX), Y(originY), tp * 8, X(originX), Y(originY), Math.max(g.canvas.width, g.canvas.height) * 0.65)
  sea.addColorStop(0, 'rgba(46, 168, 196, 0.18)')
  sea.addColorStop(0.55, 'rgba(14, 90, 150, 0.12)')
  sea.addColorStop(1, 'rgba(6, 48, 110, 0.45)')
  g.fillStyle = sea
  g.fillRect(0, 0, g.canvas.width, g.canvas.height)
  if (phonics) {
    g.fillStyle = 'rgba(12, 98, 164, 0.82)'
    g.fillRect(0, 0, g.canvas.width, g.canvas.height)
  }
  const coast = smoothRing(map.island, 3)
  const band = document.createElement('canvas')
  band.width = g.canvas.width
  band.height = g.canvas.height
  const bg = band.getContext('2d')
  if (bg) {
    bg.imageSmoothingEnabled = true
    const rings = phonics ? 7 : 28
    for (let i = rings; i >= 1; i--) {
      const t = i / rings
      const fade = (1 - t) * (1 - t)
      bg.globalAlpha = phonics ? 0.16 + fade * 0.55 : 0.05 + fade * 0.9
      bg.fillStyle = !phonics && i % 2 === 0 ? shallowPat : phonics ? shallowPat : 'rgba(110, 214, 226, 0.9)'
      bg.beginPath()
      offsetRing(coast, (phonics ? 0.3 : 0.15) + t * (phonics ? 2.4 : 3.4), originX, originY).forEach((p, index) =>
        index === 0 ? bg.moveTo(X(p.x), Y(p.y)) : bg.lineTo(X(p.x), Y(p.y)),
      )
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
    if (phonics) continue
    g.save()
    g.translate(X(bar.cx), Y(bar.cy))
    g.rotate(bar.salt)
    g.fillStyle = sandPat
    g.beginPath()
    g.ellipse(0, 0, bar.rx * tp, bar.ry * tp, 0, 0, Math.PI * 2)
    g.fill()
    g.restore()
  }
  if (!phonics) {
    g.save()
    g.lineJoin = 'round'
    g.lineCap = 'round'
    for (let band = 4; band >= 1; band--) {
      g.strokeStyle = `rgba(196, 164, 112, ${0.08 + band * 0.05})`
      g.lineWidth = tp * (0.18 + band * 0.14)
      trace(map.island)
      g.stroke()
    }
    g.restore()
  }
  const grassPoly = scalePoly(map.island, theme === 'grove' ? 0.84 : 0.8)
  if (!phonics) {
    fill(grassPoly, grassPat)
    featherGrassEdge(g, grassPoly, X, Y, sandPat, tp)
  } else {
    const layer = document.createElement('canvas')
    layer.width = g.canvas.width
    layer.height = g.canvas.height
    const gg = layer.getContext('2d')
    const forest = map.biomes?.find((biome) => biome.name === 'forest')
    if (gg) {
      gg.imageSmoothingEnabled = true
      gg.beginPath()
      grassPoly.forEach((p, index) => (index === 0 ? gg.moveTo(X(p.x), Y(p.y)) : gg.lineTo(X(p.x), Y(p.y))))
      gg.closePath()
      gg.fillStyle = grassPat
      gg.fill()
      gg.globalCompositeOperation = 'destination-in'
      gg.save()
      maskGrassFromDesert(gg, map, X, Y, tp, (forest?.minX ?? 42) - 1)
      gg.restore()
      g.drawImage(layer, 0, 0)
    }
    g.save()
    trace(map.island)
    g.clip()
    for (const bar of map.clearings) {
      const dune = g.createRadialGradient(X(bar.cx), Y(bar.cy), tp * 0.15, X(bar.cx), Y(bar.cy), Math.max(bar.rx, bar.ry) * tp)
      dune.addColorStop(0, 'rgba(240, 206, 132, 0.62)')
      dune.addColorStop(0.6, 'rgba(206, 158, 86, 0.22)')
      dune.addColorStop(1, 'rgba(206, 158, 86, 0)')
      g.globalAlpha = 1
      g.fillStyle = dune
      g.beginPath()
      g.ellipse(X(bar.cx), Y(bar.cy), bar.rx * tp, bar.ry * tp, bar.salt, 0, Math.PI * 2)
      g.fill()
    }
    g.restore()
    g.globalAlpha = 1
  }
  if (!phonics) {
    g.save()
    for (let i = 0; i < 22; i++) {
      const ang = i * 1.7 + (theme === 'grove' ? 0.4 : 0)
      const rad = 4 + (i % 5) * 1.4
      g.globalAlpha = 0.08 + (i % 3) * 0.03
      g.fillStyle = i % 2 === 0 ? '#d8ef9a' : '#3f7a34'
      g.beginPath()
      g.ellipse(X(originX + Math.cos(ang) * rad), Y(originY + Math.sin(ang) * rad * 0.55), tp * (0.7 + (i % 4) * 0.25), tp * 0.45, ang, 0, Math.PI * 2)
      g.fill()
    }
    g.restore()
  }
  if (!phonics) {
    for (const biome of map.biomes ?? []) {
      g.save()
      trace(map.island)
      g.clip()
      g.fillStyle = biome.tint
      g.fillRect(X(biome.minX), 0, X(biome.maxX) - X(biome.minX), g.canvas.height)
      g.restore()
    }
  }
  if (phonics) paintBiomeGround(g, map, X, Y, tp)
  const warm = g.createRadialGradient(X(originX), Y(originY), tp * 3, X(originX), Y(originY), tp * 24)
  warm.addColorStop(0, 'rgba(255, 214, 150, 0.1)')
  warm.addColorStop(0.7, 'rgba(255, 214, 150, 0)')
  warm.addColorStop(1, 'rgba(36, 22, 10, 0.14)')
  g.fillStyle = warm
  g.fillRect(0, 0, g.canvas.width, g.canvas.height)
  if (!phonics) {
    const coastDots = map.island
    g.fillStyle = 'rgba(92, 70, 42, 0.45)'
    for (let i = 0; i < coastDots.length; i += 3) {
      const p = coastDots[i]
      g.beginPath()
      g.ellipse(X(p.x), Y(p.y), tp * 0.06, tp * 0.04, i, 0, Math.PI * 2)
      g.fill()
    }
  }
  for (const pond of map.ponds) {
    const shore = pondOutline(pond)
    fill(shore.map((p) => ({ x: pond.cx + (p.x - pond.cx) * 1.18, y: pond.cy + (p.y - pond.cy) * 1.18 })), sandPat)
    fill(shore, shallowPat)
    const inner = shore.map((p) => ({ x: pond.cx + (p.x - pond.cx) * 0.62, y: pond.cy + (p.y - pond.cy) * 0.62 }))
    fill(inner, deepPat)
  }

  softenShores(g, map, X, Y, tp)
  paintDirtRoads(g, map, X, Y, tp)
  repaintPonds(g, map, X, Y, sandPat, shallowPat, deepPat)
  paintWoodenBridges(g, map, X, Y, tp)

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

function offsetRing(poly: { x: number; y: number }[], dist: number, originX = ISLAND_CX, originY = ISLAND_CY): { x: number; y: number }[] {
  return poly.map((point) => {
    const dx = point.x - originX
    const dy = point.y - originY
    const len = Math.hypot(dx, dy) || 1
    return { x: point.x + (dx / len) * dist, y: point.y + (dy / len) * dist }
  })
}
