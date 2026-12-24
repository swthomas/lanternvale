import assert from 'node:assert/strict'
import { test } from 'node:test'
import { letterUnderfoot } from '../src/alphabet.ts'
import { foundLetterFiles, letterNameFiles, wrongLetterFiles } from '../src/audio.ts'
import { makeMatch } from '../src/match.ts'
import { lessonFor } from '../src/overworld/curriculum.ts'
import { buildingDoors, doorUnderfoot, DOOR_FRONT, DOOR_HALF_W, porchUnderfoot } from '../src/overworld/hutGame.ts'
import { buildMap } from '../src/overworld/map.ts'
import { buildPhonicsWorld } from '../src/overworld/phonicsMap.ts'
import { canStand } from '../src/overworld/physics.ts'
import { questFindLabels, questRound, questRounds } from '../src/overworld/laterLevels.ts'
import { makeTwinsRound } from '../src/overworld/twins.ts'
import { startReel } from '../src/overworld/reelGame.ts'
import { createThrows } from '../src/reward/throws-round.ts'
import { finishPop, popPrompt, startPop, tapBalloon } from '../src/overworld/popBalloons.ts'
import { noteMiss, freshGuard } from '../src/overworld/guessGuard.ts'
import { buildIsland } from '../src/overworld/island.ts'
import { buildPinecrest } from '../src/overworld/pinecrestMap.ts'
import { pointInPolygon, distanceToPolygon } from '../src/overworld/map.ts'
import { DOCK_HALF_W } from '../src/overworld/island.ts'
import { chestRounds, campRounds, lodgeRounds } from '../src/overworld/encounters.ts'
import { mulberry32 } from '../src/content.ts'

test('only the current level 1 letter can be touched', () => {
  const letters = [
    { letter: 'A', x: 18, y: 22 },
    { letter: 'B', x: 23, y: 25 },
  ]
  assert.equal(letterUnderfoot(letters, 18.5, 22.5, 0)?.letter, 'A')
  assert.equal(letterUnderfoot(letters, 23.5, 25.5, 0), null)
  assert.equal(letterUnderfoot(letters, 23.5, 25.5, 1)?.letter, 'B')
})

test('match and twins keep one letter case', () => {
  const item = makeMatch(['A', 'B', 'C', 'D'], mulberry32(4))
  assert.equal(item.shown, item.shown.toUpperCase())
  assert.ok(item.choices.every((choice) => choice === choice.toUpperCase()))
  const twins = makeTwinsRound(() => 0.3, 0, 0)
  assert.equal(twins.target, twins.target.toUpperCase())
  assert.ok(twins.cards.every((card) => card === card.toUpperCase()))
  assert.ok(twins.cards.includes(twins.target))
})

test('name-mode reel floats stay uppercase', () => {
  const reel = startReel({ level: 2, focus: 'A', pool: ['A', 'B', 'C', 'D'], missed: [] }, () => 0.2)
  assert.equal(reel.mode, 'name')
  assert.ok(reel.floats.every((float) => float.glyph === float.glyph.toUpperCase()))
})

test('celebration and miss clips never use the old garbled files', () => {
  assert.deepEqual(foundLetterFiles('Y'), ['say-yes.m4a', 'letter-Y.mp3'])
  assert.deepEqual(wrongLetterFiles('B', 'A'), ['say-not-it.mp3', 'letter-B.mp3', 'letter-A.mp3'])
  assert.deepEqual(letterNameFiles('A'), ['letter-A.mp3'])
})

test('every curriculum find label is unique enough to place and speak', () => {
  for (let level = 2; level <= 65; level++) {
    const rounds = questRounds(level)
    assert.ok(rounds.length > 0, `level ${level} has rounds`)
    const labels = questFindLabels(level)
    for (const round of rounds) {
      assert.ok(round.find, `level ${level} missing find`)
      assert.ok(labels.includes(round.find), `level ${level} find ${round.find} missing from labels`)
      assert.equal(questRound(level, rounds.indexOf(round))?.find, round.find)
    }
    assert.ok(lessonFor(level).rounds.length === rounds.length)
  }
})

