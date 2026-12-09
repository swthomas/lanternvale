import { hash, pondOutline, roadLine, shoreScale, type OverMap, type Pond, type Road } from './map.ts'

/** Paint grass, curving roads, and ponds once. Tall sprites stay out of this picture. */
export function paintOrganicGround(g: CanvasRenderingContext2D, map: OverMap, tp: number, pad: number, theme: 'village' | 'grove'): void {
  if (map.island.length > 0) {
    paintIsland(g, map, tp, pad, theme)
    return
  }
  const X = (x: number) => (x + pad) * tp
  const Y = (y: number) => (y + pad) * tp
  const grass = theme === 'grove' ? '#74b568' : '#86c478'
  g.fillStyle = grass
  g.fillRect(0, 0, g.canvas.width, g.canvas.height)
  for (let i = 0; i < 86; i++) {
    const x = hash(i, 21, 3) * map.w
    const y = hash(i, 22, 4) * map.h
    g.fillStyle = hash(i, 23, 5) < 0.5 ? 'rgba(86, 146, 70, 0.26)' : 'rgba(176, 216, 122, 0.2)'
    g.beginPath()
    g.ellipse(X(x), Y(y), (1.7 + hash(i, 24, 6) * 2.8) * tp, (1.2 + hash(i, 25, 7) * 2.1) * tp, hash(i, 26, 8) * Math.PI, 0, Math.PI * 2)
    g.fill()
  }
  for (let i = 0; i < 460; i++) {
    const x = hash(i, 31, 9) * map.w
    const y = hash(i, 32, 10) * map.h
    g.fillStyle = hash(i, 33, 11) < 0.65 ? 'rgba(255,255,255,0.2)' : 'rgba(60, 110, 48, 0.16)'
    g.beginPath()
    g.ellipse(X(x), Y(y), tp * (0.03 + hash(i, 34, 12) * 0.045), tp * 0.026, hash(i, 35, 13) * 3, 0, Math.PI * 2)
    g.fill()
  }
  for (const clearing of map.clearings) fillShore(g, clearing, X, Y, 1.08, '#ddd4c4')
  for (const clearing of map.clearings) fillShore(g, clearing, X, Y, 1, '#d4cbb8')
  const fill = theme === 'grove' ? '#e7c48a' : '#e4c49a'
  const rim = theme === 'grove' ? '#c9a56e' : '#c4a06a'
  for (const road of map.roads) paintRoad(g, road, X, Y, tp, fill, rim)
  for (const pond of map.ponds) paintPond(g, pond, X, Y, tp)
}

