/** One timber pier and a perpendicular T-head dock, locked to a shared centerline. */
import { islandSprite } from './islandArt.ts'
import type { Bridge, OverMap } from './map.ts'

type Pt = { x: number; y: number }
type XY = (n: number) => number

/** Visual half-width of the pier walkway, in tiles. Narrower than the T-head, wide enough to walk. */
export const PIER_WALK_HALF = 0.92
/** Half-height of the painted pier deck around the shared centerline. */
export const PIER_DECK_HALF = 0.46
/** Half-length of the vertical T-head, above and below the pier centerline. */
export const THEAD_HALF_LEN = 1.72
/** Half-thickness of the T-head along the pier axis. */
export const THEAD_HALF_THICK = 0.62
/** How far the pier tucks into the T-head so the planks meet flush. */
export const THEAD_PIER_OVERLAP = 0.16

/**
 * DOCK_PIER_ALIGNMENT_RULE: the beach trail mouth, the pier walkway, and the
 * T-head dock share one centerline. The trail meets the middle of the shore
 * end, and the T-head sits symmetrically above and below that same line.
 */
export const DOCK_PIER_ALIGNMENT_RULE =
  'Trail shore end, pier deck center, and T-head dock center share one pierCenterY within 0.05 tiles.'

const PLANK = { x: 214, y: 58, w: 236, h: 98 }

export function isDockPier(map: OverMap, bridge: Bridge): boolean {
  return map.props.some((prop) => {
    if (prop.kind !== 'dock' && prop.kind !== 'sail') return false
    const nearA = Math.hypot(prop.x - bridge.x1, prop.y - bridge.y1)
    const nearB = Math.hypot(prop.x - bridge.x2, prop.y - bridge.y2)
    return Math.min(nearA, nearB) < 2.7
  })
}

export function harborDock(map: OverMap): { x: number; y: number } | null {
  return map.props.find((prop) => prop.kind === 'dock' || prop.kind === 'sail') ?? null
}

/** Shared vertical center for the trail mouth, pier deck, and T-head. */
export function pierCenterY(dock: { y: number }): number {
  return dock.y
}

export function pierDeckBand(centerY: number): { top: number; deck: number; face: number; center: number } {
  return {
    top: centerY - PIER_DECK_HALF,
    deck: centerY + PIER_DECK_HALF * 0.42,
    face: centerY + PIER_DECK_HALF,
    center: centerY,
  }
}

/** Pier mouth on the shore side of the T-head, overlapping the head so the planks meet. */
export function tHeadJoinX(dockX: number, landward: number): number {
  return dockX + landward * (THEAD_HALF_THICK - THEAD_PIER_OVERLAP)
}

function ends(bridge: Bridge, dock: { x: number; y: number }): { shore: Pt; join: Pt } {
  const a = { x: bridge.x1, y: bridge.y1 }
  const b = { x: bridge.x2, y: bridge.y2 }
  const aNear = Math.hypot(a.x - dock.x, a.y - dock.y) < Math.hypot(b.x - dock.x, b.y - dock.y)
  return aNear ? { shore: b, join: a } : { shore: a, join: b }
}

function piling(g: CanvasRenderingContext2D, x: number, y: number, tp: number, tall: number): void {
  const w = tp * 0.2
  const h = tp * tall
  g.save()
  g.fillStyle = 'rgba(10, 28, 42, 0.34)'
  g.beginPath()
  g.ellipse(x + tp * 0.04, y + h * 0.92, w * 0.72, tp * 0.07, 0, 0, Math.PI * 2)
  g.fill()
  const body = g.createLinearGradient(x - w / 2, y, x + w / 2, y)
  body.addColorStop(0, '#6a3c1c')
  body.addColorStop(0.38, '#c4894a')
  body.addColorStop(0.72, '#8a5428')
  body.addColorStop(1, '#4e2a14')
  g.fillStyle = body
  g.beginPath()
  g.moveTo(x - w / 2, y)
  g.lineTo(x - w / 2, y + h * 0.78)
  g.quadraticCurveTo(x, y + h, x + w / 2, y + h * 0.78)
  g.lineTo(x + w / 2, y)
  g.closePath()
  g.fill()
  g.fillStyle = '#d7a05c'
  g.beginPath()
  g.ellipse(x, y, w * 0.52, tp * 0.07, 0, 0, Math.PI * 2)
  g.fill()
  g.strokeStyle = 'rgba(255, 236, 200, 0.28)'
  g.lineWidth = Math.max(1, tp * 0.025)
  g.beginPath()
  g.ellipse(x, y + h * 0.9, w * 0.42, tp * 0.045, 0, 0, Math.PI * 2)
  g.stroke()
  g.restore()
}

