import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { buildIsland } from '../src/overworld/island.ts'
import { buildPhonicsWorld } from '../src/overworld/phonicsMap.ts'
import { buildPinecrest } from '../src/overworld/pinecrestMap.ts'
import { roadLine, type OverMap } from '../src/overworld/map.ts'
import { BRIDGE_TRAIL_RULE, bridgeMouthContacts } from '../src/overworld/pathPaint.ts'
import { canStand } from '../src/overworld/physics.ts'
import { onHarborDeck } from '../src/overworld/harborMap.ts'
import {
  DOCK_PIER_ALIGNMENT_RULE,
  harborDock,
  isDockPier,
  pierCenterY,
  pierDeckBand,
  PIER_DECK_HALF,
  THEAD_HALF_LEN,
} from '../src/overworld/timberPier.ts'

const maps: [string, OverMap][] = [
  ['lanternvale', buildIsland('beach')],
  ['phonics', buildPhonicsWorld()],
  ['pinecrest', buildPinecrest(true)],
  ['level65', buildPhonicsWorld()],
]

function assertBridgeTrails(name: string, map: OverMap): void {
  assert.match(BRIDGE_TRAIL_RULE, /round caps/)
  const paint = readFileSync(new URL('../src/overworld/pathPaint.ts', import.meta.url), 'utf8')
  assert.equal(paint.includes("lineCap = 'butt'"), false, `${name} dirt painting keeps round caps`)
  assert.equal(paint.includes("'butt'"), false, `${name} trail strokes never use butt caps`)

  for (const bridge of map.bridges) {
    if (isDockPier(map, bridge)) continue
    const dx = bridge.x2 - bridge.x1
    const dy = bridge.y2 - bridge.y1
    const len = Math.hypot(dx, dy) || 1
    const ux = dx / len
    const uy = dy / len
    for (const contact of bridgeMouthContacts(bridge)) {
      for (const point of contact) {
        const along = (point.x - bridge.x1) * ux + (point.y - bridge.y1) * uy
        assert.ok(along >= -0.001 && along <= len + 0.001, `${name} contact stays inside the bridge span`)
      }
    }
    for (const end of [
      { x: bridge.x1, y: bridge.y1, ix: ux, iy: uy },
      { x: bridge.x2, y: bridge.y2, ix: -ux, iy: -uy },
    ]) {
      const road = map.roads.find((item) => {
        if (item.bridge) return false
        const line = roadLine(item)
        return [line[0], line[line.length - 1]].some((point) => point && Math.hypot(point.x - end.x, point.y - end.y) < 0.2)
      })
      assert.ok(road, `${name} trail meets bridge mouth ${end.x.toFixed(2)},${end.y.toFixed(2)}`)
      const line = roadLine(road!)
      const atStart = Math.hypot(line[0]!.x - end.x, line[0]!.y - end.y) < 0.2
      const mouth = atStart ? line[0]! : line[line.length - 1]!
      const next = atStart ? line[Math.min(4, line.length - 1)]! : line[Math.max(0, line.length - 5)]!
      assert.ok(Math.hypot(mouth.x - end.x, mouth.y - end.y) <= 0.2, `${name} mouth is on the trail`)
      const ax = mouth.x - next.x
      const ay = mouth.y - next.y
      const alen = Math.hypot(ax, ay) || 1
      const dot = (ax * end.ix + ay * end.iy) / alen
      assert.ok(dot > 0.72, `${name} trail curves into the bridge without a hairpin (${dot.toFixed(2)})`)
      for (const point of line) {
        const along = (point.x - bridge.x1) * ux + (point.y - bridge.y1) * uy
        const side = Math.abs((point.x - bridge.x1) * -uy + (point.y - bridge.y1) * ux)
        if (along > 0.2 && along < len - 0.2 && side < bridge.half + 0.12) {
          assert.fail(`${name} trail runs onto the bridge span at ${point.x.toFixed(2)},${point.y.toFixed(2)}`)
        }
      }
    }
  }
}

function assertDockAlignment(name: string, map: OverMap): void {
  assert.match(DOCK_PIER_ALIGNMENT_RULE, /pierCenterY/)
  const dock = harborDock(map)
  assert.ok(dock, `${name} dock`)
  const center = pierCenterY(dock!)
  const band = pierDeckBand(center)
  assert.ok(Math.abs((band.top + band.face) / 2 - center) <= 0.05, `${name} pier deck is centered`)
  assert.ok(Math.abs(dock!.y - center) <= 0.05, `${name} T-head center matches pierCenterY`)
  assert.ok(THEAD_HALF_LEN > 1.2, `${name} T-head extends above and below the pier`)

  const pier = map.bridges.find((bridge) => isDockPier(map, bridge))
  assert.ok(pier, `${name} pier`)
  assert.ok(Math.abs(pier!.y1 - center) <= 0.05, `${name} pier start shares pierCenterY`)
  assert.ok(Math.abs(pier!.y2 - center) <= 0.05, `${name} pier end shares pierCenterY`)

  const shore = Math.hypot(pier!.x1 - dock!.x, pier!.y1 - dock!.y) > Math.hypot(pier!.x2 - dock!.x, pier!.y2 - dock!.y)
    ? { x: pier!.x1, y: pier!.y1 }
    : { x: pier!.x2, y: pier!.y2 }
  const trail = map.roads.find((road) => {
    if (road.bridge) return false
    const line = roadLine(road)
    return [line[0], line[line.length - 1]].some((point) => point && Math.hypot(point.x - shore.x, point.y - shore.y) < 0.35)
  })
  assert.ok(trail, `${name} trail reaches the pier shore`)
  const line = roadLine(trail!)
  const tip = Math.hypot(line[0]!.x - shore.x, line[0]!.y - shore.y) < Math.hypot(line[line.length - 1]!.x - shore.x, line[line.length - 1]!.y - shore.y)
    ? line[0]!
    : line[line.length - 1]!
  assert.ok(Math.abs(tip.y - center) <= 0.05, `${name} trail shore y ${tip.y.toFixed(3)} matches pierCenterY ${center.toFixed(3)}`)
  assert.ok(Math.abs(shore.y - center) <= 0.05, `${name} pier shore shares pierCenterY`)

  const pierMidX = (pier!.x1 + pier!.x2) / 2
  assert.ok(canStand(map, pierMidX, center), `${name} pier centerline is walkable`)
  assert.ok(canStand(map, pierMidX, center - PIER_DECK_HALF * 0.45), `${name} pier deck north of center is walkable`)
  assert.ok(canStand(map, pierMidX, center + PIER_DECK_HALF * 0.45), `${name} pier deck south of center is walkable`)
  let north = center
  let south = center
  for (let step = 0; step <= 24; step++) {
    const dy = step * 0.05
    if (canStand(map, pierMidX, center - dy)) north = center - dy
    if (canStand(map, pierMidX, center + dy)) south = center + dy
  }
  assert.ok(Math.abs((north + south) / 2 - center) <= 0.05, `${name} walkable pier box is centered on pierCenterY`)
  assert.ok(onHarborDeck(map.props, dock!.x, center), `${name} T-head deck includes pierCenterY`)
  assert.ok(Math.abs(((center - THEAD_HALF_LEN) + (center + THEAD_HALF_LEN)) / 2 - center) <= 0.05, `${name} T-head is symmetric on pierCenterY`)
}

test('bridge trails meet every span without a flat slab past the ends', () => {
  for (const [name, map] of maps) assertBridgeTrails(name, map)
})

test('dock trail, pier, and T-head share one centerline on every island', () => {
  for (const [name, map] of maps) assertDockAlignment(name, map)
})
