import { islandTexture } from './islandArt.ts'
import { ISLAND_CX, ISLAND_CY } from './island.ts'
import { hash, pointInPolygon, type OverMap } from './map.ts'
import { beachInner, dampInner } from './beach.ts'
import { SEA_COLOR, maskGrassFromDesert, organicShore, paintBiomeGround, paintDirtRoads, paintFeatheredCoast, paintPathApproaches, paintSeamLife, paintSeamPatches, paintWoodenBridges, repaintPonds } from './pathPaint.ts'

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
  const grassPat = pattern(grass, 8)

  const originX = phonics ? map.island.reduce((sum, p) => sum + p.x, 0) / Math.max(1, map.island.length) : ISLAND_CX
  const originY = phonics ? map.island.reduce((sum, p) => sum + p.y, 0) / Math.max(1, map.island.length) : ISLAND_CY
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

  g.fillStyle = SEA_COLOR
  g.fillRect(0, 0, g.canvas.width, g.canvas.height)
  for (let i = 0; i < 160; i++) {
    g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0, 40, 70, 0.045)'
    g.fillRect((hash(i, 2, 1) * g.canvas.width) | 0, (hash(i, 3, 2) * g.canvas.height) | 0, 3, 2)
  }
  const coast = organicShore(map.island)
  paintFeatheredCoast(g, coast, X, Y, tp, sandPat)
  fill(coast, sandPat)
  for (const bar of map.clearings) {
    if (phonics) continue
    if (!pointInPolygon(map.island, bar.cx, bar.cy)) continue
    g.save()
    trace(coast)
    g.clip()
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
  const grassPoly = beachInner(coast)
  const damp = dampInner(coast)
  const desertEdge = map.biomes?.find((biome) => biome.name === 'desert')?.maxX
  g.save()
  g.fillStyle = 'rgba(168, 132, 78, 0.55)'
  for (let i = 0; i < coast.length; i++) {
    const a = coast[i]
    const b = coast[(i + 1) % coast.length]
    const ia = damp[i]
    const ib = damp[(i + 1) % damp.length]
    if (!a || !b || !ia || !ib) continue
    if (desertEdge != null && a.x < desertEdge - 1 && b.x < desertEdge - 1) continue
    g.beginPath()
    g.moveTo(X(a.x), Y(a.y))
    g.lineTo(X(b.x), Y(b.y))
    g.lineTo(X(ib.x), Y(ib.y))
    g.lineTo(X(ia.x), Y(ia.y))
    g.closePath()
    g.fill()
  }
  g.restore()
  {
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
      if (phonics) {
        gg.globalCompositeOperation = 'destination-in'
        gg.save()
        maskGrassFromDesert(gg, map, X, Y, tp, (forest?.minX ?? 42) - 1)
        gg.restore()
      }
      g.drawImage(layer, 0, 0)
    }
  }
  paintSeamLife(g, map, grassPoly, X, Y, tp)
  paintSeamPatches(g, map, grassPoly, coast, X, Y, tp, grassPat, sandPat)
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
  if (phonics) paintBiomeGround(g, map, X, Y, tp, grassPoly)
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
  paintDirtRoads(g, map, X, Y, tp)
  repaintPonds(g, map, X, Y, tp, sandPat, shallowPat, deepPat)
  paintPathApproaches(g, map, X, Y, tp)
  paintWoodenBridges(g, map, X, Y, tp)

  return true
}


