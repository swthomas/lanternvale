import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadSave } from '../src/mastery.ts'
import { allLessons, lessonFor, MAX_LEVEL, stageFor, STAGES } from '../src/overworld/curriculum.ts'
import { levelOpen } from '../src/overworld/phonics.ts'
import { tierFor } from '../src/overworld/tiers.ts'

test('all 65 levels have unique ids, stages, and playable rounds', () => {
  const lessons = allLessons()
  assert.equal(lessons.length, MAX_LEVEL)
  assert.equal(new Set(lessons.map((lesson) => lesson.id)).size, 65)
  assert.equal(STAGES.length, 6)
  assert.equal(STAGES[0]?.max, 15)
  assert.equal(STAGES[1]?.min, 16)
  assert.equal(STAGES[1]?.max, 25)
  for (const lesson of lessons) {
    assert.equal(lesson.stage, stageFor(lesson.id))
    assert.ok(lesson.title.length > 0)
    if (lesson.id >= 2) {
      assert.ok(lesson.rounds.length >= 6, `level ${lesson.id}`)
      for (const round of lesson.rounds) {
        assert.ok(round.text.length > 0 && round.answer.length > 0 && round.find.length > 0)
      }
    }
  }
  assert.equal(lessonFor(2).rounds[0]?.find, 'A')
  assert.equal(lessonFor(13).rounds[0]?.find, 'a')
  assert.equal(lessonFor(16).rounds[0]?.find, '6')
  assert.equal(lessonFor(17).rounds[0]?.find, 'S')
  assert.equal(lessonFor(65).rounds[0]?.find, 'rain')
  assert.equal(tierFor(25), 1)
  assert.equal(tierFor(26), 2)
  assert.equal(tierFor(38), 2)
  assert.equal(tierFor(39), 3)
  assert.equal(tierFor(52), 3)
  assert.equal(tierFor(53), 4)
  assert.equal(tierFor(65), 4)
})

test('old 24-level saves still load and unlock the next level', () => {
  const old = loadSave(JSON.stringify({ world: { level: 24, level23Done: true, purse: 6 } }))
  assert.equal(old.world.level, 24)
  assert.equal(old.world.levelsDone.includes(23), true)
  assert.equal(levelOpen(24, { level1: true, level2: true, level3: true, level23: true, levelsDone: old.world.levelsDone }), true)
  const fresh = loadSave(JSON.stringify({ world: { level: 50, levelsDone: [49] } }))
  assert.equal(fresh.world.level, 50)
  const top = loadSave(JSON.stringify({ world: { level: 65, levelsDone: [64] } }))
  assert.equal(top.world.level, 65)
  const bad = loadSave(JSON.stringify({ world: { level: 80 } }))
  assert.equal(bad.world.level, 65)
})
