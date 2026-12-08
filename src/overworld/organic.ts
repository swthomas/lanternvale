import { hash, roadLine, shoreScale, type OverMap, type Pond, type Road } from './map.ts'

/** Paint grass, curving roads, and ponds once. Tall sprites stay out of this picture. */
export function paintOrganicGround(g: CanvasRenderingContext2D, map: OverMap, tp: number, pad: number, theme: 'village' | 'grove'): void {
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

function shorePath(g: CanvasRenderingContext2D, pond: Pond, X: (x: number) => number, Y: (y: number) => number, scale: number): void {
  const steps = 42
  g.beginPath()
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * Math.PI * 2
    const s = shoreScale(pond, angle) * scale
    const x = pond.cx + Math.cos(angle) * pond.rx * s
    const y = pond.cy + Math.sin(angle) * pond.ry * s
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
