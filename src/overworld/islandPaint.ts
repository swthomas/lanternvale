import { islandTexture } from './islandArt.ts'
import { ISLAND_CX, ISLAND_CY } from './island.ts'
import { distanceToPolygon, pointInPolygon, pondOutline, roadLine, type OverMap } from './map.ts'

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
  const plankPat = pattern(planks, 1.35)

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
    g.save()
    g.strokeStyle = theme === 'grove' ? 'rgba(47, 106, 50, 0.35)' : 'rgba(60, 122, 56, 0.28)'
    g.lineWidth = Math.max(2, tp * 0.16)
    g.lineJoin = 'round'
    trace(grassPoly)
    g.stroke()
    g.restore()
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
      const x0 = X((forest?.minX ?? 42) - 8)
      const x1 = X((forest?.minX ?? 42) + 5)
      const fade = gg.createLinearGradient(x0, 0, x1, 0)
      fade.addColorStop(0, 'rgba(0,0,0,0)')
      fade.addColorStop(0.4, 'rgba(0,0,0,0.28)')
      fade.addColorStop(0.75, 'rgba(0,0,0,0.82)')
      fade.addColorStop(1, 'rgba(0,0,0,1)')
      gg.fillStyle = fade
      gg.fillRect(0, 0, layer.width, layer.height)
      g.drawImage(layer, 0, 0)
    }
    g.save()
    trace(map.island)
    g.clip()
    const seam = forest?.minX ?? 42
    for (let i = 0; i < 18; i++) {
      const y = 6 + i * 1.35
      const x = seam + Math.sin(i * 1.35) * 3.4
      g.globalAlpha = 0.42
      g.fillStyle = i % 2 === 0 ? grassPat : sandPat
      g.beginPath()
      g.ellipse(X(x), Y(y), tp * (1.5 + (i % 3) * 0.4), tp * 0.95, i * 0.15, 0, Math.PI * 2)
      g.fill()
    }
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
  if (phonics) {
    g.save()
    trace(map.island)
    g.clip()
    const wash = g.createLinearGradient(0, Y(28), 0, Y(34))
    wash.addColorStop(0, 'rgba(176, 206, 96, 0)')
    wash.addColorStop(1, 'rgba(176, 206, 96, 0.42)')
    g.fillStyle = wash
    g.fillRect(0, Y(28), g.canvas.width, g.canvas.height)
    g.restore()
  }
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

  const degree = new Map<string, number>()
  for (const edge of map.graph.edges) {
    degree.set(edge.a, (degree.get(edge.a) ?? 0) + 1)
    degree.set(edge.b, (degree.get(edge.b) ?? 0) + 1)
  }
  const halfW = 0.52
  const railPx = Math.max(2, tp * 0.07)
  const rail = '#6b4a30'
  type Pt = { x: number; y: number }
  const unit = (x: number, y: number) => {
    const len = Math.hypot(x, y) || 1
    return { x: x / len, y: y / len }
  }
  const sidesOf = (pts: Pt[]) => {
    const left: Pt[] = []
    const right: Pt[] = []
    for (let i = 0; i < pts.length; i++) {
      const prev = pts[Math.max(0, i - 1)]
      const next = pts[Math.min(pts.length - 1, i + 1)]
      let nx = -(next.y - prev.y)
      let ny = next.x - prev.x
      let nl = Math.hypot(nx, ny) || 1
      nx /= nl
      ny /= nl
      if (i > 0 && i < pts.length - 1) {
        const a = unit(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
        const b = unit(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y)
        const n1x = -a.y
        const n1y = a.x
        const n2x = -b.y
        const n2y = b.x
        nx = n1x + n2x
        ny = n1y + n2y
        nl = Math.hypot(nx, ny) || 1
        nx /= nl
        ny /= nl
        const dot = nx * n1x + ny * n1y
        const scale = Math.min(1.7, 1 / Math.max(0.5, dot))
        nx *= scale
        ny *= scale
      }
      left.push({ x: pts[i].x + nx * halfW, y: pts[i].y + ny * halfW })
      right.push({ x: pts[i].x - nx * halfW, y: pts[i].y - ny * halfW })
    }
    return { left, right }
  }
  const roadPolys = map.roads.map((road) => ({ road, line: roadLine(road), ...sidesOf(roadLine(road)) }))
  const fillQuad = (ctx: CanvasRenderingContext2D, l0: Pt, l1: Pt, r1: Pt, r0: Pt, style: string | CanvasPattern, ang: number, shift: Pt) => {
    const mx = (l0.x + l1.x + r0.x + r1.x) / 4 + shift.x
    const my = (l0.y + l1.y + r0.y + r1.y) / 4 + shift.y
    const span = Math.hypot(l1.x - l0.x, l1.y - l0.y) * tp + tp * 2
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(X(l0.x + shift.x), Y(l0.y + shift.y))
    ctx.lineTo(X(l1.x + shift.x), Y(l1.y + shift.y))
    ctx.lineTo(X(r1.x + shift.x), Y(r1.y + shift.y))
    ctx.lineTo(X(r0.x + shift.x), Y(r0.y + shift.y))
    ctx.closePath()
    ctx.clip()
    ctx.translate(X(mx), Y(my))
    ctx.rotate(ang)
    ctx.fillStyle = style
    ctx.fillRect(-span / 2, -halfW * tp * 2.2, span, halfW * tp * 4.4)
    ctx.restore()
  }
  const reach = 0.62
  const walkOut = (line: Pt[], atStart: boolean, dist: number) => {
    const seq = atStart ? line : [...line].reverse()
    let acc = 0
    for (let i = 1; i < seq.length; i++) {
      const step = Math.hypot(seq[i].x - seq[i - 1].x, seq[i].y - seq[i - 1].y)
      if (acc + step >= dist || i === seq.length - 1) {
        const t = step === 0 ? 0 : Math.min(1, Math.max(0, (dist - acc) / step))
        return {
          x: seq[i - 1].x + (seq[i].x - seq[i - 1].x) * t,
          y: seq[i - 1].y + (seq[i].y - seq[i - 1].y) * t,
          dir: unit(seq[i].x - seq[i - 1].x, seq[i].y - seq[i - 1].y),
        }
      }
      acc += step
    }
    return { x: seq[0].x, y: seq[0].y, dir: { x: 1, y: 0 } }
  }
  type Arm = { angle: number; left: Pt; right: Pt; leftTip: Pt; rightTip: Pt }
  const armsAt = (node: { id: string; x: number; y: number }): Arm[] => {
    const arms: Arm[] = []
    for (let e = 0; e < map.graph.edges.length; e++) {
      const edge = map.graph.edges[e]
      if (edge.a !== node.id && edge.b !== node.id) continue
      const poly = roadPolys[e]
      const line = poly.line
      const atStart = Math.hypot(line[0].x - node.x, line[0].y - node.y) <= Math.hypot(line[line.length - 1].x - node.x, line[line.length - 1].y - node.y)
      const hit = walkOut(line, atStart, reach)
      const lx = -hit.dir.y
      const ly = hit.dir.x
      const left = atStart ? poly.left[0] : poly.right[poly.right.length - 1]
      const right = atStart ? poly.right[0] : poly.left[poly.left.length - 1]
      arms.push({
        angle: Math.atan2(hit.dir.y, hit.dir.x),
        left,
        right,
        leftTip: { x: hit.x + lx * halfW, y: hit.y + ly * halfW },
        rightTip: { x: hit.x - lx * halfW, y: hit.y - ly * halfW },
      })
    }
    arms.sort((a, b) => a.angle - b.angle)
    return arms
  }
  const fillets: { node: { x: number; y: number }; p0: Pt; p1: Pt; ctrl: Pt; back0: Pt; back1: Pt }[] = []
  for (const node of map.graph.nodes) {
    if ((degree.get(node.id) ?? 0) < 2) continue
    const arms = armsAt(node)
    for (let i = 0; i < arms.length; i++) {
      const a0 = arms[i]
      const a1 = arms[(i + 1) % arms.length]
      let sweep = a1.angle - a0.angle
      if (sweep <= 0) sweep += Math.PI * 2
      if (sweep < 0.18 || sweep > Math.PI * 1.88) continue
      const mid = { x: (a0.leftTip.x + a1.rightTip.x) / 2, y: (a0.leftTip.y + a1.rightTip.y) / 2 }
      const out = unit(mid.x - node.x, mid.y - node.y)
      const bulge = Math.min(0.22, halfW * (sweep < 1.2 ? 0.7 : 0.28))
      fillets.push({
        node,
        p0: a0.leftTip,
        p1: a1.rightTip,
        ctrl: { x: mid.x + out.x * bulge, y: mid.y + out.y * bulge },
        back0: a0.left,
        back1: a1.right,
      })
    }
  }
  const paintFillets = (ctx: CanvasRenderingContext2D, style: string | CanvasPattern, shift: Pt) => {
    ctx.fillStyle = style
    for (const fillet of fillets) {
      ctx.beginPath()
      ctx.moveTo(X(fillet.p0.x + shift.x), Y(fillet.p0.y + shift.y))
      ctx.quadraticCurveTo(X(fillet.ctrl.x + shift.x), Y(fillet.ctrl.y + shift.y), X(fillet.p1.x + shift.x), Y(fillet.p1.y + shift.y))
      ctx.lineTo(X(fillet.back1.x + shift.x), Y(fillet.back1.y + shift.y))
      ctx.lineTo(X(fillet.back0.x + shift.x), Y(fillet.back0.y + shift.y))
      ctx.closePath()
      ctx.fill()
    }
  }
  const paintQuads = (ctx: CanvasRenderingContext2D, style: string | CanvasPattern, shift: Pt) => {
    for (const poly of roadPolys) {
      for (let i = 0; i < poly.line.length - 1; i++) {
        const dx = poly.line[i + 1].x - poly.line[i].x
        const dy = poly.line[i + 1].y - poly.line[i].y
        if (Math.hypot(dx, dy) < 0.015) continue
        fillQuad(ctx, poly.left[i], poly.left[i + 1], poly.right[i + 1], poly.right[i], style, Math.atan2(dy, dx), shift)
      }
    }
  }
  const shade = 'rgba(70, 46, 24, 0.28)'
  const drop = { x: 0.05, y: 0.07 }
  paintQuads(g, shade, drop)
  paintFillets(g, shade, drop)
  const smoothDeck = (ctx: CanvasRenderingContext2D, style: string | CanvasPattern) => {
    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = halfW * 2 * tp
    ctx.strokeStyle = style
    for (const poly of roadPolys) {
      if (poly.line.length < 2) continue
      ctx.beginPath()
      poly.line.forEach((point, index) => (index === 0 ? ctx.moveTo(X(point.x), Y(point.y)) : ctx.lineTo(X(point.x), Y(point.y))))
      ctx.stroke()
    }
    ctx.restore()
  }
  smoothDeck(g, plankPat)
  paintQuads(g, plankPat, { x: 0, y: 0 })
  paintFillets(g, plankPat, { x: 0, y: 0 })
  const mask = document.createElement('canvas')
  mask.width = g.canvas.width
  mask.height = g.canvas.height
  const mg = mask.getContext('2d')
  if (mg) {
    smoothDeck(mg, '#ffffff')
    paintQuads(mg, '#ffffff', { x: 0, y: 0 })
    paintFillets(mg, '#ffffff', { x: 0, y: 0 })
    const rad = Math.max(2, Math.round(railPx))
    const rim = document.createElement('canvas')
    rim.width = mask.width
    rim.height = mask.height
    const rg = rim.getContext('2d')
    if (rg) {
      rg.imageSmoothingEnabled = false
      for (let dy = -rad; dy <= rad; dy++) {
        for (let dx = -rad; dx <= rad; dx++) {
          if (dx * dx + dy * dy > rad * rad) continue
          rg.drawImage(mask, dx, dy)
        }
      }
      rg.globalCompositeOperation = 'destination-out'
      rg.drawImage(mask, 0, 0)
      rg.globalCompositeOperation = 'source-in'
      rg.fillStyle = rail
      rg.fillRect(0, 0, rim.width, rim.height)
      g.drawImage(rim, 0, 0)
    }
  }
  for (const node of map.graph.nodes) {
    if ((degree.get(node.id) ?? 0) !== 1) continue
    if (node.id === 'dock' || node.id === 'light' || node.id === 'tree') continue
    const edgeIndex = map.graph.edges.findIndex((item) => item.a === node.id || item.b === node.id)
    if (edgeIndex < 0) continue
    let line = roadPolys[edgeIndex].line
    const atStart = Math.hypot(line[0].x - node.x, line[0].y - node.y) < Math.hypot(line[line.length - 1].x - node.x, line[line.length - 1].y - node.y)
    if (atStart) line = [...line].reverse()
    const tail = line[line.length - 1]
    const prev = line[line.length - 2]
    if (!prev) continue
    const dir = unit(tail.x - prev.x, tail.y - prev.y)
    const ang = Math.atan2(dir.y, dir.x)
    let along = -0.06
    for (let step = 0; step < 14; step++) {
      const x = tail.x + dir.x * along
      const y = tail.y + dir.y * along
      const width = Math.max(0.3, halfW - step * 0.012)
      g.save()
      g.translate(X(x), Y(y))
      g.rotate(ang)
      g.fillStyle = plankPat
      g.fillRect(-tp * 0.24, -width * tp, tp * 0.48, width * 2 * tp)
      g.fillStyle = rail
      g.fillRect(-tp * 0.24, -width * tp, tp * 0.48, railPx)
      g.fillRect(-tp * 0.24, width * tp - railPx, tp * 0.48, railPx)
      g.restore()
      const shore = distanceToPolygon(map.island, x, y)
      if (step > 0 && (shore < 0.7 || !pointInPolygon(map.island, x, y))) break
      along += 0.36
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

function offsetRing(poly: { x: number; y: number }[], dist: number, originX = ISLAND_CX, originY = ISLAND_CY): { x: number; y: number }[] {
  return poly.map((point) => {
    const dx = point.x - originX
    const dy = point.y - originY
    const len = Math.hypot(dx, dy) || 1
    return { x: point.x + (dx / len) * dist, y: point.y + (dy / len) * dist }
  })
}
