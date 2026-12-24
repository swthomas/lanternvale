import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildPhonicsWorld } from '../src/overworld/phonicsMap.ts'
import { buildPinecrest } from '../src/overworld/pinecrestMap.ts'
import { insidePond, roadLine, type OverMap } from '../src/overworld/map.ts'

function distSeg(ax: number, ay: number, bx: number, by: number, x: number, y: number): number {
  const dx = bx - ax
  const dy = by - ay
  const l2 = dx * dx + dy * dy || 1
  let t = ((x - ax) * dx + (y - ay) * dy) / l2
  if (t < 0) t = 0
  else if (t > 1) t = 1
  return Math.hypot(x - (ax + dx * t), y - (ay + dy * t))
}

function assertTrailsMeetBridges(map: OverMap): void {
  for (const bridge of map.bridges) {
    const dx = bridge.x2 - bridge.x1
    const dy = bridge.y2 - bridge.y1
    const len = Math.hypot(dx, dy) || 1
    const ux = dx / len
    const uy = dy / len
    for (const end of [
      { x: bridge.x1, y: bridge.y1, ix: ux, iy: uy },
      { x: bridge.x2, y: bridge.y2, ix: -ux, iy: -uy },
    ]) {
      const meetsDock = map.props.some((prop) => (prop.kind === 'dock' || prop.kind === 'sail') && Math.hypot(prop.x - end.x, prop.y - end.y) < 2.3)
      const meets = meetsDock || map.roads.some((road) => {
        if (road.bridge) return false
        const line = roadLine(road)
        const tip = [line[0], line[line.length - 1]]
        return tip.some((point) => point && Math.hypot(point.x - end.x, point.y - end.y) < 0.2)
      })
      assert.equal(meets, true, `a trail ends on the bridge entrance at ${end.x},${end.y}`)
    }
    for (const road of map.roads) {
      if (road.bridge) continue
      const line = roadLine(road)
      for (const point of line) {
        const l2 = dx * dx + dy * dy || 1
        const t = ((point.x - bridge.x1) * dx + (point.y - bridge.y1) * dy) / l2
        const along = distSeg(bridge.x1, bridge.y1, bridge.x2, bridge.y2, point.x, point.y)
        if (t > 0.08 && t < 0.92 && along < bridge.half + 0.42) {
          assert.fail(`trail runs beside or under the bridge at ${point.x.toFixed(2)},${point.y.toFixed(2)}`)
        }
        assert.equal(map.ponds.some((pond) => insidePond(pond, point.x, point.y)), false, 'trail center stays out of the water')
      }
      const ends = [
        { point: line[0], next: line[Math.min(6, line.length - 1)], inwardX: ux, inwardY: uy, x: bridge.x1, y: bridge.y1 },
        { point: line[line.length - 1], next: line[Math.max(0, line.length - 7)], inwardX: -ux, inwardY: -uy, x: bridge.x2, y: bridge.y2 },
      ]
      for (const end of ends) {
        if (!end.point || !end.next) continue
        if (Math.hypot(end.point.x - end.x, end.point.y - end.y) > 0.2) continue
        const ax = end.point.x - end.next.x
        const ay = end.point.y - end.next.y
        const alen = Math.hypot(ax, ay) || 1
        const dot = (ax * end.inwardX + ay * end.inwardY) / alen
        assert.ok(dot > 0.92, `trail arrives off the bridge axis at ${end.x},${end.y} (${dot.toFixed(2)})`)
      }
    }
  }
}

test('Lanternvale trails meet each bridge entrance and stay out of the water', () => {
  assertTrailsMeetBridges(buildPhonicsWorld())
})

test('Pinecrest trails meet the repaired creek bridge and stay out of the water', () => {
  assertTrailsMeetBridges(buildPinecrest(true))
})
