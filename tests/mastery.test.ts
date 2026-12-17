import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  dayKey,
  emptyProgress,
  clearTodayTimer,
  emptySave,
  isCapDisabled,
  isHardStopped,
  PLAY_CAP_ENABLED,
  loadSave,
  sessionBlocked,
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

  it("clears today's timer and keeps progress", () => {
    const save = emptySave()
    save.stoppedOn = '2026-12-08'
    save.sessionStartedAt = 1_700_000_000_000
    save.sessionMinutes = 10
    save.letters.correct = 3
    save.world.stars = 2
    const next = clearTodayTimer(save)
    const later = new Date(2026, 11, 8, 15, 0, 0)
    assert.equal(next.stoppedOn, null)
    assert.equal(next.sessionStartedAt, null)
    assert.equal(next.letters.correct, 3)
    assert.equal(next.world.stars, 2)
    assert.equal(next.sessionMinutes, 10)
    assert.equal(isHardStopped(next, later), false)
    assert.equal(sessionBlocked(next, later, false), false)
    assert.equal(sessionBlocked(save, later, false), true)
  })

  it('leaves the play-time cap off unless it is turned on', () => {
    const now = new Date(2026, 11, 8, 12, 0, 0)
    const stopped = emptySave()
    stopped.stoppedOn = dayKey(now)
    const expired = emptySave()
    expired.sessionMinutes = 10
    expired.sessionStartedAt = now.getTime() - 11 * 60_000
    assert.equal(PLAY_CAP_ENABLED, false)
    assert.equal(isCapDisabled(null), true)
    assert.equal(isCapDisabled(''), true)
    assert.equal(isCapDisabled('0'), true)
    assert.equal(isCapDisabled('1'), true)
    assert.equal(isCapDisabled(null, '1'), false)
    assert.equal(isCapDisabled('1', '1'), true)
    assert.equal(sessionBlocked(stopped, now, false), true)
    assert.equal(sessionBlocked(stopped, now, true), false)
    assert.equal(sessionBlocked(expired, now, isCapDisabled(null)), false)
    assert.equal(sessionBlocked(expired, now, false), true)
    assert.equal(sessionBlocked(expired, now, true), false)
    assert.equal(sessionBlocked(emptySave(), now, false), false)
  })

  it('stops on the saved day only', () => {
    const save = emptySave()
    save.stoppedOn = '2026-12-05'
    assert.equal(isHardStopped(save, new Date(2026, 11, 5, 18, 0, 0)), true)
    assert.equal(isHardStopped(save, new Date(2026, 11, 6, 8, 0, 0)), false)
    assert.equal(dayKey(new Date(2026, 0, 2)), '2026-01-02')
  })
})