function paintIsland(g: CanvasRenderingContext2D, map: OverMap, tp: number, pad: number, theme: 'village' | 'grove'): void {
  const X = (x: number) => (x + pad) * tp
  const Y = (y: number) => (y + pad) * tp
  const scalePoly = (poly: { x: number; y: number }[], scale: number) =>
    poly.map((p) => ({ x: 20 + (p.x - 20) * scale, y: 14 + (p.y - 14) * scale }))
  const fillPoly = (poly: { x: number; y: number }[], color: string) => {
    g.beginPath()
    poly.forEach((p, i) => (i === 0 ? g.moveTo(X(p.x), Y(p.y)) : g.lineTo(X(p.x), Y(p.y))))
    g.closePath()
    g.fillStyle = color
    g.fill()
  }
  g.fillStyle = '#146ea8'
  g.fillRect(0, 0, g.canvas.width, g.canvas.height)
  fillPoly(scalePoly(map.island, 1.18), '#2f9ec4')
  fillPoly(scalePoly(map.island, 1.05), '#67d4dc')
  fillPoly(map.island, '#f2d39a')
  fillPoly(scalePoly(map.island, theme === 'grove' ? 0.8 : 0.78), theme === 'grove' ? '#63a85c' : '#7cbe68')
  for (let i = 0; i < 70; i++) {
    const x = hash(i, 4, 2) * map.w
    const y = hash(i, 5, 3) * map.h
    g.fillStyle = 'rgba(255,255,255,0.16)'
    g.beginPath()
    g.ellipse(X(x), Y(y), tp * 0.05, tp * 0.03, hash(i, 6, 1), 0, Math.PI * 2)
    g.fill()
  }
  for (const pond of map.ponds) {
    fillShore(g, pond, X, Y, 1.15, '#d7c49a')
    fillShore(g, pond, X, Y, 1, '#3aa4d4')
    fillShore(g, pond, X, Y, 0.62, '#1d7eae')
    g.fillStyle = '#8fd18a'
    for (let i = 0; i < 3; i++) {
      const angle = pond.salt + i * 2
      g.beginPath()
      g.ellipse(X(pond.cx + Math.cos(angle) * pond.rx * 0.35), Y(pond.cy + Math.sin(angle) * pond.ry * 0.3), tp * 0.22, tp * 0.12, angle, 0, Math.PI * 2)
      g.fill()
    }
  }
  const degree = new Map<string, number>()
  for (const edge of map.graph.edges) {
    degree.set(edge.a, (degree.get(edge.a) ?? 0) + 1)
    degree.set(edge.b, (degree.get(edge.b) ?? 0) + 1)
  }
  const trace = (line: { x: number; y: number }[]) => {
    if (line.length < 2) return
    g.beginPath()
    g.moveTo(X(line[0].x), Y(line[0].y))
    for (let i = 1; i < line.length; i++) g.lineTo(X(line[i].x), Y(line[i].y))
  }
  g.lineCap = 'butt'
  g.lineJoin = 'round'
  for (const road of map.roads) {
    const raw = roadLine(road)
    const aId = map.graph.edges[map.roads.indexOf(road)]?.a
    const bId = map.graph.edges[map.roads.indexOf(road)]?.b
    const trimA = (degree.get(aId) ?? 0) >= 2 ? road.half : 0
    const trimB = (degree.get(bId) ?? 0) >= 2 ? road.half : 0
    const line = trimLine(raw, trimA, trimB)
    const wood = road.bridge ? '#a67c52' : '#c4a06a'
    const plank = road.bridge ? '#e4c79a' : '#f0d7b0'
    g.strokeStyle = '#8a6244'
    g.lineWidth = (road.half * 2 + 0.18) * tp
    trace(line)
    g.stroke()
    g.strokeStyle = wood
    g.lineWidth = road.half * 2 * tp
    trace(line)
    g.stroke()
    g.strokeStyle = plank
    g.lineWidth = road.half * 1.15 * tp
    trace(line)
    g.stroke()
  }
  for (const node of map.graph.nodes) {
    if ((degree.get(node.id) ?? 0) < 2) continue
    g.fillStyle = '#e7cba4'
    g.beginPath()
    g.arc(X(node.x), Y(node.y), 0.46 * tp, 0, Math.PI * 2)
    g.fill()
    g.strokeStyle = '#8a6244'
    g.lineWidth = Math.max(2, tp * 0.04)
    g.stroke()
  }
  g.strokeStyle = 'rgba(255,255,255,0.75)'
  g.lineWidth = Math.max(1.5, tp * 0.045)
  g.lineCap = 'round'
  for (let i = 0; i < map.island.length; i += 3) {
    const a = map.island[i]
    const b = map.island[(i + 2) % map.island.length]
    const mx = 20 + ((a.x + b.x) / 2 - 20) * 1.03
    const my = 14 + ((a.y + b.y) / 2 - 14) * 1.03
    g.beginPath()
    g.moveTo(X(a.x * 0.2 + mx * 0.8), Y(a.y * 0.2 + my * 0.8))
    g.quadraticCurveTo(X(mx), Y(my - 0.15), X(b.x * 0.2 + mx * 0.8), Y(b.y * 0.2 + my * 0.8))
    g.stroke()
  }
}

function trimLine(line: { x: number; y: number }[], trimStart: number, trimEnd: number): { x: number; y: number }[] {
  if (line.length < 3) return line
  let start = 0
  let walked = 0
  while (start < line.length - 2 && walked < trimStart) {
    walked += Math.hypot(line[start + 1].x - line[start].x, line[start + 1].y - line[start].y)
    start += 1
  }
  let end = line.length - 1
  walked = 0
  while (end > start + 1 && walked < trimEnd) {
    walked += Math.hypot(line[end].x - line[end - 1].x, line[end].y - line[end - 1].y)
    end -= 1
  }
  return line.slice(start, end + 1)
}

