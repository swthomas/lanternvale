import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { buildMap } from '../src/overworld/map.ts'
import { buildPhonicsWorld } from '../src/overworld/phonicsMap.ts'
import { buildPinecrest } from '../src/overworld/pinecrestMap.ts'
import { DOCK_HALF_W, PIER_DOCK_OVERLAP } from '../src/overworld/island.ts'

test('Lanternvale and the phonics island have no standalone waterfall on flat grass', () => {
  assert.equal(buildMap().props.some((prop) => prop.kind === 'falls'), false)
  assert.equal(buildPhonicsWorld().props.some((prop) => prop.kind === 'falls'), false)
  assert.equal(buildPinecrest(true).props.some((prop) => prop.kind === 'falls'), false)
})

test('the harbor pier overlaps the dock edge so the planks meet flush', () => {
  const map = buildMap()
  const dock = map.props.find((prop) => prop.kind === 'dock')
  assert.ok(dock)
  const pier = map.bridges.find((bridge) => Math.abs(bridge.y1 - dock.y) < 0.2 && Math.abs(bridge.y2 - dock.y) < 0.2)
  assert.ok(pier)
  const join = Math.abs(pier.x1 - dock.x) < Math.abs(pier.x2 - dock.x) ? pier.x1 : pier.x2
  assert.ok(Math.abs(join - dock.x) <= DOCK_HALF_W - PIER_DOCK_OVERLAP + 0.08)
  assert.ok(PIER_DOCK_OVERLAP >= 0.12)
  assert.ok(Math.abs(join - dock.x) < DOCK_HALF_W + 0.05)
})

test('the painted ocean backdrop is on disk for sailing and harbor', () => {
  assert.equal(existsSync('public/assets/sailing-ocean-backdrop.jpg'), true)
})
