import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadSave } from '../src/mastery.ts'
import { L17_ROUNDS, L18_ROUNDS, L20_ROUNDS, L23_ROUNDS, L24_ROUNDS, questRound } from '../src/overworld/laterLevels.ts'
import { levelOpen } from '../src/overworld/phonics.ts'
import { emptyBook, exportSaveCode, importSaveCode } from '../src/profiles.ts'
import { speakWholeText, WHOLE_TEXT_RATE } from '../src/speakText.ts'

test('levels 17 to 24 keep their prompts and unlock in order', () => {
  assert.equal(L17_ROUNDS[0]?.text, 'cake')
  assert.equal(L18_ROUNDS[0]?.text, '8 + 5 = ?')
  assert.equal(L18_ROUNDS[0]?.answer, '13')
  assert.equal(L20_ROUNDS[0]?.text, '3 + ? = 8')
  assert.equal(L23_ROUNDS[0]?.text, '3 rows of 2 = ?')
  assert.match(L24_ROUNDS[0]?.story ?? '', /boat/)
  assert.equal(questRound(24, 0)?.find, 'whip')
  assert.equal(questRound(50, 0)?.find, 'rain')
  const open = {
    level1: true, level2: true, level3: true, level4: true, level5: true, level6: true, level7: true, level8: true,
    level9: true, level10: true, level11: true, level12: true, level13: true, level14: true, level15: true, level16: true,
  }
  assert.equal(levelOpen(17, open), true)
  assert.equal(levelOpen(18, open), false)
  assert.equal(levelOpen(24, { ...open, level17: true, level18: true, level19: true, level20: true, level21: true, level22: true, level23: true }), true)
  const old = loadSave(JSON.stringify({ world: { level: 16, level15Done: true } }))
  assert.equal(old.world.level, 16)
  assert.equal(old.world.level16Done, false)
  const book = emptyBook()
  book.profiles[0]!.save.world.level = 24
  book.profiles[0]!.save.world.level23Done = true
  const round = importSaveCode(exportSaveCode(book))
  assert.equal(round.ok, true)
  if (round.ok) assert.equal(round.book.profiles[0]?.save.world.level, 24)
})

test('speakWholeText fails quietly when speechSynthesis is missing', () => {
  assert.equal(WHOLE_TEXT_RATE, 0.9)
  assert.equal(speakWholeText('cake', {}), false)
  assert.equal(speakWholeText('The red boat can sail.', { speechSynthesis: undefined }), false)
  let spoken = ''
  const host = {
    speechSynthesis: {
      cancel() {},
      speak(utterance: unknown) {
        spoken = String((utterance as { text?: string }).text ?? '')
      },
      getVoices: () => [{ lang: 'en-US', name: 'Test' }],
    },
    SpeechSynthesisUtterance: class {
      text: string
      rate = 1
      lang = ''
      voice = null
      constructor(text: string) {
        this.text = text
      }
    },
  }
  assert.equal(speakWholeText('  lake  ', host), true)
  assert.equal(spoken, 'lake')
})
