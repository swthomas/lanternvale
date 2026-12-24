import assert from 'node:assert/strict'
import { test } from 'node:test'
import { heroSource, rewardStandOff } from '../src/overworld/heroSheet.ts'
import { advanceHunt, huntChoicesDistinct, nextHuntItem } from '../src/overworld/hunt.ts'
import { meadowOpen } from '../src/alphabet.ts'
import { sailboatInSea } from '../src/overworld/island.ts'
import { buildGrove, buildMap, distanceToPolygon, insidePond, isSolidCell, MAP_H, MAP_W, pointInPolygon, pondOutline, roadLine, shoreScale } from '../src/overworld/map.ts'
import { holderTiles } from '../src/overworld/islandArt.ts'
import { buildingDoors, chooseCard, doorUnderfoot, gridCardCssPx, gridCardSize, gridSize, HUT_ROUNDS, makeHutRound, startVisit, tickVisit } from '../src/overworld/hutGame.ts'
import { buildPhonicsWorld, PHONICS_FOREST_SPAWN } from '../src/overworld/phonicsMap.ts'
import { CVC_WORDS, levelOpen, PHONEME_ORDER, SOUND_COUNT, soundRound } from '../src/overworld/phonics.ts'
import { IPAD_CSS_PER_TILE, isDarkInk, isLightInk, lettersToDraw, listThemes, MIN_HIT, MIN_LETTER } from '../src/overworld/letterThemes.ts'
import { emptySave, loadSave } from '../src/mastery.ts'
import { mulberry32 } from '../src/content.ts'
import { isAllowedTarget } from '../src/reward/registry.ts'
import { canStand, clampCamera, findPath, followCamera, MAX_SPEED, newBody, normalise, step } from '../src/overworld/physics.ts'
import { beachInner, BEACH_MIN } from '../src/overworld/beach.ts'
import { organicShore } from '../src/overworld/pathPaint.ts'
import { dwell, DWELL_SECONDS, spotUnderfoot, takeCoins } from '../src/overworld/rules.ts'

const map = buildMap()

test('map is the planned size and its border is solid', () => {
  assert.equal(map.ground.length, MAP_W * MAP_H)
  for (let x = 0; x < MAP_W; x++) {
    assert.ok(isSolidCell(map, x, 0))
    assert.ok(isSolidCell(map, x, MAP_H - 1))
  }
  assert.ok(isSolidCell(map, -1, 5))
})

test('spawn and every stop are open ground, and every stop is reachable from spawn', () => {
  assert.ok(!isSolidCell(map, Math.floor(map.spawn.x), Math.floor(map.spawn.y)))
  for (const s of map.spots) {
    assert.ok(!isSolidCell(map, s.x, s.y), `${s.id} doorstep is open`)
    const path = findPath(map, map.spawn, { x: s.x + 0.5, y: s.y + 0.5 })
    assert.ok(path.length > 0, `${s.id} reachable`)
    const end = path[path.length - 1]
    assert.equal(Math.floor(end.x), s.x)
    assert.equal(Math.floor(end.y), s.y)
  }
})

