/** One timber pier and dock: the walkway uses the dock head's own planks, pilings, and deck height. */
import { islandSprite } from './islandArt.ts'
import type { Bridge, OverMap } from './map.ts'

type Pt = { x: number; y: number }
type XY = (n: number) => number

/** Visual half-width of the pier walkway, in tiles. Narrower than the dock head, wide enough to walk. */
export const PIER_WALK_HALF = 0.92

const PLANK = { x: 214, y: 58, w: 236, h: 98 }

export function isDockPier(map: OverMap, bridge: Bridge): boolean {
  return map.props.some((prop) => {
    if (prop.kind !== 'dock' && prop.kind !== 'sail') return false
    const nearA = Math.hypot(prop.x - bridge.x1, prop.y - bridge.y1)
    const nearB = Math.hypot(prop.x - bridge.x2, prop.y - bridge.y2)
    return Math.min(nearA, nearB) < 2.7
  })
}

function harborDock(map: OverMap): { x: number; y: number } | null {
  return map.props.find((prop) => prop.kind === 'dock' || prop.kind === 'sail') ?? null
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
): void {
  const dock = islandSprite('dock')
  g.save()
  g.beginPath()
  g.rect(left, top, width, height)
  g.clip()
  if (dock) {
    const sliceW = Math.max(8, tp * 1.15)
    for (let x = left - sliceW; x < left + width + sliceW; x += sliceW * 0.92) {
      g.drawImage(dock, PLANK.x, PLANK.y, PLANK.w, PLANK.h, x, top, sliceW, height)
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
  for (let x = left + plank; x < left + width - 1; x += plank) {
    g.beginPath()
    g.moveTo(x, top + 1)
    g.lineTo(x, top + height - 1)
    g.stroke()
  }
  g.restore()
}

function dockSpriteBand(dockY: number): { top: number; deck: number; face: number } {
  const image = islandSprite('dock')
  const aspect = image ? image.height / image.width : 269 / 666
  const height = 3.6 * aspect
  const foot = dockY - 0.15
  const bottom = foot + (54 / 269) * height
  const top = bottom - height
  return { top: top + height * 0.1, deck: top + height * 0.58, face: top + height * 0.78 }
}

/** Paint every harbor pier as weathered dock timber, from the sand ramp to the dock head. */
export function paintTimberPiers(g: CanvasRenderingContext2D, map: OverMap, X: XY, Y: XY, tp: number): void {
  const dock = harborDock(map)
  if (!dock) return
  const band = dockSpriteBand(dock.y)
  for (const bridge of map.bridges) {
    if (!isDockPier(map, bridge)) continue
    const { shore, join } = ends(bridge, dock)
    const towardDock = Math.hypot(dock.x - join.x, dock.y - join.y) || 1
    const tucked = {
      x: join.x + ((dock.x - join.x) / towardDock) * 0.55,
      y: join.y + ((dock.y - join.y) / towardDock) * 0.55,
    }
    const dx = tucked.x - shore.x
    const dy = tucked.y - shore.y
    const len = Math.hypot(dx, dy) || 1
    const ux = dx / len
    const left = Math.min(X(shore.x), X(tucked.x))
    const right = Math.max(X(shore.x), X(tucked.x))
    const walk = PIER_WALK_HALF * tp
    const top = Y(band.top)
    const deck = Y(band.deck)
    const face = Y(band.face)
    const midY = (top + deck) / 2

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
    drawDeck(g, left, top, right - left, deck - top, tp)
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

    const rampX = shore.x - ux * 0.85
    g.save()
    g.fillStyle = 'rgba(186, 146, 86, 0.72)'
    g.beginPath()
    g.ellipse(X(rampX), Y(shore.y) + tp * 0.06, walk * 1.55, tp * 0.42, 0, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = 'rgba(168, 132, 82, 0.5)'
    g.beginPath()
    g.ellipse(X(shore.x + ux * 0.35), Y(shore.y) + tp * 0.04, walk * 1.2, tp * 0.34, 0, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = 'rgba(92, 58, 28, 0.22)'
    g.beginPath()
    g.ellipse(X(rampX), face, walk * 0.95, tp * 0.12, 0, 0, Math.PI * 2)
    g.fill()
    g.beginPath()
    g.rect(X(rampX) - walk * 0.15, top + tp * 0.04, walk * 0.7, face - top)
    g.clip()
    drawDeck(g, X(rampX) - walk, top, walk * 2, deck - top, tp)
    g.restore()
    void midY
    void join
    void dy
  }
}
