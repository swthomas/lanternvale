/** Dotted letter paths. Coordinates sit in a 0–1 box, y downward. */

export type TracePoint = [number, number]

function along(points: TracePoint[], steps = 6): TracePoint[] {
  const out: TracePoint[] = []
  for (let i = 0; i < points.length - 1; i++) {
    for (let s = 0; s < steps; s++) {
      const t = s / steps
      out.push([
        points[i][0] + (points[i + 1][0] - points[i][0]) * t,
        points[i][1] + (points[i + 1][1] - points[i][1]) * t,
      ])
    }
  }
  const last = points[points.length - 1]
  if (last) out.push(last)
  return out
}

const STROKES: Record<string, TracePoint[][]> = {
  C: [[[0.72, 0.22], [0.38, 0.12], [0.16, 0.4], [0.2, 0.68], [0.48, 0.88], [0.74, 0.74]]],
  O: [[[0.5, 0.12], [0.82, 0.32], [0.82, 0.68], [0.5, 0.9], [0.18, 0.68], [0.18, 0.32], [0.5, 0.12]]],
  S: [[[0.72, 0.22], [0.4, 0.1], [0.2, 0.28], [0.4, 0.46], [0.68, 0.58], [0.74, 0.76], [0.42, 0.9], [0.18, 0.74]]],
  A: [[[0.18, 0.88], [0.5, 0.12], [0.82, 0.88]], [[0.32, 0.58], [0.68, 0.58]]],
  T: [[[0.18, 0.16], [0.82, 0.16]], [[0.5, 0.16], [0.5, 0.88]]],
  I: [[[0.28, 0.14], [0.72, 0.14]], [[0.5, 0.14], [0.5, 0.82]], [[0.28, 0.82], [0.72, 0.82]]],
  L: [[[0.28, 0.12], [0.28, 0.82], [0.74, 0.82]]],
  E: [[[0.74, 0.16], [0.26, 0.16], [0.26, 0.84], [0.74, 0.84]], [[0.26, 0.5], [0.62, 0.5]]],
  U: [[[0.22, 0.16], [0.22, 0.62], [0.5, 0.88], [0.78, 0.62], [0.78, 0.16]]],
  H: [[[0.24, 0.12], [0.24, 0.88]], [[0.76, 0.12], [0.76, 0.88]], [[0.24, 0.5], [0.76, 0.5]]],
  B: [[[0.28, 0.12], [0.28, 0.88]], [[0.28, 0.12], [0.62, 0.12], [0.7, 0.32], [0.28, 0.48]], [[0.28, 0.48], [0.68, 0.48], [0.74, 0.68], [0.28, 0.88]]],
}

export function tracePath(letter: string): TracePoint[] {
  const strokes = STROKES[letter.toUpperCase()] ?? STROKES.C
  return strokes.flatMap((stroke) => along(stroke))
}

export type TraceMark = { x: number; y: number }

/**
 * How much of the dotted path the pointer has followed, in order.
 * `tolerance` is a fraction of the letter box. 0.2 is a generous finger.
 */
export function traceCoverage(path: TracePoint[], marks: TraceMark[], tolerance = 0.2): number {
  if (!path.length) return 0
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
  return cursor / path.length
}

export function traceDone(path: TracePoint[], marks: TraceMark[], tolerance = 0.2): boolean {
  return traceCoverage(path, marks, tolerance) >= 0.72
}
