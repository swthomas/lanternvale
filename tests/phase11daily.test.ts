import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadSave } from '../src/mastery.ts'
import { buildDailyQuest, claimDailyBonus, dailyComplete, freshDaily, markDailyStep, trickyFocus } from '../src/overworld/dailyQuest.ts'

test('daily quests are stable for a date and change on the next day', () => {
  const a = buildDailyQuest('2026-12-23', 'explorer', ['B', 'D'], 4)
  const again = buildDailyQuest('2026-12-23', 'explorer', ['B', 'D'], 4)
  const next = buildDailyQuest('2026-12-24', 'explorer', ['B', 'D'], 4)
  assert.deepEqual(a, again)
  assert.equal(a.steps[0]?.label, 'Practice B, D')
  assert.notEqual(a.steps[1]?.go + a.steps[2]?.go, next.steps[1]?.go + next.steps[2]?.go)
  assert.deepEqual(trickyFocus([], 2), ['S', 'A', 'T', 'P', 'I'])
})

test('three finished steps award ten coins once, and a new day resets', () => {
  const quest = buildDailyQuest('2026-12-23', 'explorer', [], 8)
  let saved = freshDaily('2026-12-23', { dailyDate: '', dailyDone: [], dailyClaimed: false })
  for (const step of quest.steps) saved = markDailyStep(saved, step.id)
  assert.equal(dailyComplete(quest, saved), true)
  const first = claimDailyBonus(quest, saved)
  assert.equal(first.bonus, 10)
  const second = claimDailyBonus(quest, first.saved)
  assert.equal(second.bonus, 0)
  const tomorrow = freshDaily('2026-12-24', first.saved)
  assert.deepEqual(tomorrow.dailyDone, [])
  assert.equal(tomorrow.dailyClaimed, false)
})

test('old saves load without a daily quest', () => {
  const old = loadSave(JSON.stringify({ world: { level: 8, purse: 4 } }))
  assert.equal(old.world.dailyDate, '')
  assert.deepEqual(old.world.dailyDone, [])
  assert.equal(old.world.dailyClaimed, false)
  const kept = loadSave(JSON.stringify({ world: { level: 8, dailyDate: '2026-12-23', dailyDone: ['practice'], dailyClaimed: false } }))
  assert.equal(kept.world.dailyDate, '2026-12-23')
  assert.deepEqual(kept.world.dailyDone, ['practice'])
})