test('alphabet letters are open, reachable, in order, and not all on one screen', () => {
  assert.equal(map.letters.length, 26)
  assert.equal(map.letters.map((cell) => cell.letter).join(''), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')
  let minX = 99
  let maxX = 0
  let minY = 99
  let maxY = 0
  for (let i = 0; i < map.letters.length; i++) {
    const cell = map.letters[i]
    assert.ok(!isSolidCell(map, cell.x, cell.y), `${cell.letter} is open`)
    assert.ok(findPath(map, map.spawn, { x: cell.x + 0.5, y: cell.y + 0.5 }).length > 0, `${cell.letter} reachable`)
    minX = Math.min(minX, cell.x)
    maxX = Math.max(maxX, cell.x)
    minY = Math.min(minY, cell.y)
    maxY = Math.max(maxY, cell.y)
    if (i === 0) continue
    const prev = map.letters[i - 1]
    const stepTiles = Math.hypot(cell.x - prev.x, cell.y - prev.y)
    assert.ok(stepTiles <= 6.5, `${prev.letter} to ${cell.letter} is ${stepTiles.toFixed(1)} tiles`)
  }
  assert.ok(maxX - minX > 13, 'letters spread wider than one screen')
  assert.ok(maxY - minY > 10, 'letters spread taller than one screen')
})

test('every letter including T is reachable from spawn in both levels, and ponds are not rectangles', () => {
  for (const [name, built] of [
    ['village', map],
    ['grove', buildGrove()],
  ] as const) {
    const tee = built.letters.find((cell) => cell.letter === 'T')
    assert.ok(tee, `${name} has T`)
    assert.equal(isSolidCell(built, tee.x, tee.y), false, `${name} T is open`)
    assert.ok(findPath(built, built.spawn, { x: tee.x + 0.5, y: tee.y + 0.5 }).length > 0, `${name} T is reachable`)
    for (const cell of built.letters) {
      assert.equal(isSolidCell(built, cell.x, cell.y), false, `${name} ${cell.letter} is open`)
      assert.ok(findPath(built, built.spawn, { x: cell.x + 0.5, y: cell.y + 0.5 }).length > 0, `${name} ${cell.letter} is reachable`)
      assert.ok(!built.ponds.some((pond) => insidePond(pond, cell.x + 0.5, cell.y + 0.5)), `${name} ${cell.letter} is not in the water`)
    }
    assert.ok(built.water.length > 4, `${name} has a pond`)
    for (const drop of built.water) assert.equal(isSolidCell(built, drop.x, drop.y), true, `${name} water blocks`)
    for (const pond of built.ponds) {
      const cells = built.water.filter((cell) => Math.hypot(cell.x + 0.5 - pond.cx, cell.y + 0.5 - pond.cy) < Math.max(pond.rx, pond.ry) + 2)
      assert.ok(cells.length > 4, `${name} pond has cells`)
      let minX = 99
      let maxX = 0
      let minY = 99
      let maxY = 0
      const have = new Set(cells.map((cell) => `${cell.x},${cell.y}`))
      for (const cell of cells) {
        minX = Math.min(minX, cell.x)
        maxX = Math.max(maxX, cell.x)
        minY = Math.min(minY, cell.y)
        maxY = Math.max(maxY, cell.y)
      }
      const corners: [number, number][] = [
        [minX, minY],
        [minX, maxY],
        [maxX, minY],
        [maxX, maxY],
      ]
      assert.ok(
        corners.some(([x, y]) => !have.has(`${x},${y}`)),
        `${name} pond shore is not a filled rectangle`,
      )
    }
  }
})

test('the hero stops on land, just outside every pond, from the north south east and west', () => {
  const dirs = [
    { name: 'north', ox: 0, oy: -1 },
    { name: 'south', ox: 0, oy: 1 },
    { name: 'east', ox: 1, oy: 0 },
    { name: 'west', ox: -1, oy: 0 },
  ]
  for (const [name, built] of [
    ['village', map],
    ['grove', buildGrove()],
  ] as const) {
    assert.ok(built.trees.length >= (name === 'village' ? 23 : 26), `${name} has ${built.trees.length} trees`)
    for (const pond of built.ponds) {
      const poly = pondOutline(pond)
      for (const dir of dirs) {
        const angle = Math.atan2(dir.oy, dir.ox)
        const edge = shoreScale(pond, angle)
        let x = 0
        let y = 0
        let found = false
        for (const side of [0, 0.4, -0.4, 0.8, -0.8]) {
          for (let extra = 0.28; extra <= 1.5; extra += 0.08) {
            const sx = pond.cx + dir.ox * (pond.rx * edge + extra) - dir.oy * side
            const sy = pond.cy + dir.oy * (pond.ry * edge + extra) + dir.ox * side
            if (!canStand(built, sx, sy) || pointInPolygon(poly, sx, sy)) continue
            if (distanceToPolygon(poly, sx, sy) < 0.7) continue
            x = sx
            y = sy
            found = true
            break
          }
          if (found) break
        }
        assert.ok(found, `${name} ${dir.name} has a place to start`)
        const body = newBody(x, y)
        const before = distanceToPolygon(poly, body.x, body.y)
        for (let i = 0; i < 220; i++) step(body, built, { x: -dir.ox, y: -dir.oy }, 1 / 60)
        const dist = distanceToPolygon(poly, body.x, body.y)
        assert.equal(pointInPolygon(poly, body.x, body.y), false, `${name} pond (${pond.cx},${pond.cy}) from the ${dir.name} is in the water at ${body.x.toFixed(2)},${body.y.toFixed(2)}`)
        assert.ok(dist <= 0.55, `${name} from the ${dir.name} stopped ${dist.toFixed(3)} tiles from the shore`)
        assert.ok(dist < before - 0.05, `${name} from the ${dir.name} did not reach the shore (${before.toFixed(3)} to ${dist.toFixed(3)})`)
      }
    }
  }
})

test('the sea shore stops the hero on the sand', () => {
  const body = newBody(map.spawn.x, map.spawn.y)
  for (let i = 0; i < 260; i++) step(body, map, { x: 0, y: 1 }, 1 / 60)
  assert.equal(pointInPolygon(map.island, body.x, body.y), true, 'still on the island')
  const dist = distanceToPolygon(map.island, body.x, body.y)
  assert.ok(dist <= 0.55, `stopped ${dist.toFixed(3)} from the sea`)
})

test('the boardwalk is one connected graph and bridges can be crossed', () => {
  for (const built of [map, buildGrove()]) {
    const ids = new Set(built.graph.nodes.map((node) => node.id))
    const seen = new Set<string>([built.graph.nodes[0].id])
    const queue = [built.graph.nodes[0].id]
    while (queue.length) {
      const id = queue.shift() as string
      for (const edge of built.graph.edges) {
        const next = edge.a === id ? edge.b : edge.b === id ? edge.a : ''
        if (!next || seen.has(next)) continue
        seen.add(next)
        queue.push(next)
      }
    }
    assert.equal(seen.size, ids.size, 'one connected path network')
    const at = (id: string) => built.graph.nodes.find((node) => node.id === id) as { x: number; y: number }
    const segDist = (a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }, d: { x: number; y: number }) => {
      let best = Infinity
      for (let i = 0; i <= 8; i++) {
        const p = { x: a.x + (b.x - a.x) * (i / 8), y: a.y + (b.y - a.y) * (i / 8) }
        const dx = d.x - c.x
        const dy = d.y - c.y
        const l2 = dx * dx + dy * dy || 1
        let t = ((p.x - c.x) * dx + (p.y - c.y) * dy) / l2
        if (t < 0) t = 0
        else if (t > 1) t = 1
        best = Math.min(best, Math.hypot(p.x - (c.x + dx * t), p.y - (c.y + dy * t)))
      }
      return best
    }
    for (let i = 0; i < built.graph.edges.length; i++) {
      for (let j = i + 1; j < built.graph.edges.length; j++) {
        const e1 = built.graph.edges[i]
        const e2 = built.graph.edges[j]
        const share = e1.a === e2.a || e1.a === e2.b || e1.b === e2.a || e1.b === e2.b
        const d = segDist(at(e1.a), at(e1.b), at(e2.a), at(e2.b))
        if (share) assert.ok(d < 0.05, 'edges meet at their shared junction')
        else assert.ok(d > 0.9, `paths overlap (${e1.a}-${e1.b} and ${e2.a}-${e2.b} are ${d.toFixed(2)} apart)`)
      }
    }
    assert.ok(built.bridges.length >= 1)
    for (const bridge of built.bridges) {
      const dx = bridge.x2 - bridge.x1
      const dy = bridge.y2 - bridge.y1
      const len = Math.hypot(dx, dy) || 1
      const nx = -dy / len
      const ny = dx / len
      let crossed = false
      for (let i = 2; i <= 19; i++) {
        const t = i / 20
        const x = bridge.x1 + dx * t
        const y = bridge.y1 + dy * t
        const deck = canStand(built, x, y)
        const left = canStand(built, x + nx * 1.15, y + ny * 1.15)
        const right = canStand(built, x - nx * 1.15, y - ny * 1.15)
        if (deck && !left && !right) crossed = true
      }
      assert.equal(crossed, true, 'a span of the bridge is walkable with water on both sides')
      assert.ok(findPath(built, { x: bridge.x1, y: bridge.y1 }, { x: bridge.x2, y: bridge.y2 }).length > 0, 'can walk across the bridge')
    }
  }
})

