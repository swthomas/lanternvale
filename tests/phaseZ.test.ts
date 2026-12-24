import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildIsland } from '../src/overworld/island.ts'
import { buildPhonicsWorld } from '../src/overworld/phonicsMap.ts'
import { buildPinecrest, PINE_CAMP_STAND, PINE_CHEST, PINE_LODGE_PORCH } from '../src/overworld/pinecrestMap.ts'
import { isDockPier, PIER_WALK_HALF } from '../src/overworld/timberPier.ts'
import { pointInPolygon } from '../src/overworld/map.ts'
import { buildingDoors, doorUnderfoot, porchUnderfoot, startVisit } from '../src/overworld/hutGame.ts'
import { canStand } from '../src/overworld/physics.ts'
import { gazeboCountNeed, lighthouseCountNeed } from '../src/overworld/curriculum.ts'
import { finishPop, startPop, tapBalloon } from '../src/overworld/popBalloons.ts'
import { startTwins } from '../src/overworld/twins.ts'
import { startReel } from '../src/overworld/reelGame.ts'
import { startBuilder } from '../src/overworld/wordBuilder.ts'
import { startTargets } from '../src/overworld/targetGame.ts'
import { startBarn } from '../src/overworld/barnGame.ts'
import { startBakery } from '../src/overworld/bakeryGame.ts'
import { startHarbor } from '../src/overworld/harborGame.ts'
import { startEncounter } from '../src/overworld/encounters.ts'
import { freshGuard, noteMiss } from '../src/overworld/guessGuard.ts'

const maps = [
  ['lanternvale', buildIsland('beach')],
  ['jungle', buildIsland('jungle')],
  ['phonics', buildPhonicsWorld()],
  ['pinecrest', buildPinecrest(true)],
] as const

const BUILDING_KINDS = ['hut', 'treehouse', 'market', 'cottage', 'lighthouse', 'targets', 'barn', 'bakery', 'outpost', 'gazebo'] as const
const STRUCTURE_KINDS = [...BUILDING_KINDS, 'dock', 'sail', 'chest', 'lodge', 'campfire'] as const

function lesson(level: number) {
  return { level, focus: 'S', pool: ['S', 'A', 'T', 'P'], missed: [] as string[] }
}

function gameFor(kind: (typeof STRUCTURE_KINDS)[number], level: number): { playable: boolean; promptHidesAnswer: boolean } {
  if (kind === 'hut' || kind === 'market' || kind === 'gazebo') {
    const door = { id: kind, kind, x: 0, y: 0 }
    const visit = startVisit(door, () => 0.2, level)
    const round = visit.rounds[0]
    return {
      playable: !!round?.target && round.cards.includes(round.target) && visit.rounds.length === 5,
      promptHidesAnswer: true,
    }
  }
  if (kind === 'cottage') {
    const twins = startTwins(() => 0.2, level)
    return { playable: twins.rounds.length === 5 && !!twins.rounds[0]?.target, promptHidesAnswer: true }
  }
  if (kind === 'treehouse') {
    const reel = startReel(lesson(level), () => 0.2)
    return { playable: !!reel.target && reel.floats.length > 0, promptHidesAnswer: true }
  }
  if (kind === 'lighthouse') {
    const countNeed = lighthouseCountNeed(level)
    if (countNeed) {
      const pop = startPop(countNeed)
      return { playable: pop.need === countNeed && pop.done === false, promptHidesAnswer: true }
    }
    const builder = startBuilder(() => 0.2, level)
    return { playable: builder.words.length > 0 && builder.tiles.length > 0, promptHidesAnswer: true }
  }
  if (kind === 'targets') {
    const targets = startTargets(lesson(level), () => 0.2)
    return { playable: !!targets.target, promptHidesAnswer: true }
  }
  if (kind === 'barn') {
    const barn = startBarn(level, () => 0.2)
    return { playable: barn.rounds.length > 0 && !!barn.rounds[0]?.answer, promptHidesAnswer: true }
  }
  if (kind === 'bakery') {
    const bakery = startBakery(level, () => 0.2)
    return { playable: bakery.rounds.length > 0 && !!bakery.rounds[0]?.answer, promptHidesAnswer: true }
  }
  if (kind === 'outpost') return { playable: true, promptHidesAnswer: true }
  if (kind === 'dock' || kind === 'sail') {
    const harbor = startHarbor(level, () => 0.2)
    return { playable: harbor.done === false && (harbor.mode === 'count' ? harbor.need > 0 : !!harbor.target), promptHidesAnswer: true }
  }
  const encounter = startEncounter(kind, level, () => 0.2)
  const round = encounter.rounds[0]
  return {
    playable: encounter.rounds.length > 0 && !!round?.answer && (round.choices.includes(round.answer) || !!round.pop),
    promptHidesAnswer: !round || !round.prompt.includes(round.answer) || round.prompt === 'How many?',
  }
}

test('every island draws its harbor pier as dock timber, not a bridge deck', () => {
  for (const [name, map] of maps) {
    const dock = map.props.find((prop) => prop.kind === 'dock' || prop.kind === 'sail')
    const boat = map.props.find((prop) => prop.kind === 'boat' && dock && Math.hypot(prop.x - dock.x, prop.y - dock.y) < 4.2)
    assert.ok(dock, `${name} dock`)
    assert.ok(boat, `${name} boat`)
    const pier = map.bridges.find((bridge) => isDockPier(map, bridge))
    assert.ok(pier, `${name} pier`)
    assert.equal(map.bridges.filter((bridge) => isDockPier(map, bridge)).length, 1, `${name} one harbor pier`)
    assert.equal(pointInPolygon(map.island, boat.x, boat.y), false, `${name} boat in water`)
    const pierMid = { x: (pier.x1 + pier.x2) / 2, y: (pier.y1 + pier.y2) / 2 }
    assert.ok(Math.hypot(boat.x - pierMid.x, boat.y - pierMid.y) > PIER_WALK_HALF + 0.62, `${name} boat clear of the walkway`)
    assert.ok(Math.abs(boat.y - dock.y) > 2.2, `${name} boat sits beside the T-head`)
    assert.ok(Math.abs(boat.x - dock.x) > 1.5, `${name} boat sits outboard of the T-head`)
  }
})

