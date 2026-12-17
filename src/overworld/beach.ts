import { distanceToPolygon, pointInPolygon } from './map.ts'

/** Drawn hero is about one tile wide. The beach is measured against that. */
export const PLAYER_WIDTH = 1
export const BEACH_MIN = 0.6 * PLAYER_WIDTH
export const BEACH_MAX = 1.5 * PLAYER_WIDTH

type Pt = { x: number; y: number }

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

function centroid(poly: Pt[]): Pt {
  let x = 0
  let y = 0
  for (const p of poly) {
    x += p.x
    y += p.y
  }
  const n = Math.max(1, poly.length)
  return { x: x / n, y: y / n }
}

/** Typical width is 1 to 1.5 hero-widths. It never drops under 0.6. */
export function beachWidth(i: number, n: number): number {
  const u = (i / Math.max(1, n)) * Math.PI * 2
  const a = 0.5 + 0.5 * Math.sin(u * 2 + 0.7)
  const b = 0.5 + 0.5 * Math.sin(u * 5 + 1.8)
  const t = a * 0.6 + b * 0.4
  return Math.max(BEACH_MIN, 1 + t * 0.5)
}

function outward(poly: Pt[], i: number, ccw: boolean): Pt {
  const n = poly.length
  const prev = poly[(i - 1 + n) % n]
  const next = poly[(i + 1) % n]
  if (!prev || !next) return { x: 0, y: -1 }
  const dx = next.x - prev.x
  const dy = next.y - prev.y
  const len = Math.hypot(dx, dy) || 1
  let ox = dy / len
  let oy = -dx / len
  if (!ccw) {
    ox = -ox
    oy = -oy
  }
  return { x: ox, y: oy }
}

function inlandDir(poly: Pt[], i: number, ccw: boolean, center: Pt): Pt {
  const p = poly[i]
  if (!p) return { x: 0, y: -1 }
  const out = outward(poly, i, ccw)
  const probe = 0.2
  if (pointInPolygon(poly, p.x - out.x * probe, p.y - out.y * probe)) return { x: -out.x, y: -out.y }
  if (pointInPolygon(poly, p.x + out.x * probe, p.y + out.y * probe)) return out
  const dx = center.x - p.x
  const dy = center.y - p.y
  const len = Math.hypot(dx, dy) || 1
  return { x: dx / len, y: dy / len }
}

function pushInside(outer: Pt[], q: Pt, center: Pt): Pt {
  const dx = center.x - q.x
  const dy = center.y - q.y
  const len = Math.hypot(dx, dy) || 1
  let cur = q
  for (let step = 0; step < 14; step++) {
    if (pointInPolygon(outer, cur.x, cur.y) && distanceToPolygon(outer, cur.x, cur.y) >= BEACH_MIN - 0.02) return cur
    cur = { x: cur.x + (dx / len) * 0.12, y: cur.y + (dy / len) * 0.12 }
  }
  return cur
}

/**
 * Inner edge of the beach. Each coast vertex is moved inland by a noise-varied
 * width, then repaired so the whole edge stays on sand, not in the sea.
 */
export function beachInner(outer: Pt[]): Pt[] {
  if (outer.length < 4) return outer.slice()
  const ccw = signedArea(outer) > 0
  const center = centroid(outer)
  const inner = outer.map((p, i) => {
    if (!p) return { x: 0, y: 0 }
    const dir = inlandDir(outer, i, ccw, center)
    const width = Math.max(BEACH_MIN, Math.min(BEACH_MAX, beachWidth(i, outer.length)))
    return pushInside(outer, { x: p.x + dir.x * width, y: p.y + dir.y * width }, center)
  })
  for (let pass = 0; pass < 4; pass++) {
    for (let i = 0; i < inner.length; i++) {
      const a = inner[i]
      const b = inner[(i + 1) % inner.length]
      if (!a || !b) continue
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      if (pointInPolygon(outer, mid.x, mid.y) && distanceToPolygon(outer, mid.x, mid.y) >= BEACH_MIN - 0.04) continue
      for (const k of [i, (i + 1) % inner.length]) {
        const p = inner[k]
        if (!p) continue
        const dx = center.x - p.x
        const dy = center.y - p.y
        const len = Math.hypot(dx, dy) || 1
        inner[k] = pushInside(outer, { x: p.x + (dx / len) * 0.18, y: p.y + (dy / len) * 0.18 }, center)
      }
    }
  }
  return inner
}

/** A shallow offset used for the damp strip on the water side of the beach. */
export function dampInner(outer: Pt[]): Pt[] {
  if (outer.length < 4) return outer.slice()
  const ccw = signedArea(outer) > 0
  const center = centroid(outer)
  return outer.map((p, i) => {
    if (!p) return { x: 0, y: 0 }
    const dir = inlandDir(outer, i, ccw, center)
    const q = { x: p.x + dir.x * 0.28, y: p.y + dir.y * 0.28 }
    return pointInPolygon(outer, q.x, q.y) ? q : p
  })
}