test('buildings stay off the water and off the boardwalk', () => {
  const distLine = (ax: number, ay: number, bx: number, by: number, x: number, y: number) => {
    const dx = bx - ax
    const dy = by - ay
    const l2 = dx * dx + dy * dy || 1
    let t = ((x - ax) * dx + (y - ay) * dy) / l2
    if (t < 0) t = 0
    else if (t > 1) t = 1
    return Math.hypot(x - (ax + dx * t), y - (ay + dy * t))
  }
  const centreDist = (built: ReturnType<typeof buildMap>, x: number, y: number) => {
    let best = Infinity
    for (const road of built.roads) {
      const line = roadLine(road)
      for (let i = 0; i < line.length - 1; i++) {
        const d = distLine(line[i].x, line[i].y, line[i + 1].x, line[i + 1].y, x, y)
        if (d < road.half) best = Math.min(best, d)
        else best = Math.min(best, d)
        if (d < road.half + 1e-6) return d
      }
    }
    for (const bridge of built.bridges) {
      const d = distLine(bridge.x1, bridge.y1, bridge.x2, bridge.y2, x, y)
      if (d < bridge.half + 1e-6) return d
      best = Math.min(best, d)
    }
    return best
  }
  const wet = (built: ReturnType<typeof buildMap>, x: number, y: number) =>
    !pointInPolygon(built.island, x, y) || built.ponds.some((pond) => insidePond(pond, x, y))
  const footprint: Record<string, [number, number]> = {
    lighthouse: [0.83, 0.37],
    treehouse: [0.54, 0.24],
    falls: [0.6, 0.27],
    gazebo: [0.41, 0.18],
  }
  for (const [name, built] of [
    ['village', map],
    ['grove', buildGrove()],
  ] as const) {
    for (const house of built.houses) {
      for (let dy = 0; dy < 3; dy++) {
        for (let dx = 0; dx < 3; dx++) {
          const x = house.x + dx + 0.5
          const y = house.y + dy + 0.5
          assert.equal(wet(built, x, y), false, `${name} hut at ${house.x},${house.y} sits in the water`)
          const along = centreDist(built, x, y)
          assert.ok(along >= 0.5, `${name} hut at ${house.x},${house.y} is ${along.toFixed(2)} from a path centre`)
        }
      }
    }
    for (const prop of built.props) {
      const size = footprint[prop.kind]
      if (!size) continue
      const [hw, hh] = size
      const samples: [number, number][] = [
        [0, 0],
        [hw, 0],
        [-hw, 0],
        [0, hh],
        [0, -hh],
      ]
      for (const [dx, dy] of samples) {
        const x = prop.x + dx
        const y = prop.y + dy
        assert.equal(wet(built, x, y), false, `${name} ${prop.kind} footprint is in the water`)
        const along = centreDist(built, x, y)
        assert.ok(along >= 0.5, `${name} ${prop.kind} is ${along.toFixed(2)} from a path centre`)
      }
    }
  }
})

test('holding one cardinal key walks every bridge end to end', () => {
  for (const [name, built] of [
    ['village', map],
    ['grove', buildGrove()],
  ] as const) {
    for (const bridge of built.bridges) {
      const dx = bridge.x2 - bridge.x1
      const dy = bridge.y2 - bridge.y1
      const len = Math.hypot(dx, dy) || 1
      const input = Math.abs(dx) >= Math.abs(dy) ? { x: Math.sign(dx) || 1, y: 0 } : { x: 0, y: Math.sign(dy) || 1 }
      const body = newBody(bridge.x1, bridge.y1)
      let best = 0
      const frames = Math.ceil((len / MAX_SPEED) * 60 * 3)
      for (let i = 0; i < frames; i++) {
        step(body, built, input, 1 / 60)
        const t = ((body.x - bridge.x1) * dx + (body.y - bridge.y1) * dy) / (len * len)
        if (t > best) best = t
      }
      assert.ok(best > 0.92, `${name} bridge held ${input.x},${input.y} only reached ${best.toFixed(2)}`)
    }
  }
})