function shorePath(g: CanvasRenderingContext2D, pond: Pond, X: (x: number) => number, Y: (y: number) => number, scale: number): void {
  const src = pondOutline(pond)
  g.beginPath()
  for (let i = 0; i < src.length; i++) {
    const x = pond.cx + (src[i].x - pond.cx) * scale
    const y = pond.cy + (src[i].y - pond.cy) * scale
    if (i === 0) g.moveTo(X(x), Y(y))
    else g.lineTo(X(x), Y(y))
  }
  g.closePath()
}

function fillShore(g: CanvasRenderingContext2D, pond: Pond, X: (x: number) => number, Y: (y: number) => number, scale: number, color: string): void {
  shorePath(g, pond, X, Y, scale)
  g.fillStyle = color
  g.fill()
}

function paintRoad(
  g: CanvasRenderingContext2D,
  road: Road,
  X: (x: number) => number,
  Y: (y: number) => number,
  tp: number,
  fill: string,
  rim: string,
): void {
  const line = roadLine(road)
  if (line.length < 2) return
  const trace = () => {
    g.beginPath()
    g.moveTo(X(line[0].x), Y(line[0].y))
    for (let i = 1; i < line.length; i++) g.lineTo(X(line[i].x), Y(line[i].y))
  }
  g.lineCap = 'round'
  g.lineJoin = 'round'
  const bands: [number, string][] = [
    [1.2, 'rgba(176, 146, 86, 0.16)'],
    [0.72, 'rgba(168, 132, 74, 0.28)'],
    [0.3, rim],
    [0, fill],
  ]
  for (const [extra, color] of bands) {
    g.strokeStyle = color
    g.lineWidth = (road.half * 2 + extra) * tp
    trace()
    g.stroke()
  }
  for (let i = 2; i < line.length; i += 2) {
    const p = line[i]
    const n = hash(i, Math.round(road.salt * 10), 4)
    if (n < 0.4) {
      g.fillStyle = 'rgba(150, 110, 64, 0.3)'
      g.beginPath()
      g.ellipse(X(p.x), Y(p.y), tp * (0.16 + n * 0.2), tp * 0.09, n * 4, 0, Math.PI * 2)
      g.fill()
    } else if (n > 0.78) {
      g.fillStyle = n > 0.9 ? '#b7b1a4' : '#ddd6ca'
      g.beginPath()
      const side = n > 0.88 ? 0.28 : -0.22
      g.ellipse(X(p.x + side), Y(p.y + 0.08), tp * 0.055, tp * 0.04, n, 0, Math.PI * 2)
      g.fill()
    }
  }
}

function paintPond(g: CanvasRenderingContext2D, pond: Pond, X: (x: number) => number, Y: (y: number) => number, tp: number): void {
  fillShore(g, pond, X, Y, 1.28, 'rgba(118, 156, 78, 0.45)')
  fillShore(g, pond, X, Y, 1.12, '#d2bc90')
  fillShore(g, pond, X, Y, 1, '#6ec0dc')
  fillShore(g, pond, X, Y, 0.68, '#3d98c6')
  g.strokeStyle = 'rgba(255,255,255,0.35)'
  g.lineWidth = Math.max(1.5, tp * 0.045)
  g.lineCap = 'round'
  const arc = (angle: number, span: number, radius: number) => {
    g.beginPath()
    const steps = 8
    for (let i = 0; i <= steps; i++) {
      const a = angle + (i / steps) * span
      const s = shoreScale(pond, a) * radius
      const x = pond.cx + Math.cos(a) * pond.rx * s
      const y = pond.cy + Math.sin(a) * pond.ry * s
      if (i === 0) g.moveTo(X(x), Y(y))
      else g.lineTo(X(x), Y(y))
    }
    g.stroke()
  }
  arc(pond.salt, 0.9, 0.45)
  arc(pond.salt + 2.2, 0.7, 0.62)
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2 + pond.salt * 1.3
    const s = shoreScale(pond, angle) * 1.05
    const x = pond.cx + Math.cos(angle) * pond.rx * s
    const y = pond.cy + Math.sin(angle) * pond.ry * s
    g.fillStyle = i % 2 === 0 ? '#c5bfb4' : '#a8a296'
    g.beginPath()
    g.ellipse(X(x), Y(y), tp * (0.1 + (i % 3) * 0.03), tp * 0.07, angle, 0, Math.PI * 2)
    g.fill()
  }
}
