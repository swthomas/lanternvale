/** Place a dock and its boat in open water, with a straight timber pier that meets the dock edge. */
import { distanceToPolygon, pointInPolygon, type Bridge, type Road } from './map.ts'

export const HARBOR_DOCK_HALF = 1.98
/** Drawn dock is 3.6 tiles wide. The pier meets that edge with a short timber tuck. */
export const HARBOR_DOCK_VISUAL_HALF = 1.8
export const HARBOR_PIER_OVERLAP = 0.42

export type HarborPier = {
  dock: { x: number; y: number }
  boat: { x: number; y: number }
  shore: { x: number; y: number }
  join: { x: number; y: number }
  bridge: Bridge
  road: Road
}

function inWater(island: { x: number; y: number }[], x: number, y: number): boolean {
  return !pointInPolygon(island, x, y)
}

/** Walk from a land hint toward open water, then park the dock offshore. */
export function placeHarbor(
  island: { x: number; y: number }[],
  landX: number,
  landY: number,
  waterDx: number,
  halfW = HARBOR_DOCK_HALF,
): HarborPier {
  const dir = waterDx < 0 ? -1 : 1
  let shoreX = landX
  for (let step = 0; step < 80; step++) {
    const x = landX + dir * step * 0.1
    if (inWater(island, x, landY) && distanceToPolygon(island, x, landY) > 0.15) {
      shoreX = x - dir * 0.35
      break
    }
    shoreX = x
  }
  const join = { x: shoreX + dir * 2.4, y: landY }
  const dock = { x: join.x + dir * halfW, y: landY }
  const meet = { x: dock.x - dir * (HARBOR_DOCK_VISUAL_HALF - HARBOR_PIER_OVERLAP), y: landY }
  const boat = { x: dock.x + dir * 0.35, y: landY + 2.95 }
  const shore = { x: shoreX, y: landY }
  return {
    dock,
    boat,
    shore,
    join: meet,
    bridge: { x1: shore.x, y1: shore.y, x2: meet.x, y2: meet.y, half: 0.92 },
    road: { points: [shore, meet], half: 0.92, kind: 'path', salt: 1.7, bridge: true },
  }
}

export function onHarborDeck(
  props: { kind: string; x: number; y: number }[],
  x: number,
  y: number,
): boolean {
  for (const prop of props) {
    if (prop.kind !== 'dock' && prop.kind !== 'sail') continue
    if (Math.abs(y - prop.y) <= 0.95 && Math.abs(x - prop.x) <= HARBOR_DOCK_HALF + 0.2) return true
  }
  return false
}