test('the hero can walk each bridge end to end in one direction', () => {
  for (const [name, built] of [
    ['village', map],
    ['grove', buildGrove()],
  ] as const) {
    for (const bridge of built.bridges) {
      const dx = bridge.x2 - bridge.x1
      const dy = bridge.y2 - bridge.y1
      const len = Math.hypot(dx, dy) || 1
      const body = newBody(bridge.x1, bridge.y1)
      let best = 0
      const frames = Math.ceil((len / MAX_SPEED) * 60 * 2.2)
      for (let i = 0; i < frames; i++) {
        step(body, built, { x: dx / len, y: dy / len }, 1 / 60)
        const t = ((body.x - bridge.x1) * dx + (body.y - bridge.y1) * dy) / (len * len)
        if (t > best) best = t
      }
      assert.ok(best > 0.92, `${name} bridge ${bridge.x1.toFixed(1)},${bridge.y1.toFixed(1)} only reached ${best.toFixed(2)}`)
    }
  }
})

test('every sailboat floats in the sea, a tile clear of land', () => {
  for (const [name, built] of [
    ['village', map],
    ['grove', buildGrove()],
  ] as const) {
    const boats = built.props.filter((prop) => prop.kind === 'boat')
    assert.ok(boats.length >= 3, `${name} has sailboats`)
    for (const boat of boats) {
      assert.equal(
        sailboatInSea(built.island, built.ponds, boat.x, boat.y, boat.scale),
        true,
        `${name} boat at ${boat.x.toFixed(1)},${boat.y.toFixed(1)} is on the land`,
      )
    }
  }
})

test('letter holders stay 3.5 tiles apart and decor stays off their plaques', () => {
  for (const [name, built] of [
    ['village', map],
    ['grove', buildGrove()],
  ] as const) {
    const letters = built.letters
    for (let i = 0; i < letters.length; i++) {
      for (let j = i + 1; j < letters.length; j++) {
        const d = Math.hypot(letters[i].x - letters[j].x, letters[i].y - letters[j].y)
        assert.ok(d >= 3.5, `${name} ${letters[i].letter} and ${letters[j].letter} are ${d.toFixed(2)} apart`)
      }
    }
    const reach = (kind: string) => {
      if (kind === 'palm') return 1.45
      if (kind === 'leaf') return 1.2
      if (kind === 'bush') return 0.85
      if (kind === 'lighthouse') return 1.2
      if (kind === 'treehouse') return 1.9
      if (kind === 'falls') return 1.45
      if (kind === 'gazebo') return 1.2
      if (kind === 'hut') return 1.35
      if (kind === 'flowers') return 0.55
      if (kind === 'shell') return 0.6
      return 0.75
    }
    const decorKind = (tile: number) => (tile === 2 ? 'flowers' : tile === 33 ? 'shell' : tile === 32 ? 'coral' : 'rock')
    const props = [
      ...built.trees.map((tree) => ({ x: tree.x + 0.5, y: tree.y + 0.5, kind: tree.kind })),
      ...built.bushes.map((bush) => ({ x: bush.x + 0.5, y: bush.y + 0.5, kind: 'bush' })),
      ...built.decor.map((decor) => ({ x: decor.x + 0.5, y: decor.y + 0.5, kind: decorKind(decor.tile) })),
      ...built.houses.map((house) => ({ x: house.x + 1.5, y: house.y + 1.5, kind: 'hut' })),
      ...built.props
        .filter((prop) => prop.kind !== 'boat' && prop.kind !== 'dock')
        .map((prop) => ({ x: prop.x, y: prop.y, kind: prop.kind })),
    ]
    for (const prop of props) {
      const need = reach(prop.kind) + 0.85
      for (const cell of letters) {
        const d = Math.hypot(prop.x - (cell.x + 0.5), prop.y - (cell.y + 0.5))
        assert.ok(d >= need, `${name} ${prop.kind} at ${prop.x.toFixed(1)},${prop.y.toFixed(1)} is ${d.toFixed(2)} from ${cell.letter}, need ${need.toFixed(2)}`)
      }
    }
  }
})

test('every letter theme is large enough to read on its holder', () => {
  const themes = listThemes()
  assert.ok(themes.length >= 2)
  const ids = new Set<string>()
  for (const theme of themes) {
    assert.equal(theme.readable, true)
    assert.ok(theme.letter >= MIN_LETTER)
    assert.ok(theme.hit >= MIN_HIT)
    if (theme.contrast === 'light-on-dark') {
      assert.ok(isLightInk(theme.ink), `${theme.id} letter should be light`)
      assert.ok(isDarkInk(theme.stroke), `${theme.id} stroke should be dark`)
    } else {
      assert.ok(isDarkInk(theme.ink), `${theme.id} letter should be dark`)
      assert.ok(isLightInk(theme.stroke), `${theme.id} stroke should be light`)
    }
    ids.add(theme.id)
  }
  assert.ok(ids.has('coconut'))
  assert.ok(ids.has('shell'))
  for (const cell of map.letters) assert.equal(cell.theme, 'coconut')
  for (const cell of buildGrove().letters) assert.equal(cell.theme, 'shell')
  for (const theme of themes) {
    assert.ok(theme.letter * IPAD_CSS_PER_TILE >= 28, `${theme.id} is under 28 CSS px on iPad`)
  }
  for (const name of ['coconut', 'shell_scallop'] as const) {
    const across = holderTiles(name)
    assert.ok(across >= 0.9 && across <= 1.1, `${name} is ${across} tiles across`)
  }
})