function drawDeck(
  g: CanvasRenderingContext2D,
  left: number,
  top: number,
  width: number,
  height: number,
  tp: number,
  verticalPlanks: boolean,
): void {
  const dock = islandSprite('dock')
  g.save()
  g.beginPath()
  g.rect(left, top, width, height)
  g.clip()
  if (dock) {
    const slice = Math.max(8, tp * 1.15)
    if (verticalPlanks) {
      for (let x = left - slice; x < left + width + slice; x += slice * 0.92) {
        g.drawImage(dock, PLANK.x, PLANK.y, PLANK.w, PLANK.h, x, top, slice, height)
      }
    } else {
      for (let y = top - slice; y < top + height + slice; y += slice * 0.92) {
        g.drawImage(dock, PLANK.x, PLANK.y, PLANK.w, PLANK.h, left, y, width, slice)
      }
    }
  } else {
    g.fillStyle = '#bc7d40'
    g.fillRect(left, top, width, height)
  }
  g.restore()
  g.save()
  g.strokeStyle = 'rgba(92, 52, 24, 0.28)'
  g.lineWidth = Math.max(1, tp * 0.018)
  const plank = Math.max(5, tp * 0.22)
  if (verticalPlanks) {
    for (let x = left + plank; x < left + width - 1; x += plank) {
      g.beginPath()
      g.moveTo(x, top + 1)
      g.lineTo(x, top + height - 1)
      g.stroke()
    }
  } else {
    for (let y = top + plank; y < top + height - 1; y += plank) {
      g.beginPath()
      g.moveTo(left + 1, y)
      g.lineTo(left + width - 1, y)
      g.stroke()
    }
  }
  g.restore()
}

