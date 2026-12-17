/** Dotted letter paths. Coordinates sit in a 0–1 box, y downward. */

export type TracePoint = [number, number]

function arc(cx: number, cy: number, r: number, a0: number, a1: number, steps = 48): TracePoint[] {
  const out: TracePoint[] = []
  for (let i = 0; i <= steps; i++) {
    const t = a0 + ((a1 - a0) * i) / steps
    out.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r])
  }
  return out
}

function cubic(p0: TracePoint, p1: TracePoint, p2: TracePoint, p3: TracePoint, steps = 24): TracePoint[] {
  const out: TracePoint[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const u = 1 - t
    out.push([
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ])
  }
  return out
}

function line(a: TracePoint, b: TracePoint, steps = 16): TracePoint[] {
  const out: TracePoint[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
  }
  return out
}

/** Resample so neighbouring dots sit the same distance apart. */
function even(points: TracePoint[], step = 0.055): TracePoint[] {
  if (points.length < 2) return points.slice()
  const out: TracePoint[] = [points[0]]
  let prev = points[0]
  let carry = 0
  for (let i = 1; i < points.length; i++) {
    let dx = points[i][0] - prev[0]
    let dy = points[i][1] - prev[1]
    let dist = Math.hypot(dx, dy)
    while (carry + dist >= step && dist > 1e-6) {
      const need = step - carry
      const t = need / dist
      const next: TracePoint = [prev[0] + dx * t, prev[1] + dy * t]
      out.push(next)
      prev = next
      dx = points[i][0] - prev[0]
      dy = points[i][1] - prev[1]
      dist = Math.hypot(dx, dy)
      carry = 0
    }
    carry += dist
    prev = points[i]
  }
  const last = points[points.length - 1]
  const tail = out[out.length - 1]
  if (last && tail && Math.hypot(last[0] - tail[0], last[1] - tail[1]) > step * 0.45) out.push(last)
  return out
}

/** A capital C opening to the right, drawn as one circular arc. */
function curveC(): TracePoint[] {
  return even(arc(0.5, 0.5, 0.32, -0.7, -Math.PI * 2 + 0.7, 72))
}

function curveO(): TracePoint[] {
  return even(arc(0.5, 0.5, 0.32, -Math.PI / 2, Math.PI * 1.5, 72))
}

function curveS(): TracePoint[] {
  const top = cubic([0.74, 0.28], [0.7, 0.08], [0.28, 0.06], [0.24, 0.28], 28)
  const mid = cubic([0.24, 0.28], [0.2, 0.46], [0.78, 0.5], [0.76, 0.7], 28)
  const low = cubic([0.76, 0.7], [0.74, 0.92], [0.3, 0.94], [0.26, 0.74], 28)
  return even([...top, ...mid.slice(1), ...low.slice(1)])
}

const STROKES: Record<string, TracePoint[][]> = {
  C: [curveC()],
  O: [curveO()],
  S: [curveS()],
  A: [even(line([0.22, 0.86], [0.5, 0.14])), even(line([0.5, 0.14], [0.78, 0.86])), even(line([0.33, 0.58], [0.67, 0.58]))],
  T: [even(line([0.2, 0.18], [0.8, 0.18])), even(line([0.5, 0.18], [0.5, 0.86]))],
  I: [even(line([0.32, 0.16], [0.68, 0.16])), even(line([0.5, 0.16], [0.5, 0.84])), even(line([0.32, 0.84], [0.68, 0.84]))],
  L: [even(line([0.3, 0.14], [0.3, 0.82]).concat(line([0.3, 0.82], [0.74, 0.82]).slice(1)))],
  E: [even(line([0.72, 0.16], [0.28, 0.16]).concat(line([0.28, 0.16], [0.28, 0.84]).slice(1), line([0.28, 0.84], [0.72, 0.84]).slice(1))), even(line([0.28, 0.5], [0.62, 0.5]))],
  U: [even(cubic([0.24, 0.16], [0.24, 0.78], [0.76, 0.78], [0.76, 0.16], 40))],
  H: [even(line([0.26, 0.14], [0.26, 0.86])), even(line([0.74, 0.14], [0.74, 0.86])), even(line([0.26, 0.5], [0.74, 0.5]))],
  B: [
    even(line([0.3, 0.14], [0.3, 0.86])),
    even(cubic([0.3, 0.14], [0.78, 0.14], [0.78, 0.48], [0.3, 0.48], 28)),
    even(cubic([0.3, 0.48], [0.82, 0.48], [0.82, 0.86], [0.3, 0.86], 28)),
  ],
}

export function tracePath(letter: string): TracePoint[] {
  const strokes = STROKES[letter.toUpperCase()] ?? STROKES.C
  return strokes.flat()
}

export function traceStart(letter: string): { point: TracePoint; dir: TracePoint } {
  const path = tracePath(letter)
  const a = path[0] ?? [0.5, 0.2]
  const b = path[Math.min(2, path.length - 1)] ?? a
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const len = Math.hypot(dx, dy) || 1
  return { point: a, dir: [dx / len, dy / len] }
}

export type TraceMark = { x: number; y: number }

/** How many dots, from the start, the pointer has already passed. */
export function traceCursor(path: TracePoint[], marks: TraceMark[], tolerance = 0.2): number {
  let cursor = 0
  for (const mark of marks) {
    while (cursor < path.length) {
      const point = path[cursor]
      if (Math.hypot(mark.x - point[0], mark.y - point[1]) <= tolerance) {
        cursor++
        continue
      }
      break
    }
  }
  return cursor
}

/**
 * How much of the dotted path the pointer has followed, in order.
 * `tolerance` is a fraction of the letter box. 0.2 is a generous finger.
 */
export function traceCoverage(path: TracePoint[], marks: TraceMark[], tolerance = 0.2): number {
  if (!path.length) return 0
  return traceCursor(path, marks, tolerance) / path.length
}

export function traceDone(path: TracePoint[], marks: TraceMark[], tolerance = 0.2): boolean {
  return traceCoverage(path, marks, tolerance) >= 0.72
}