test('only the current letter holder is visible', () => {
  const letters = map.letters
  assert.equal(lettersToDraw(letters, null).length, 0)
  const shown = lettersToDraw(letters, 'C')
  assert.deepEqual(shown.map((cell) => cell.letter), ['C'])
  assert.equal(lettersToDraw(buildGrove().letters, 'M').length, 1)
  const next = letters.find((cell) => cell.letter === 'B')
  const here = letters.find((cell) => cell.letter === 'A')
  assert.ok(next && here)
  assert.ok(Math.hypot(next.x - here.x, next.y - here.y) >= 3.5)
})

test('a hut visit can be entered, played, and left at the door', () => {
  for (const built of [map, buildGrove()]) {
    const doors = buildingDoors(built)
    assert.ok(doors.filter((door) => door.kind === 'hut').length >= 2)
    for (const door of doors) assert.equal(canStand(built, door.x, door.y), true, door.id)
    const hut = doors.find((door) => door.kind === 'hut')
    assert.ok(hut)
    assert.equal(doorUnderfoot(doors, hut.x, hut.y)?.id, hut.id)
    let visit = startVisit(hut, () => 0.1)
    assert.equal(visit.done, false)
    const first = visit.rounds[0]
    visit = chooseCard(visit, first.cards.indexOf(first.target), () => 0.2)
    assert.equal(visit.message, 'yes')
    assert.equal(visit.index, 1)
    const wrong = visit.rounds[1].cards.findIndex((card) => card !== visit.rounds[1].target)
    visit = { ...visit, wait: 0, message: '' }
    visit = chooseCard(visit, wrong, () => 0.3)
    assert.equal(visit.message, 'try')
    assert.equal(visit.index, 1)
    assert.equal(visit.faded, wrong)
    for (let n = 1; n < HUT_ROUNDS; n++) {
      visit = { ...visit, wait: 0, message: '', faded: null }
      const round = visit.rounds[visit.index]
      visit = chooseCard(visit, round.cards.indexOf(round.target), () => 0.4)
    }
    assert.equal(visit.done, true)
    assert.equal(visit.message, 'reward')
    assert.equal(visit.door.x, hut.x)
    visit = tickVisit({ ...visit, message: 'yes', wait: 0.2, done: false }, 0.2)
    assert.equal(visit.message, '')
  }
  const rng = () => 0.05
  for (let i = 0; i < 40; i++) {
    const round = makeHutRound(rng, 0)
    const confusable = round.cards.filter((card) => 'BDPQ'.includes(card))
    assert.ok(confusable.length <= 1, round.cards.join(''))
  }
})

test('the market stall is on land, off the water, and off the roads', () => {
  const stall = map.props.find((prop) => prop.kind === 'market')
  assert.ok(stall)
  assert.equal(pointInPolygon(map.island, stall.x, stall.y), true)
  assert.equal(map.ponds.some((pond) => insidePond(pond, stall.x, stall.y)), false)
  let nearest = Infinity
  for (const road of map.roads) {
    const line = roadLine(road)
    for (let i = 0; i < line.length - 1; i++) {
      const ax = line[i].x
      const ay = line[i].y
      const bx = line[i + 1].x
      const by = line[i + 1].y
      const dx = bx - ax
      const dy = by - ay
      const l2 = dx * dx + dy * dy || 1
      let t = ((stall.x - ax) * dx + (stall.y - ay) * dy) / l2
      if (t < 0) t = 0
      else if (t > 1) t = 1
      nearest = Math.min(nearest, Math.hypot(stall.x - (ax + dx * t), stall.y - (ay + dy * t)))
    }
  }
  assert.ok(nearest >= 0.5, `stall is ${nearest.toFixed(2)} from a path centre`)
  const door = buildingDoors(map).find((item) => item.kind === 'market')
  assert.ok(door)
  assert.equal(canStand(map, door.x, door.y), true)
  assert.ok(findPath(map, map.spawn, door).length > 0)
})

test('market cards grow from 9 to 12 and stay big enough to tap', () => {
  assert.equal(gridSize('market', 0), 9)
  assert.equal(gridSize('market', 2), 9)
  assert.equal(gridSize('market', 3), 12)
  assert.equal(gridSize('hut', 5), 3)
  assert.ok(gridCardCssPx(768, 4) >= 44)
  assert.ok(gridCardCssPx(768, 3) >= 44)
  const door = { id: 'market', kind: 'market' as const, x: 1, y: 1 }
  let visit = startVisit(door, () => 0.2)
  assert.equal(visit.rounds[0].cards.length, 9)
  const round = visit.rounds[0]
  visit = chooseCard(visit, round.cards.indexOf(round.target), () => 0.3)
  visit = { ...visit, streak: 3, wait: 0, message: '' }
  const next = visit.rounds[visit.index]
  visit = chooseCard(visit, next.cards.indexOf(next.target), () => 0.4)
  assert.equal(visit.rounds[visit.index].cards.length, 12)
  const early = makeHutRound(() => 0.15, 0, 9)
  assert.ok(early.cards.filter((card) => 'BDPQ'.includes(card)).length <= 1)
})

