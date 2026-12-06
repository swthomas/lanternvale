import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  dayKey,
  emptyProgress,
  emptySave,
  isHardStopped,
  loadSave,
  recordAnswer,
  STREAK_TO_MASTER,
} from '../src/mastery.ts'

describe('mastery', () => {
  it('counts a run of correct answers and then masters', () => {
    let progress = emptyProgress()
    for (let i = 0; i < STREAK_TO_MASTER; i++) progress = recordAnswer(progress, true)
    assert.equal(progress.mastered, true)
    assert.equal(progress.correctInARow, STREAK_TO_MASTER)
    assert.equal(progress.correct, STREAK_TO_MASTER)
  })

  it('clears the run after a miss and keeps mastery once earned', () => {
    let progress = emptyProgress()
    for (let i = 0; i < STREAK_TO_MASTER; i++) progress = recordAnswer(progress, true)
    progress = recordAnswer(progress, false)
    assert.equal(progress.correctInARow, 0)
    assert.equal(progress.mastered, true)
    assert.equal(progress.answered, STREAK_TO_MASTER + 1)
  })

  it('does not master a short run', () => {
    let progress = emptyProgress()
    for (let i = 0; i < STREAK_TO_MASTER - 1; i++) progress = recordAnswer(progress, true)
    assert.equal(progress.mastered, false)
  })

  it('loads only the fields it understands', () => {
    const save = loadSave('{"sessionMinutes":15,"letters":{"mastered":true,"correctInARow":2,"answered":4,"correct":3}}')
    assert.equal(save.sessionMinutes, 15)
    assert.equal(save.letters.mastered, true)
    assert.equal(save.numbers.answered, 0)
    assert.equal(loadSave('not json').sessionMinutes, 10)
    assert.equal(loadSave('{"sessionMinutes":4}').sessionMinutes, 10)
  })

  it('stops on the saved day only', () => {
    const save = emptySave()
    save.stoppedOn = '2026-12-05'
    assert.equal(isHardStopped(save, new Date(2026, 11, 5, 18, 0, 0)), true)
    assert.equal(isHardStopped(save, new Date(2026, 11, 6, 8, 0, 0)), false)
    assert.equal(dayKey(new Date(2026, 0, 2)), '2026-01-02')
  })
})