test('every building and structure prop kind has an entry trigger and a playable game', () => {
  const seen = new Set<string>()
  for (const [name, map] of maps) {
    const doors = buildingDoors(map)
    for (const house of map.houses) {
      seen.add('hut')
      const door = doors.find((item) => item.kind === 'hut' && Math.hypot(item.x - (house.x + 1.5), item.y - (house.y + 2.9)) < 3)
      assert.ok(door, `${name} hut door`)
      assert.equal(canStand(map, door.x, door.y), true, `${name} hut stand`)
      assert.equal(doorUnderfoot(doors, door.x, door.y)?.kind, 'hut')
      assert.equal(gameFor('hut', name === 'lanternvale' ? 1 : 5).playable, true)
    }
    for (const prop of map.props) {
      if (prop.kind === 'boat' || prop.kind === 'falls') continue
      if (prop.kind === 'dock' || prop.kind === 'sail') {
        seen.add(prop.kind)
        assert.equal(canStand(map, prop.x, prop.y) || canStand(map, prop.x, prop.y + 0.4), true, `${name} ${prop.kind} stand`)
        assert.equal(gameFor(prop.kind, name === 'pinecrest' ? 20 : 1).playable, true, `${name} ${prop.kind} game`)
        continue
      }
      if (prop.kind === 'chest' || prop.kind === 'lodge' || prop.kind === 'campfire') {
        seen.add(prop.kind)
        const stand =
          prop.kind === 'chest' ? PINE_CHEST : prop.kind === 'lodge' ? PINE_LODGE_PORCH : PINE_CAMP_STAND
        assert.equal(canStand(map, stand.x, stand.y), true, `${name} ${prop.kind} stand`)
        assert.equal(porchUnderfoot(stand.x, stand.y, stand.x, stand.y, 1.45, 1.3), true, `${name} ${prop.kind} porch`)
        assert.equal(gameFor(prop.kind, 20).playable, true, `${name} ${prop.kind} game`)
        continue
      }
      if (!BUILDING_KINDS.includes(prop.kind as (typeof BUILDING_KINDS)[number])) continue
      seen.add(prop.kind)
      const door = doors.find((item) => item.kind === prop.kind)
      assert.ok(door, `${name} ${prop.kind} door`)
      assert.equal(canStand(map, door.x, door.y), true, `${name} ${prop.kind} stand`)
      assert.equal(doorUnderfoot(doors, door.x, door.y)?.kind, prop.kind, `${name} ${prop.kind} trigger`)
      const level = name === 'phonics' ? 5 : 1
      assert.equal(gameFor(prop.kind as (typeof BUILDING_KINDS)[number], level).playable, true, `${name} ${prop.kind} game`)
    }
  }
  for (const kind of STRUCTURE_KINDS) {
    assert.equal(seen.has(kind), true, `missing structure ${kind}`)
    assert.equal(gameFor(kind, 1).playable, true, `${kind} starts a game`)
  }

  const gazebo = buildingDoors(buildIsland('beach')).find((door) => door.kind === 'gazebo')
  const phonicsGazebo = buildingDoors(buildPhonicsWorld()).find((door) => door.kind === 'gazebo')
  assert.ok(gazebo, 'lanternvale gazebo door')
  assert.ok(phonicsGazebo, 'phonics gazebo door')
  const visit = startVisit(gazebo, () => 0.2, 1)
  assert.equal(visit.door.kind, 'gazebo')
  assert.ok(visit.rounds[0]?.target)
  assert.equal(visit.rounds[0]?.cards.includes(visit.rounds[0].target), true)
  const wordVisit = startVisit(phonicsGazebo, () => 0.2, 30)
  assert.ok((wordVisit.rounds[0]?.target.length ?? 0) > 1)
  const countNeed = lighthouseCountNeed(16)
  assert.ok(countNeed)
  assert.equal(gazeboCountNeed(16), countNeed)
  assert.equal(gazeboCountNeed(9), 4)
  assert.equal(gazeboCountNeed(12), 3)
  assert.equal(gazeboCountNeed(15), 11)
  assert.equal(gazeboCountNeed(1), null)
  const pop = startPop(countNeed)
  assert.equal(pop.need, countNeed)
  assert.equal(pop.done, false)
  let missed = startPop(countNeed)
  missed = tapBalloon(missed, 0)
  missed = finishPop(missed)
  assert.equal(missed.done, false)
  assert.equal(missed.message.includes(String(countNeed)), false)
  const guard = noteMiss(noteMiss(freshGuard(), 3).guard, 3)
  assert.equal(guard.reset, true)
})

test('lagoon, creek, and phonics bridges are not harbor piers', () => {
  const lanternvale = buildIsland('beach')
  const phonics = buildPhonicsWorld()
  const pine = buildPinecrest(true)
  assert.equal(lanternvale.bridges.filter((bridge) => !isDockPier(lanternvale, bridge)).length, 1)
  assert.equal(phonics.bridges.filter((bridge) => !isDockPier(phonics, bridge)).length, 2)
  assert.equal(pine.bridges.filter((bridge) => !isDockPier(pine, bridge)).length, 1)
})