test('market cards stay above the exit on an iPad mini and a desktop window', () => {
  const layouts = [
    { cssW: 768, cssH: 1024, dpr: 1.25 },
    { cssW: 1280, cssH: 800, dpr: 1 },
  ]
  for (const layout of layouts) {
    const cap = layout.cssH > 720 ? 720 / layout.cssH : 1
    const canvasW = Math.round(layout.cssW * cap * layout.dpr)
    const canvasH = Math.round(layout.cssH * cap * layout.dpr)
    const bannerY = Math.max(78, canvasH * 0.1)
    const bannerH = Math.max(72, canvasH * 0.09)
    const exitH = Math.max(64, canvasH * 0.08)
    const exitTop = canvasH - exitH - 28
    const top = bannerY + bannerH + 18
    for (const count of [9, 12]) {
      const size = gridCardSize(canvasW, layout.cssW, count, top, exitTop)
      const css = size.w / (canvasW / layout.cssW)
      assert.ok(css >= 44, `${count} cards are ${css.toFixed(1)} css px on ${layout.cssW}`)
      const bottom = top + size.rows * size.h + (size.rows - 1) * size.gap
      assert.ok(bottom <= exitTop, `${count} cards end at ${bottom.toFixed(0)} and the exit starts at ${exitTop.toFixed(0)}`)
    }
  }
})

test('phonics levels unlock in order and use satpin sounds then cvc words', () => {
  assert.deepEqual(soundRound(), PHONEME_ORDER.slice(0, SOUND_COUNT))
  assert.deepEqual(soundRound().slice(0, 8), ['S', 'A', 'T', 'P', 'I', 'N', 'M', 'D'])
  assert.equal(levelOpen(1, { level1: false, level2: false, level3: false }), true)
  assert.equal(levelOpen(2, { level1: false, level2: false, level3: false }), false)
  assert.equal(levelOpen(3, { level1: true, level2: true, level3: false }), true)
  assert.equal(levelOpen(4, { level1: true, level2: true, level3: false }), false)
  assert.equal(levelOpen(4, { level1: true, level2: true, level3: true }), true)
  const taught = new Set(soundRound())
  for (const word of CVC_WORDS) {
    assert.equal(word.letters.join('').toLowerCase(), word.word)
    for (const letter of word.letters) assert.ok(taught.has(letter), letter)
    assert.equal(/[aeiou]/.test(word.word[1]), true)
  }
  const world = buildPhonicsWorld()
  assert.ok((world.biomes ?? []).some((biome) => biome.name === 'desert'))
  assert.ok((world.biomes ?? []).some((biome) => biome.name === 'forest'))
  assert.ok(world.bridges.length >= 1)
  for (const cell of world.letters) {
    assert.equal(pointInPolygon(world.island, cell.x + 0.5, cell.y + 0.5), true, cell.letter)
    assert.equal(canStand(world, cell.x + 0.5, cell.y + 0.5), true, cell.letter)
  }
  assert.equal(world.letters.filter((cell) => cell.area === 'desert').length, 8)
  assert.equal(world.letters.filter((cell) => cell.area === 'forest').length, 7)
  assert.equal(canStand(world, world.spawn.x, world.spawn.y), true)
  assert.equal(canStand(world, PHONICS_FOREST_SPAWN.x, PHONICS_FOREST_SPAWN.y), true)
  assert.ok(world.trees.length >= 24, `trees ${world.trees.length}`)
  assert.ok(world.bushes.length >= 10, `bushes ${world.bushes.length}`)
  assert.ok(world.ponds.length >= 3)
  assert.ok(world.houses.length >= 1)
  assert.ok(world.props.some((prop) => prop.kind === 'treehouse'))
  const seen = new Set<string>([world.graph.nodes[0].id])
  const queue = [world.graph.nodes[0].id]
  while (queue.length) {
    const id = queue.shift() as string
    for (const edge of world.graph.edges) {
      const next = edge.a === id ? edge.b : edge.b === id ? edge.a : ''
      if (!next || seen.has(next)) continue
      seen.add(next)
      queue.push(next)
    }
  }
  assert.equal(seen.size, world.graph.nodes.length)
})

test('path curves do not kink into notches', () => {
  for (const built of [map, buildGrove(), buildPhonicsWorld()]) {
    for (const road of built.roads) {
      const line = roadLine(road)
      for (let i = 1; i < line.length - 1; i++) {
        const ax = line[i].x - line[i - 1].x
        const ay = line[i].y - line[i - 1].y
        const bx = line[i + 1].x - line[i].x
        const by = line[i + 1].y - line[i].y
        const la = Math.hypot(ax, ay)
        const lb = Math.hypot(bx, by)
        if (la < 1e-4 || lb < 1e-4) continue
        const dot = (ax * bx + ay * by) / (la * lb)
        assert.ok(dot > 0.8, `road kink ${dot.toFixed(3)}`)
      }
    }
  }
})

test('diagonal input is not faster than straight input', () => {
  const d = normalise(1, 1)
  assert.ok(Math.abs(Math.hypot(d.x, d.y) - 1) < 1e-9)
  const a = newBody(20.5, 20)
  const b = newBody(20.5, 20)
  for (let i = 0; i < 60; i++) {
    step(a, map, { x: 0, y: -1 }, 1 / 60)
    step(b, map, { x: 1, y: -1 }, 1 / 60)
  }
  assert.ok(Math.hypot(b.vx, b.vy) <= MAX_SPEED + 1e-9)
  assert.ok(Math.abs(Math.hypot(a.vx, a.vy) - Math.hypot(b.vx, b.vy)) < 1e-6)
})