test('building doors sit on standable ground and accept a wide front approach', () => {
  for (const map of [buildMap(), buildPhonicsWorld()]) {
    const doors = buildingDoors(map)
    assert.ok(doors.length >= 2)
    for (const door of doors) {
      assert.equal(canStand(map, door.x, door.y), true, door.id)
      assert.equal(doorUnderfoot(doors, door.x, door.y)?.id, door.id)
      assert.ok(doorUnderfoot(doors, door.x + 1.1, door.y + 0.4), `${door.id} missed a wide front step`)
      assert.ok(doorUnderfoot(doors, door.x, door.y + DOOR_FRONT - 0.05), `${door.id} missed the front pad`)
      assert.equal(doorUnderfoot(doors, door.x, door.y + DOOR_FRONT + 0.8), null)
    }
  }
})

test('pinecrest porches accept a wide front approach', () => {
  assert.equal(porchUnderfoot(21.6, 13.15, 22.8, 14.2), true)
  assert.equal(porchUnderfoot(21.6, 13.15, 21.6, 15.0), false)
})

test('pop balloons checks the count and never prints a Count N answer leak', () => {
  let game = startPop(6)
  game = tapBalloon(game, 0)
  game = tapBalloon(game, 1)
  game = tapBalloon(game, 0)
  assert.equal(game.popped[0], true)
  assert.equal(game.popped.filter(Boolean).length, 2)
  game = finishPop(game)
  assert.equal(game.done, false)
  assert.match(game.message, /pop 4 more/)
  for (let i = 0; i < 6; i++) game = tapBalloon(startPop(6), i)
  game = startPop(6)
  for (let i = 0; i < 6; i++) game = tapBalloon(game, i)
  game = finishPop(game)
  assert.equal(game.done, true)
  assert.equal(popPrompt(1), 'Pop 1 balloon!')
  assert.equal(popPrompt(4), 'Pop 4 balloons!')
  for (let level = 2; level <= 65; level++) {
    for (const round of lessonFor(level).rounds) {
      assert.equal(/^Count \d+/.test(round.text), false, `level ${level} leaked ${round.text}`)
    }
  }
  assert.ok(chestRounds(4).every((round) => round.pop && !/^Count /.test(round.prompt)))
  assert.ok(campRounds(4).every((round) => round.prompt === 'How many?'))
  assert.ok(lodgeRounds(30).every((round) => !round.prompt.includes(round.answer)))
})

test('Lanternvale keeps the lagoon bridge landing clear of a standalone waterfall', () => {
  const map = buildMap()
  assert.equal(map.props.some((prop) => prop.kind === 'falls'), false)
  const far = map.bridges.find((bridge) => Math.hypot(bridge.x2 - bridge.x1, bridge.y2 - bridge.y1) > 4)
  assert.ok(far)
})

test('basketball scores a tap on the matching hoop and hides the spoken letter from the prompt', () => {
  const spoken: string[] = []
  const painted: string[] = []
  const game = createThrows({
    known: ['A', 'B', 'C'],
    demo: false,
    rng: () => 0.1,
    speak: (letter) => spoken.push(letter),
  })
  game.draw(
    {
      fillRect() {},
      strokeRect() {},
      beginPath() {},
      arc() {},
      fill() {},
      stroke() {},
      fillText(text: string) {
        painted.push(String(text))
      },
      measureText: () => ({ width: 10 }),
      createRadialGradient: () => ({ addColorStop() {} }),
      save() {},
      restore() {},
      translate() {},
      scale() {},
      moveTo() {},
      lineTo() {},
      quadraticCurveTo() {},
      closePath() {},
      roundRect() {},
      set fillStyle(_v: unknown) {},
      set strokeStyle(_v: unknown) {},
      set lineWidth(_v: unknown) {},
      set font(_v: unknown) {},
      set textAlign(_v: unknown) {},
      set textBaseline(_v: unknown) {},
    } as unknown as CanvasRenderingContext2D,
    800,
    600,
  )
  const need = game.need?.()
  assert.ok(need)
  assert.equal(spoken[0], need.target)
  assert.equal(painted.includes('Tap the hoop'), true)
  assert.equal(painted.includes('Listen'), false)
  const hoop = need.hoops.find((item) => item.letter === need.target)
  assert.ok(hoop)
  game.press({ x: hoop.x, y: hoop.y })
  for (let i = 0; i < 40; i++) game.update(1 / 60)
  assert.equal(game.score(), 1)
})