function bollard(g: CanvasRenderingContext2D, x: number, y: number, tp: number): void {
  g.save()
  g.fillStyle = '#6a3c1c'
  g.beginPath()
  g.ellipse(x, y + tp * 0.08, tp * 0.11, tp * 0.05, 0, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = '#c4894a'
  g.fillRect(x - tp * 0.07, y - tp * 0.16, tp * 0.14, tp * 0.24)
  g.fillStyle = '#e0b06a'
  g.beginPath()
  g.ellipse(x, y - tp * 0.16, tp * 0.08, tp * 0.035, 0, 0, Math.PI * 2)
  g.fill()
  g.restore()
}

function coil(g: CanvasRenderingContext2D, x: number, y: number, tp: number): void {
  g.save()
  g.strokeStyle = '#c4a06a'
  g.lineWidth = Math.max(1.4, tp * 0.035)
  for (let i = 0; i < 3; i++) {
    g.beginPath()
    g.ellipse(x, y, tp * (0.16 + i * 0.045), tp * (0.1 + i * 0.03), 0.2, 0, Math.PI * 2)
    g.stroke()
  }
  g.restore()
}

function paintTHead(
  g: CanvasRenderingContext2D,
  dock: { x: number; y: number },
  X: XY,
  Y: XY,
  tp: number,
): void {
  const center = pierCenterY(dock)
  const left = X(dock.x - THEAD_HALF_THICK)
  const right = X(dock.x + THEAD_HALF_THICK)
  const top = Y(center - THEAD_HALF_LEN)
  const bottom = Y(center + THEAD_HALF_LEN)
  const width = right - left
  const height = bottom - top

  g.save()
  g.fillStyle = 'rgba(12, 32, 48, 0.3)'
  g.fillRect(left + tp * 0.05, bottom + tp * 0.02, width, tp * 0.14)
  g.restore()

  const pileYs = [center - THEAD_HALF_LEN + 0.18, center - THEAD_HALF_LEN * 0.38, center + THEAD_HALF_LEN * 0.38, center + THEAD_HALF_LEN - 0.18]
  for (const y of pileYs) {
    piling(g, left + tp * 0.08, Y(y), tp, 0.62)
    piling(g, right - tp * 0.08, Y(y), tp, 0.62)
  }

  drawDeck(g, left, top, width, height, tp, true)

  g.save()
  g.strokeStyle = '#5a3418'
  g.lineWidth = Math.max(2.2, tp * 0.055)
  g.strokeRect(left, top, width, height)
  g.strokeStyle = '#d2a05e'
  g.lineWidth = Math.max(1.1, tp * 0.028)
  g.strokeRect(left + tp * 0.03, top + tp * 0.03, width - tp * 0.06, height - tp * 0.06)
  g.restore()

  bollard(g, left + tp * 0.16, top + tp * 0.22, tp)
  bollard(g, right - tp * 0.16, top + tp * 0.22, tp)
  bollard(g, left + tp * 0.16, bottom - tp * 0.18, tp)
  bollard(g, right - tp * 0.16, bottom - tp * 0.18, tp)
  coil(g, X(dock.x), Y(center - THEAD_HALF_LEN * 0.55), tp)
  coil(g, X(dock.x), Y(center + THEAD_HALF_LEN * 0.55), tp)
}

/** Paint every harbor pier as weathered dock timber, ending in a centered T-head. */
export function paintTimberPiers(g: CanvasRenderingContext2D, map: OverMap, X: XY, Y: XY, tp: number): void {
  const dock = harborDock(map)
  if (!dock) return
  const center = pierCenterY(dock)
  const band = pierDeckBand(center)
  for (const bridge of map.bridges) {
    if (!isDockPier(map, bridge)) continue
    const { shore, join } = ends(bridge, dock)
    const towardDock = Math.hypot(dock.x - join.x, dock.y - join.y) || 1
    const tucked = {
      x: join.x + ((dock.x - join.x) / towardDock) * 0.42,
      y: center,
    }
    const dx = tucked.x - shore.x
    const dy = tucked.y - shore.y
    const len = Math.hypot(dx, dy) || 1
    const ux = dx / len
    const uy = dy / len
    // Carry the same timber onto the sand so the shore end is one walkway, not a detached stub.
    const land = { x: shore.x - ux * 0.92, y: center }
    const left = Math.min(X(land.x), X(tucked.x))
    const right = Math.max(X(land.x), X(tucked.x))
    const walk = PIER_WALK_HALF * tp
    const top = Y(band.top)
    const deck = Y(band.deck)
    const face = Y(band.face)

    g.save()
    g.fillStyle = 'rgba(12, 32, 48, 0.3)'
    g.fillRect(left + tp * 0.06, face + tp * 0.04, right - left, tp * 0.16)
    g.restore()

    const piles = Math.max(2, Math.round(len / 0.88))
    for (let i = 0; i <= piles; i++) {
      const t = i / piles
      const x = shore.x + ux * t * len
      piling(g, X(x), deck - tp * 0.04, tp, 0.58)
    }

    g.save()
    g.beginPath()
    g.rect(left, top, right - left, deck - top)
    g.clip()
    drawDeck(g, left, top, right - left, deck - top, tp, true)
    g.restore()

    g.save()
    g.fillStyle = '#6a3e1e'
    g.fillRect(left, deck, right - left, Math.max(3, face - deck))
    g.fillStyle = '#8d572c'
    g.fillRect(left, deck, right - left, Math.max(2, tp * 0.045))
    g.restore()

    g.save()
    g.strokeStyle = '#5a3418'
    g.lineWidth = Math.max(2.2, tp * 0.06)
    g.beginPath()
    g.moveTo(left, top)
    g.lineTo(right, top)
    g.stroke()
    g.strokeStyle = '#d2a05e'
    g.lineWidth = Math.max(1.2, tp * 0.03)
    g.beginPath()
    g.moveTo(left, top + tp * 0.02)
    g.lineTo(right, top + tp * 0.02)
    g.stroke()
    g.restore()

    for (let i = 0; i <= piles; i++) {
      const t = i / piles
      const x = shore.x + ux * t * len
      piling(g, X(x), face - tp * 0.02, tp, 0.7)
    }

    g.save()
    g.fillStyle = 'rgba(92, 58, 28, 0.18)'
    g.beginPath()
    g.ellipse(X(land.x), Y(center), walk * 0.85, tp * 0.1, 0, 0, Math.PI * 2)
    g.fill()
    g.restore()
    void uy
  }
  paintTHead(g, dock, X, Y, tp)
}