test('movement accelerates, stops quickly, and faces the way it moves', () => {
  const b = newBody(20.5, 20)
  step(b, map, { x: 1, y: 0 }, 1 / 60)
  assert.ok(b.vx > 0 && b.vx < MAX_SPEED, 'eases in')
  for (let i = 0; i < 30; i++) step(b, map, { x: 1, y: 0 }, 1 / 60)
  assert.equal(b.vx, MAX_SPEED)
  assert.equal(b.facing, 'right')
  for (let i = 0; i < 12; i++) step(b, map, { x: 0, y: 0 }, 1 / 60)
  assert.equal(b.vx, 0, 'stops within 0.2 s')
})

test('walls block, and the hero slides along them', () => {
  // Walk into the top border while also pushing right: y is stopped, x keeps going.
  const b = newBody(10.5, 2.4)
  const x0 = b.x
  for (let i = 0; i < 90; i++) step(b, map, { x: 1, y: -1 }, 1 / 60)
  assert.ok(b.y >= 2, 'did not enter the border')
  assert.ok(b.x > x0 + 1, 'slid sideways along the wall')
})

test('houses are solid and the hero cannot walk through one', () => {
  const h = map.houses[0]
  const b = newBody(h.x + 1.5, h.y + 4.2)
  for (let i = 0; i < 120; i++) step(b, map, { x: 0, y: -1 }, 1 / 60)
  assert.ok(b.y >= h.y + 3, 'stopped at the house wall')
})

test('findPath snaps a tap on a tree or house to the nearest open cell', () => {
  const h = map.houses[0]
  const p = findPath(map, map.spawn, { x: h.x + 1.5, y: h.y + 1.5 })
  assert.ok(p.length > 0)
  const end = p[p.length - 1]
  assert.ok(!isSolidCell(map, Math.floor(end.x), Math.floor(end.y)))
})

test('camera follows smoothly and never shows outside the map', () => {
  const cam = { x: 0, y: 0 }
  clampCamera(cam, 13, 9.75, map)
  assert.equal(cam.x, 6.5)
  assert.equal(cam.y, 9.75 / 2)
  const t = { x: 30, y: 20 }
  followCamera(cam, t, 13, 9.75, map, 1 / 60)
  assert.ok(cam.x > 6.5 && cam.x < 30, 'moves toward the target, not instantly')
  for (let i = 0; i < 300; i++) followCamera(cam, t, 13, 9.75, map, 1 / 60)
  assert.ok(Math.abs(cam.x - 30) < 0.01)
  const far = { x: 500, y: 500 }
  for (let i = 0; i < 300; i++) followCamera(cam, far, 13, 9.75, map, 1 / 60)
  assert.ok(cam.x <= MAP_W - 6.5 + 1e-9 && cam.y <= MAP_H - 9.75 / 2 + 1e-9)
  // Frame-rate independence: 1 s at 30 fps equals 1 s at 120 fps.
  const a = { x: 10, y: 10 }
  const c = { x: 10, y: 10 }
  for (let i = 0; i < 30; i++) followCamera(a, { x: 20, y: 10 }, 13, 9.75, map, 1 / 30)
  for (let i = 0; i < 120; i++) followCamera(c, { x: 20, y: 10 }, 13, 9.75, map, 1 / 120)
  assert.ok(Math.abs(a.x - c.x) < 1e-6)
})

test('coins are collected once and stops need a short dwell', () => {
  const coins = [{ x: 10, y: 10 }, { x: 15, y: 15 }]
  const b = newBody(10.5, 10.5)
  assert.equal(takeCoins(coins, b).length, 1)
  assert.equal(takeCoins(coins, b).length, 0)
  assert.equal(coins.length, 1)

  const spot = map.spots[0]
  const on = newBody(spot.x + 0.5, spot.y + 0.5)
  assert.equal(spotUnderfoot(map, on)?.id, spot.id)
  let st: { id: typeof spot.id | null; t: number } = { id: null, t: 0 }
  let fired = false
  for (let i = 0; i < 60 && !fired; i++) {
    const r = dwell(st, spot, false, 0.05)
    st = { id: r.id, t: r.t }
    fired = r.fire
  }
  assert.ok(fired)
  assert.ok(st.t >= DWELL_SECONDS)
  assert.equal(dwell(st, null, false, 0.05).t, 0, 'leaving resets')
  assert.equal(dwell({ id: null, t: 0 }, spot, true, 5).fire, false, 'locked stop never fires')
})

test('every house, tree, and sign is solid', () => {
  for (const house of map.houses) {
    for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) assert.ok(isSolidCell(map, house.x + dx, house.y + dy))
  }
  for (const tree of map.trees) assert.ok(isSolidCell(map, tree.x, tree.y))
  assert.ok(map.signs.length >= 1)
  for (const sign of map.signs) assert.ok(isSolidCell(map, sign.x, sign.y))
})

test('sound hunt offers three distinct letters and does not repeat an answer', () => {
  const rng = mulberry32(4)
  let previous: string | null = null
  for (let i = 0; i < 12; i++) {
    const item = nextHuntItem(rng, previous)
    assert.ok(huntChoicesDistinct(item))
    assert.notEqual(item.answer, previous)
    previous = item.answer
  }
})

test('a hunt round counts only right answers', () => {
  assert.deepEqual(advanceHunt(0, false), { correct: 0, done: false })
  assert.deepEqual(advanceHunt(2, true), { correct: 0, done: true })
  assert.deepEqual(advanceHunt(1, true), { correct: 2, done: false })
})