test('wrong-answer spam resets instead of letting a child guess through', () => {
  let guard = freshGuard()
  let step = noteMiss(guard, 3)
  assert.equal(step.reset, false)
  step = noteMiss(step.guard, 3)
  assert.equal(step.reset, true)
  guard = freshGuard()
  for (let i = 0; i < 2; i++) {
    step = noteMiss(guard, 4)
    assert.equal(step.reset, false)
    guard = step.guard
  }
  step = noteMiss(guard, 4)
  assert.equal(step.reset, true)
})

test('every dock and docked boat sits in open water with a pier that stops at the dock edge', () => {
  for (const map of [buildIsland('beach'), buildPhonicsWorld(), buildPinecrest(true)]) {
    const dock = map.props.find((prop) => prop.kind === 'dock' || prop.kind === 'sail')
    const boat = map.props.find((prop) => prop.kind === 'boat' && dock && Math.hypot(prop.x - dock.x, prop.y - dock.y) < 3.6)
    assert.ok(dock, 'dock')
    assert.ok(boat, 'boat')
    assert.equal(pointInPolygon(map.island, dock.x, dock.y), false)
    assert.equal(pointInPolygon(map.island, boat.x, boat.y), false)
    assert.ok(distanceToPolygon(map.island, dock.x, dock.y) > 1)
    const pier = map.bridges.find((bridge) => Math.hypot((bridge.x1 + bridge.x2) / 2 - dock.x, (bridge.y1 + bridge.y2) / 2 - dock.y) < 6)
    assert.ok(pier, 'pier')
    const ends = [pier.x1, pier.x2]
    const far = dock.x < (map.props.find((prop) => prop.kind === 'boat')?.x ?? dock.x) ? Math.min(...ends) : Math.max(...ends)
    void far
    const join = Math.abs(pier.x1 - dock.x) < Math.abs(pier.x2 - dock.x) ? pier.x1 : pier.x2
    assert.ok(Math.abs(Math.abs(join - dock.x) - (DOCK_HALF_W - 0.42)) < 0.2, `pier join ${join} dock ${dock.x}`)
    const past = dock.x < join ? Math.min(...ends) : Math.max(...ends)
    assert.ok(dock.x < join ? past >= dock.x - 0.05 : past <= dock.x + 0.05)
    assert.ok(Math.abs(join - dock.x) < DOCK_HALF_W, `pier stops short of the dock at ${join}`)
  }
})

test('lighthouse doors exist and the hero can walk a ring around the lighthouse', () => {
  for (const map of [buildMap(), buildPhonicsWorld()]) {
    const light = map.props.find((prop) => prop.kind === 'lighthouse')
    assert.ok(light)
    const door = buildingDoors(map).find((item) => item.kind === 'lighthouse')
    assert.ok(door)
    assert.equal(canStand(map, door.x, door.y), true)
    let open = 0
    for (let a = 0; a < 360; a += 20) {
      const rad = (a * Math.PI) / 180
      if (canStand(map, light.x + Math.cos(rad) * 1.7, light.y + Math.sin(rad) * 1.7)) open += 1
    }
    assert.ok(open >= 10, `lighthouse ring open ${open}`)
  }
})