test('an old save gains world defaults and a hero choice can be stored', () => {
  const save = loadSave('{"sessionMinutes":10,"letters":{"mastered":false,"correctInARow":0,"answered":0,"correct":0}}')
  assert.equal(save.world.stars, 0)
  assert.equal(save.world.hero, null)
  assert.deepEqual(save.world.stickers, [])
  const next = emptySave()
  next.world.hero = 'girl'
  const again = loadSave(JSON.stringify(next))
  assert.equal(again.world.hero, 'girl')
})

test('reward targets are boards, balloons, or pumpkins, never animals', () => {
  assert.equal(isAllowedTarget('balloon'), true)
  assert.equal(isAllowedTarget('pumpkin'), true)
  assert.equal(isAllowedTarget('board'), true)
  assert.equal(isAllowedTarget('deer'), false)
  assert.equal(isAllowedTarget('bird'), false)
})

test('hero frames stay in one direction column', () => {
  const right0 = heroSource('right', 0)
  const right1 = heroSource('right', 1)
  assert.equal(right0.sx, 32)
  assert.equal(right0.sy, 0)
  assert.equal(right1.sx, right0.sx)
  assert.equal(right1.sy, 16)
  assert.notEqual(heroSource('down', 1).sx, heroSource('left', 1).sx)
})

test('a finished reward stands the hero south of the meadow spot', () => {
  const stand = rewardStandOff({ x: 20, y: 5 })
  assert.ok(stand.y > 5)
  assert.notEqual(Math.floor(stand.y), 5)
})

test('the meadow opens after the first few letters and the lesson doors are gone', () => {
  assert.equal(meadowOpen(0), false)
  assert.equal(meadowOpen(2), false)
  assert.equal(meadowOpen(3), true)
  assert.deepEqual(map.spots.map((spot) => spot.id), ['reward'])
})

test('sand lies between the grass and the sea along the coast', () => {
  const world = buildPhonicsWorld()
  const outer = organicShore(world.island)
  const inner = beachInner(outer)
  assert.equal(outer.length, inner.length)
  for (let i = 0; i < inner.length; i++) {
    const grass = inner[i]
    assert.ok(pointInPolygon(outer, grass.x, grass.y), `grass vertex ${i} is on the island`)
    assert.ok(distanceToPolygon(outer, grass.x, grass.y) >= BEACH_MIN - 0.05, `grass vertex ${i} keeps a beach`)
    const next = inner[(i + 1) % inner.length]
    const mid = { x: (grass.x + next.x) / 2, y: (grass.y + next.y) / 2 }
    assert.ok(pointInPolygon(outer, mid.x, mid.y), `grass edge ${i} stays on land`)
    assert.ok(distanceToPolygon(outer, mid.x, mid.y) >= BEACH_MIN - 0.08, `grass edge ${i} keeps a beach`)
  }
  for (let i = 0; i < outer.length; i += 3) {
    const shore = outer[i]
    const grass = inner[i]
    const dx = grass.x - shore.x
    const dy = grass.y - shore.y
    const len = Math.hypot(dx, dy) || 1
    const sand = { x: shore.x + (dx / len) * 0.2, y: shore.y + (dy / len) * 0.2 }
    assert.equal(pointInPolygon(inner, sand.x, sand.y), false, `sample ${i} is sand, not grass`)
  }
})

test('holding right off the east meadow bridge reaches the cottage trail', () => {
  const world = buildPhonicsWorld()
  const pond = world.ponds.find((item) => Math.abs(item.cy - 34.2) < 0.2)
  assert.ok(pond)
  const right = newBody(53.8, 34.2)
  for (let i = 0; i < 50; i++) step(right, world, { x: 1, y: 0 }, 1 / 30)
  assert.ok(right.x > 54.6, `right stopped at ${right.x.toFixed(2)}`)
  const diagonal = newBody(53.8, 34.2)
  for (let i = 0; i < 50; i++) step(diagonal, world, { x: 1, y: -1 }, 1 / 30)
  assert.ok(diagonal.x > 54.4 && diagonal.y < 33.2, `diagonal stopped at ${diagonal.x.toFixed(2)},${diagonal.y.toFixed(2)}`)
  const cross = newBody(46.2, 34.2)
  for (let i = 0; i < 80; i++) step(cross, world, { x: 1, y: 0 }, 1 / 30)
  assert.ok(cross.x > 53.2, `bridge cross stopped at ${cross.x.toFixed(2)}`)
  const side = newBody(50, 34.2)
  for (let i = 0; i < 40; i++) step(side, world, { x: 0, y: 1 }, 1 / 30)
  assert.ok(side.y < 35.1, `walked into the pond at ${side.y.toFixed(2)}`)
  assert.equal(canStand(world, 50, 35.4), false)
})

test('the oasis blocks walking the way the sea does', () => {
  const world = buildPhonicsWorld()
  const oasis = world.ponds.find((pond) => pond.cx < 30 && pond.cy < 22)
  assert.ok(oasis)
  assert.equal(canStand(world, oasis.cx, oasis.cy), false)
  assert.equal(canStand(world, 4, 4), false)
  let dry = oasis.cx + 2
  while (dry < oasis.cx + 5 && !canStand(world, dry, oasis.cy)) dry += 0.15
  assert.equal(canStand(world, dry, oasis.cy), true)
  const body = newBody(dry, oasis.cy)
  for (let i = 0; i < 90; i++) step(body, world, { x: -1, y: 0 }, 1 / 30)
  assert.equal(insidePond(oasis, body.x, body.y), false)
  assert.equal(canStand(world, body.x, body.y), true)
})
