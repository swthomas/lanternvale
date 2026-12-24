import './style.css'
import { LessonBoard, type PickResult } from './lessons/board'
import {
  CLIPS,
  foundLetterFiles,
  letterFile,
  letterNameFiles,
  phonemeSoundFile,
  questAudioPlan,
  soundFile,
  wrongLetterFiles,
  Voice,
} from './audio'
import {
  glyphFor,
  makeLetterItem,
  makeNumberItem,
  mulberry32,
  TEST_LETTER_ITEMS,
  TEST_NUMBER_ITEMS,
  type LetterItem,
  type NumberItem,
} from './content'
import {
  dayKey,
  emptySave,
  clearTodayTimer,
  isCapDisabled,
  sessionBlocked,
  isSessionChoice,
  recordAnswer,
  STORAGE_KEY,
  type SaveData,
  type SessionMinutes,
} from './mastery'
import { matchSpokenReading, speechSupported } from './readAloud'
import { speakThen, speakWholeText } from './speakText'
import { splitGraphemes } from './graphemes'
import { drawHeroPortrait } from './overworld/islandArt'
import type { GameLevel } from './overworld/phonics'
import {
  activeProfile,
  addProfile,
  exportSaveCode,
  importSaveCode,
  loadBook,
  renameProfile,
  writeActive,
  type ProfileBook,
} from './profiles'
import { knownLetters } from './alphabet'
import { endLine } from './reward/letter-play'
import { buildStory } from './overworld/story'
import { makeMatch, matchOk, noteMatchCorrect, shouldOpenMatch, type MatchItem } from './match'
import { Overworld, type Hero } from './overworld'
import type { SpotId } from './overworld/map'
import type { RewardId } from './reward/registry'
import { nextHuntItem } from './overworld/hunt'

type Phase = 'boot' | 'walk' | 'explore' | 'hunt' | 'letters' | 'numbers' | 'stopped'

const params = new URLSearchParams(location.search)
const testMode = params.get('test') === '1'
// The top-down overworld (keyboard, tap and d-pad) is the default. ?world=1 opens the original first-person walk instead.
const world2 = params.get('world') !== '1'
const ROUND_LENGTH = 3
const stopInRaw = params.get('stopIn')
const stopInMs = testMode && stopInRaw ? Number(stopInRaw) : null
const noCap = isCapDisabled(params.get('nocap'), params.get('cap'))
const levelQuery = params.get('level')

const view = document.querySelector<HTMLCanvasElement>('#view')
const startScreen = mustGet('start')
const unsupportedScreen = mustGet('unsupported')
const stoppedScreen = mustGet('stopped')
const hud = mustGet('hud')
const hereButton = mustGet<HTMLButtonElement>('here')
const grownups = mustGet<HTMLButtonElement>('grownups')
const holdBar = mustGet('holdbar')
const stopButton = mustGet<HTMLButtonElement>('stop-walk')
const walkButton = mustGet<HTMLButtonElement>('back-to-walk')
const replayButton = mustGet<HTMLButtonElement>('replay')
const parentScreen = mustGet('parent')
const parentStatus = mustGet('parent-status')
const resetButton = mustGet<HTMLButtonElement>('reset-progress')
const againButton = mustGet<HTMLButtonElement>('play-again')
const closeParentButton = mustGet<HTMLButtonElement>('parent-close')
const live = mustGet('live')
const overCanvas = document.querySelector<HTMLCanvasElement>('#over')
const dpad = mustGet('dpad')
const heroes = mustGet('heroes')
const showPad = world2 && (window.matchMedia('(pointer: coarse)').matches || params.get('pad') === '1')
const minuteButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('#minutes button'))

const voice = new Voice()
function voices(): Voice {
  return voice
}
const rng = mulberry32(testMode ? 1 : Date.now() & 0x7fffffff)

let book: ProfileBook = testMode ? loadBook(null) : loadBook(safeGet(STORAGE_KEY))
let save = activeProfile(book).save
let resetArmed = false
if (testMode) persist()

let world: LessonBoard | null = null
let overworld: Overworld | null = null
let roundCorrect = 0
let huntItem: LetterItem | null = null
let huntPrevious: string | null = null
let activeSpot: SpotId | null = null
let phase: Phase = 'boot'
let letterItem: LetterItem | null = null
let numberItem: NumberItem | null = null
let letterQueue = testMode ? TEST_LETTER_ITEMS.slice() : []
let numberQueue = testMode ? TEST_NUMBER_ITEMS.slice() : []
let letterRoll = 0
let numberRoll = 0
let serial = 0
let busy = false
let stopPending = false
let promptTimer = 0
let pauseBegan: number | null = null
let pausedAccum = 0
let sessionAnchor: number | null = save.sessionStartedAt

function mustGet<T extends HTMLElement = HTMLElement>(id: string): T {
  const node = document.getElementById(id)
  if (!node) throw new Error(`Missing #${id}`)
  return node as T
}

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function persist(): void {
  book = writeActive(book, save)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(book))
  } catch {
    // Private mode can block storage. The session still runs.
  }
}

function lengthMs(): number {
  if (stopInMs != null && Number.isFinite(stopInMs)) return stopInMs
  return save.sessionMinutes * 60_000
}

function deadline(): number | null {
  if (sessionAnchor == null) return null
  const pending = pauseBegan == null ? 0 : Date.now() - pauseBegan
  return sessionAnchor + lengthMs() + pausedAccum + pending
}

function mark(feedback: '' | 'praise' | 'model'): void {
  document.body.dataset.mode = phase
  document.body.dataset.busy = busy ? '1' : '0'
  document.body.dataset.feedback = feedback
  if (feedback) document.body.dataset.last = feedback
  document.body.dataset.item =
    phase === 'letters' && letterItem
      ? `${letterItem.prompt}-${letterItem.answer}-${serial}`
      : phase === 'numbers' && numberItem
        ? `${numberItem.kind}-${numberItem.count}-${serial}`
        : ''
}

function spoken(text: string): void {
  live.textContent = text
}

function say(files: string[], after: () => void): void {
  window.speechSynthesis?.cancel()
  window.clearTimeout(promptTimer)
  busy = true
  document.body.dataset.busy = '1'
  overworld?.sfx.duck(true)
  voices().onIdle = () => {
    overworld?.sfx.duck(false)
    busy = false
    document.body.dataset.busy = '0'
    if (stopPending) {
      finishStop()
      return
    }
    after()
    if (!busy && phase === 'hunt') {
      const queued = overworld?.flushHunt()
      if (queued != null) answerHunt(queued)
    }
  }
  voices().play(files)
}

/** Say "Look for", then play the human clip. Speech finishes before the MP3 starts. */
function lookFor(files: string[], after: () => void = () => undefined): void {
  window.clearTimeout(promptTimer)
  busy = true
  document.body.dataset.busy = '1'
  speakThen('Look for', () => say(files, after))
}

function armPrompt(): void {
  window.clearTimeout(promptTimer)
  promptTimer = window.setTimeout(() => {
    if (!busy && (phase === 'letters' || phase === 'numbers')) replay()
  }, 8000)
}

function letterPrompt(item: LetterItem): string[] {
  if (item.prompt === 'sound') return [CLIPS.findSound, soundFile(item.answer)]
  return letterNameFiles(item.answer)
}

function letterLine(item: LetterItem): string {
  if (item.prompt === 'sound') return 'Listen.'
  return 'Listen.'
}

function numberLine(item: NumberItem): string {
  return item.kind === 'set' ? 'How many apples? Tap the number.' : 'Find this many.'
}

function showHud(on: boolean): void {
  hud.hidden = !on
  stopButton.hidden = phase !== 'walk'
  walkButton.hidden = phase !== 'letters' && phase !== 'numbers'
  replayButton.hidden = phase !== 'letters' && phase !== 'numbers' && phase !== 'hunt' && phase !== 'explore'
  paintAlphabet()
}

function startLetters(): void {
  const scripted = letterQueue.shift()
  if (scripted) letterItem = scripted
  else {
    letterRoll += 1
    letterItem = makeLetterItem(rng, letterRoll % 3 === 0 ? 'name' : 'sound')
  }
  serial += 1
  phase = 'letters'
  world?.showLetters(letterItem.choices.map(glyphFor))
  showHud(true)
  spoken(letterLine(letterItem))
  mark('')
  say(letterPrompt(letterItem), () => armPrompt())
}

function startNumbers(): void {
  const scripted = numberQueue.shift()
  if (scripted) numberItem = scripted
  else {
    numberRoll += 1
    numberItem = makeNumberItem(rng, numberRoll % 2 === 0 ? 'group' : 'set')
  }
  serial += 1
  phase = 'numbers'
  if (numberItem.kind === 'set') {
    world?.showSet(numberItem.count, numberItem.choices.map(String))
  } else {
    world?.showGroups(String(numberItem.count), numberItem.choices)
  }
  showHud(true)
  spoken(numberLine(numberItem))
  mark('')
  const clip = numberItem.kind === 'set' ? CLIPS.howMany : CLIPS.findMany
  say([clip], () => armPrompt())
}

function answerLetter(index: number): void {
  if (!letterItem || busy || phase !== 'letters') return
  const choice = letterItem.choices[index]
  if (!choice) return
  const ok = choice.letter === letterItem.answer
  save.letters = recordAnswer(save.letters, ok)
  persist()
  if (ok) {
    spoken('Yes. That is the one.')
    mark('praise')
    world?.highlight(index)
    roundCorrect += 1
    say([CLIPS.yes], () => {
      world?.highlight(null)
      if (world2 && roundCorrect >= ROUND_LENGTH) backToExplore(true)
      else startLetters()
    })
    return
  }
  const correct = letterItem.choices.findIndex((item) => item.letter === letterItem?.answer)
  spoken(letterItem.prompt === 'sound' ? `This one says /${letterItem.answer}/.` : `This letter is ${letterItem.answer.toUpperCase()}.`)
  mark('model')
  world?.highlight(correct)
  const model =
    letterItem.prompt === 'sound'
      ? [CLIPS.thisSound, soundFile(letterItem.answer)]
      : letterNameFiles(letterItem.answer)
  const again = letterPrompt(letterItem)
  say(model, () => {
    world?.highlight(null)
    spoken(letterLine(letterItem as LetterItem))
    say(again, () => armPrompt())
  })
}

function answerNumber(index: number): void {
  if (!numberItem || busy || phase !== 'numbers') return
  const choice = numberItem.choices[index]
  if (choice == null) return
  const ok = choice === numberItem.count
  save.numbers = recordAnswer(save.numbers, ok)
  persist()
  if (ok) {
    spoken('Yes. That is the one.')
    mark('praise')
    world?.highlight(index)
    roundCorrect += 1
    say([CLIPS.yes], () => {
      world?.highlight(null)
      if (world2 && roundCorrect >= ROUND_LENGTH) backToExplore(true)
      else startNumbers()
    })
    return
  }
  const correct = numberItem.choices.indexOf(numberItem.count)
  spoken('This many.')
  mark('model')
  world?.highlight(correct)
  say([CLIPS.thisMany], () => {
    world?.highlight(null)
    spoken(numberLine(numberItem as NumberItem))
    const clip = numberItem?.kind === 'set' ? CLIPS.howMany : CLIPS.findMany
    say([clip], () => armPrompt())
  })
}

function replay(): void {
  if (phase === 'explore') {
    speakTarget()
    return
  }
  if (busy) return
  if (phase === 'hunt' && huntItem) {
    spoken(letterLine(huntItem))
    say(letterPrompt(huntItem), () => undefined)
    return
  }
  if (phase === 'letters' && letterItem) {
    spoken(letterLine(letterItem))
    say(letterPrompt(letterItem), () => armPrompt())
  } else if (phase === 'numbers' && numberItem) {
    spoken(numberLine(numberItem))
    say([numberItem.kind === 'set' ? CLIPS.howMany : CLIPS.findMany], () => armPrompt())
  }
}

function finishStop(): void {
  if (phase === 'stopped') return
  phase = 'stopped'
  stopPending = false
  window.clearTimeout(promptTimer)
  if (!testMode) {
    save.stoppedOn = dayKey(new Date())
    save.sessionStartedAt = sessionAnchor
    persist()
  }
  stoppedScreen.hidden = false
  startScreen.hidden = true
  overworld?.hide()
  dpad.hidden = true
  showHud(true)
  stopButton.hidden = true
  walkButton.hidden = true
  replayButton.hidden = true
  spoken('All done for today. See you tomorrow.')
  mark('')
  voices().onIdle = null
  voices().play([CLIPS.done])
}

function tick(): void {
  // stopIn is a test clock. The child-facing cap stays off unless the flag or ?cap=1 says otherwise.
  if ((noCap && stopInMs == null) || phase === 'boot' || phase === 'stopped' || sessionAnchor == null) return
  const end = deadline()
  if (end == null || Date.now() < end) return
  if (busy) {
    stopPending = true
    return
  }
  finishStop()
}

function beginSession(): void {
  if (sessionAnchor == null) {
    sessionAnchor = Date.now()
    save.sessionStartedAt = sessionAnchor
    persist()
  }
  startScreen.hidden = true
  stoppedScreen.hidden = true
  if (world2 && overworld) {
    startExplore(null, true)
    if (testMode && params.get('celebrate') === '1') showComplete(overworld.level)
    if (testMode && params.get('celebrate') === 'passport') showComplete(overworld.level, true)
    return
  }
  const atTask = world?.atActivity() ?? false
  phase = 'walk'
  if (atTask) world?.leave()
  else world?.prepareGreen()
  showHud(true)
  mark('')
  spoken('Tap the ground where you want to walk.')
  voices().play([CLIPS.hello])
}

function startExplore(returnTo: SpotId | null, greet = false): void {
  phase = 'explore'
  activeSpot = null
  window.clearTimeout(promptTimer)
  view?.style.setProperty('display', 'none')
  overworld?.show(returnTo)
  syncPad()
  showHud(true)
  mark('')
  paintAlphabet()
  if (overworld && overworld.level >= 2) {
    if (greet) speakTarget()
    else spoken('Listen.')
    return
  }
  const letter = overworld?.targetLetter()
  spoken(letter ? 'Listen.' : 'You found every letter.')
  if (!greet) return
  if (overworld?.level === 2 && letter) voices().play(letterNameFiles(letter))
  else voices().play(letter ? [CLIPS.hello, soundFile(letter)] : [CLIPS.hello])
}

function readingLevel(): boolean {
  const level = overworld?.level
  return level === 26 || level === 27 || level === 28 || level === 29 || level === 30 || level === 31 || level === 36 || level === 37 || level === 38 || level === 45
}

let blendTimer = 0

function overlayOpen(): boolean {
  const parent = document.getElementById('parent')
  const complete = document.getElementById('complete')
  const report = document.getElementById('report')
  return insideBuilding() || parent?.hidden === false || complete?.hidden === false || report?.hidden === false
}

function clearBlendBar(): void {
  window.clearTimeout(blendTimer)
  const bar = document.getElementById('blend-bar')
  if (bar) {
    bar.hidden = true
    bar.classList.remove('sweep')
    bar.replaceChildren()
  }
  document.body.dataset.blend = ''
}

function soundOutWord(): boolean {
  if (!overworld || !readingLevel() || overlayOpen()) return false
  const word = overworld.readingTarget()
  if (!word || word.length < 2) return false
  const parts = splitGraphemes(word)
  if (!parts.length) return false
  const bar = document.getElementById('blend-bar')
  if (!bar) return false
  window.clearTimeout(blendTimer)
  bar.hidden = false
  bar.classList.remove('sweep')
  bar.replaceChildren()
  for (const part of parts) {
    const tile = document.createElement('span')
    tile.textContent = part.text
    bar.append(tile)
  }
  document.body.dataset.blend = 'sound'
  spoken(word)
  busy = true
  document.body.dataset.busy = '1'
  let index = 0
  const step = () => {
    if (overlayOpen()) {
      clearBlendBar()
      busy = false
      document.body.dataset.busy = '0'
      return
    }
    const tiles = [...bar.querySelectorAll('span')]
    tiles.forEach((tile) => tile.classList.remove('hot'))
    if (index >= parts.length) {
      bar.classList.add('sweep')
      document.body.dataset.blend = 'sweep'
      speakWholeText(word)
      blendTimer = window.setTimeout(() => {
        bar.hidden = true
        bar.classList.remove('sweep')
        document.body.dataset.blend = ''
        busy = false
        document.body.dataset.busy = '0'
      }, 900)
      return
    }
    tiles[index]?.classList.add('hot')
    const sounds = parts[index]?.sounds ?? []
    if (sounds.length) voices().play(sounds.map((letter) => soundFile(letter)))
    index += 1
    blendTimer = window.setTimeout(step, 520)
  }
  step()
  return true
}

function speakTarget(): void {
  if (soundOutWord()) return
  const shot = overworld?.throwsNeed()
  if (shot && !shot.done) {
    spoken('Listen.')
    lookFor(letterNameFiles(shot.target))
    return
  }
  const builder = overworld?.builderNeed()
  if (builder && !builder.done && builder.word) {
    spoken('Build the word.')
    say(splitGraphemes(builder.word).flatMap((part) => part.sounds.map((sound) => soundFile(sound))), () => undefined)
    return
  }
  const range = overworld?.targetNeed()
  if (range && !range.done) {
    if (range.mode === 'math') {
      spoken(range.prompt === 'Count' ? 'How many?' : `${range.prompt}. How many altogether?`)
      return
    }
    if (range.mode === 'sound') {
      spoken('Listen.')
      lookFor([soundFile(range.label)])
    } else {
      spoken('Listen.')
      lookFor(letterNameFiles(range.label))
    }
    return
  }
  const barn = overworld?.barnNeed()
  if (barn && !barn.done) {
    spoken(barn.mode === 'bond' ? 'Which crate finishes it?' : 'Which stall rhymes?')
    if (barn.mode === 'rhyme') say(splitGraphemes(barn.prompt).flatMap((part) => part.sounds.map((sound) => soundFile(sound))), () => undefined)
    return
  }
  const bakery = overworld?.bakeryNeed()
  if (bakery && !bakery.done) {
    spoken(bakery.mode === 'digraph' ? 'Which cookie fits?' : `${bakery.prompt}. How many are left?`)
    return
  }
  const digraph = overworld?.digraphPrompt()
  if (digraph) {
    spoken('Listen.')
    soundOutWord()
    return
  }
  const math = overworld?.mathPrompt()
  if (math) {
    const line = math.level === 9 ? 'How many?' : math.level === 12 ? `${math.a} take away ${math.b}. How many are left?` : `${math.a} plus ${math.b}. How many altogether?`
    spoken(line)
    speakWholeText(line)
    return
  }
  const later = overworld?.laterPrompt()
  if (later) {
    const plan = questAudioPlan(later.level, later.text, later.answer, later.kind)
    if (plan.files) {
      spoken('Listen.')
      lookFor(plan.files)
      return
    }
    const line = plan.tts ?? later.text
    spoken(line)
    speakWholeText(line)
    return
  }
  const reel = overworld?.reelSpoken()
  if (reel && !reel.done) {
    if (reel.mode === 'sound') {
      spoken('Listen.')
      lookFor([soundFile(reel.letter)])
    } else {
      spoken('Listen.')
      lookFor(letterNameFiles(reel.letter))
    }
    return
  }
  const hut = overworld?.hutPrompt()
  if (hut && !hut.done && hut.letter) {
    spoken(hut.letter.length > 1 ? 'Listen and find the word!' : 'Listen.')
    lookFor(letterNameFiles(hut.letter))
    return
  }
  if (overworld?.level === 3 || overworld?.level === 5 || (overworld?.level === 13 && overworld.currentSound())) {
    const letter = overworld.currentSound()
    if (!letter) return
    spoken('Listen.')
    lookFor([soundFile(letter)])
    return
  }
  if (soundOutWord()) return
  if (overworld?.level === 4 || overworld?.level === 6 || overworld?.level === 13 || overworld?.level === 8) {
    const letter = overworld.currentWordLetter() ?? (overworld.level === 8 ? overworld.shownReview() : null)
    const word = overworld.readingTarget()
    if (word && word.length > 1) {
      spoken(word)
      speakWholeText(word)
      return
    }
    if (!letter) return
    spoken('Listen.')
    const files = letter.length === 1 ? [soundFile(letter)] : splitGraphemes(letter).flatMap((part) => part.sounds.map((sound) => soundFile(sound)))
    lookFor(files)
    return
  }
  if (overworld?.level === 7) {
    const sound = overworld.currentPictureSound()
    if (!sound) return
    spoken('Listen.')
    lookFor([soundFile(sound)])
    return
  }
  if (overworld?.level === 2) {
    const letter = overworld.currentListen()
    if (!letter) return
    overworld.heard()
    spoken('Listen.')
    lookFor(letterNameFiles(letter))
    return
  }
  const letter = overworld?.targetLetter()
  if (!letter) return
  spoken('Listen.')
  lookFor(letterNameFiles(letter))
}

function insideBuilding(): boolean {
  return document.body.dataset.hut === 'play' || document.body.dataset.hut === 'reward' || document.body.dataset.trace === '1' || document.body.dataset.passport === 'open' || document.body.dataset.sail === '1'
}

/** The d-pad is for walking the island. Building games draw their own targets in that corner. */
function syncPad(): void {
  const show = showPad && phase === 'explore' && !insideBuilding()
  dpad.hidden = !show
  document.body.classList.toggle('pad', show)
  if (!show) overworld?.setPad(0, 0)
}

function micLevelReady(): boolean {
  if (!overworld) return false
  if (overworld.builderNeed() && !overworld.builderNeed()?.done) return true
  const level = overworld.level
  if (level >= 26 && level <= 65) return true
  if (level === 13 && !overworld.currentSound()) return true
  return false
}

function syncSayButton(): void {
  const button = document.getElementById('say-it') as HTMLButtonElement | null
  const note = document.getElementById('mic-note')
  if (!button) return
  const show = !!save.world.micReadAloud && phase === 'explore' && micLevelReady()
  button.hidden = !show
  if (note && !show) note.hidden = true
}

function startReading(): void {
  const note = document.getElementById('mic-note')
  const expected = overworld?.readingTarget()
  if (!expected) return
  if (!speechSupported()) {
    if (note) {
      note.hidden = false
      note.textContent = 'Mic off — tap to play!'
    }
    return
  }
  const host = window as Window & {
    SpeechRecognition?: new () => { lang: string; interimResults: boolean; onresult: ((event: { results: { [index: number]: { [index: number]: { transcript: string } } } }) => void) | null; onerror: (() => void) | null; start: () => void }
    webkitSpeechRecognition?: new () => { lang: string; interimResults: boolean; onresult: ((event: { results: { [index: number]: { [index: number]: { transcript: string } } } }) => void) | null; onerror: (() => void) | null; start: () => void }
  }
  const Ctor = host.SpeechRecognition ?? host.webkitSpeechRecognition
  if (!Ctor) {
    if (note) {
      note.hidden = false
      note.textContent = 'Mic off — tap to play!'
    }
    return
  }
  try {
    const recognition = new Ctor()
    recognition.lang = 'en-US'
    recognition.interimResults = false
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? ''
      const match = matchSpokenReading(transcript, expected)
      if (match.ok) {
        overworld?.acceptReading()
        if (note) note.hidden = true
        paintAlphabet()
        speakTarget()
      } else if (note) {
        note.hidden = false
        note.textContent = 'Try again, or tap to play!'
      }
    }
    recognition.onerror = () => {
      if (note) {
        note.hidden = false
        note.textContent = 'Mic off — tap to play!'
      }
    }
    recognition.start()
  } catch {
    if (note) {
      note.hidden = false
      note.textContent = 'Mic off — tap to play!'
    }
  }
}

function paintAlphabet(): void {
  syncPad()
  syncSayButton()
  if (overlayOpen()) clearBlendBar()
  const box = document.getElementById('alphabet')
  const badge = document.getElementById('letter-badge')
  const strip = document.getElementById('letter-strip')
  if (!box || !badge || !strip) return
  const insideHut = insideBuilding()
  const celebrating = document.getElementById('complete')?.hidden === false
  const matchOpen = document.getElementById('match')?.hidden === false
  const grownupsOpen = document.getElementById('parent')?.hidden === false
  const shopOpen = document.body.dataset.shop === 'open'
  grownups.hidden = shopOpen
  const hold = document.getElementById('hold')
  if (hold) hold.hidden = shopOpen
  const roaming = phase === 'explore' && overworld?.debug().mode === 'roam' && !insideHut && !celebrating && !matchOpen && !grownupsOpen
  box.hidden = !roaming
  replayButton.hidden = phase !== 'explore' || overworld?.hearAgain() === false
  const purse = document.getElementById('purse')
  if (!roaming) {
    badge.hidden = true
    strip.hidden = true
    if (purse) purse.hidden = true
    return
  }
  const listening = (overworld?.level ?? 1) >= 2
  badge.hidden = listening
  strip.hidden = true
  const found = overworld?.alphabetFound() ?? save.world.alphabet
  if (purse) {
    purse.hidden = listening
    if (!listening) purse.textContent = `${found} of 26`
  }
  const letter = overworld?.targetLetter() ?? ''
  badge.textContent = letter ? 'Listen' : '★'
  badge.setAttribute('aria-label', letter ? 'Hear the letter' : 'Letters found')
}

let matchItem: MatchItem | null = null
let matchMisses = 0

let completedLevel: GameLevel = 1

let passportCheer = false

function showComplete(level: GameLevel, passport = false): void {
  completedLevel = level
  passportCheer = passport
  const screen = document.getElementById('complete')
  const stats = document.getElementById('complete-stats')
  const title = document.getElementById('complete-title')
  const next = document.getElementById('complete-next')
  if (!screen || !overworld) return
  const letters = level === 1 ? 26 : level === 3 ? 8 : level === 5 ? 11 : level === 4 ? 4 : level === 6 ? 10 : level === 7 ? 5 : level === 8 ? 6 : level === 11 ? 8 : level === 13 ? 17 : level === 14 || level === 15 ? 10 : level === 16 ? 6 : level === 9 || level === 10 || level === 12 ? 10 : overworld.listen.order.length
  const unit = level === 4 || level === 6 ? 'words' : level === 7 ? 'pictures' : level === 8 ? 'reviews' : level === 9 ? 'groups' : level === 10 ? 'sums' : level === 11 ? 'digraphs' : level === 12 ? 'take-aways' : level === 3 || level === 5 ? 'sounds' : 'letters'
  if (title) title.textContent = passport ? 'All 8 stamps!' : 'Level complete!'
  if (next) next.textContent = passport || level === 65 ? 'Keep Exploring!' : 'Next Level!'
  if (stats) stats.textContent = passport ? `Stars ${overworld.progress.stars} · Coins ${overworld.purse}` : `${letters} ${unit}. Stars ${overworld.progress.stars} · ${overworld.levelCoins} coins.`
  const canvas = document.getElementById('cheer') as HTMLCanvasElement | null
  const g = canvas?.getContext('2d')
  if (canvas && g) {
    g.imageSmoothingEnabled = true
    g.clearRect(0, 0, canvas.width, canvas.height)
    if (!drawHeroPortrait(g, overworld.heroName(), canvas.width, canvas.height)) {
      const art = buildStory(90)
      g.drawImage(art.hero[overworld.heroName()][0][0], 30, 8, 120, 174)
    }
  }
  overworld.sfx.harp()
  screen.querySelectorAll('.confetti').forEach((node) => node.remove())
  const arc = [
    [8, 10, 34], [16, 4, 22], [26, 8, 28], [72, 7, 30], [82, 3, 20], [90, 12, 26],
    [4, 28, 18], [94, 30, 24], [6, 48, 16], [92, 52, 20], [12, 68, 22], [86, 70, 18],
  ] as const
  arc.forEach(([left, top, size], index) => {
    const bit = document.createElement('span')
    bit.className = 'confetti star'
    bit.textContent = '★'
    bit.style.left = `${left}%`
    bit.style.top = `${top}%`
    bit.style.fontSize = `${size}px`
    bit.style.animationDelay = `${(index % 6) * 0.16}s`
    screen.appendChild(bit)
  })
  screen.hidden = false
  paintAlphabet()
}

function showMatch(): void {
  const screen = document.getElementById('match')
  const shown = document.getElementById('match-shown')
  const choices = document.getElementById('match-choices')
  if (!screen || !shown || !choices || !overworld) return
  const known = knownLetters(overworld.alphabetFound())
  matchItem = makeMatch(known.length ? known : ['A', 'B', 'C'], Math.random)
  shown.textContent = 'Listen'
  choices.replaceChildren()
  choices.dataset.count = String(matchItem.choices.length)
  for (const choice of matchItem.choices) {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = choice
    button.addEventListener('click', () => chooseMatch(choice))
    choices.appendChild(button)
  }
  const note = document.getElementById('match-note')
  if (note) note.textContent = `${save.world.matchCorrect % 5} of 5`
  for (const id of ['match-later', 'play-targets', 'play-fishing']) {
    const button = document.getElementById(id)
    if (button) button.hidden = true
  }
  screen.hidden = false
  paintAlphabet()
  spoken('Listen.')
  lookFor(letterNameFiles(matchItem.shown))
}

function chooseMatch(pick: string): void {
  if (!matchItem || !overworld) return
  if (!matchOk(matchItem, pick)) {
    spoken("Oops! Let's slow down and try again!")
    say(wrongLetterFiles(pick, matchItem.answer), () => undefined)
    matchMisses += 1
    if (matchMisses >= 2) {
      matchMisses = 0
      save.world.matchCorrect = Math.max(0, save.world.matchCorrect - (save.world.matchCorrect % 5))
      showMatch()
    }
    return
  }
  matchMisses = 0
  const next = noteMatchCorrect(save.world.matchCorrect)
  save.world.matchCorrect = next.correct
  overworld.matchCorrect = next.correct
  spoken("Yes. That's the one.")
  if (next.shotsGained > 0) {
    save.world.shotsLeft += next.shotsGained
    overworld.shotsLeft = save.world.shotsLeft
    syncWorld()
    const screen = document.getElementById('match')
    if (screen) screen.hidden = true
    paintAlphabet()
    beginNamedReward('throws')
    return
  }
  syncWorld()
  say([CLIPS.yes], () => showMatch())
}

function applySavedWorld(): void {
  if (!overworld) return
  overworld.applySave(save.world)
  overworld.level1Done = save.world.level1Done
  overworld.level2Done = save.world.level2Done
  overworld.level3Done = save.world.level3Done
  overworld.level4Done = save.world.level4Done
  overworld.level5Done = save.world.level5Done
  overworld.level6Done = save.world.level6Done
  overworld.level7Done = save.world.level7Done
  overworld.level8Done = save.world.level8Done
  overworld.level9Done = save.world.level9Done
  overworld.level10Done = save.world.level10Done
  overworld.level11Done = save.world.level11Done
  overworld.level12Done = save.world.level12Done
  overworld.level13Done = save.world.level13Done
  overworld.level14Done = save.world.level14Done
  overworld.level15Done = save.world.level15Done
  overworld.level16Done = save.world.level16Done
  overworld.level17Done = save.world.level17Done
  overworld.level18Done = save.world.level18Done
  overworld.level19Done = save.world.level19Done
  overworld.level20Done = save.world.level20Done
  overworld.level21Done = save.world.level21Done
  overworld.level22Done = save.world.level22Done
  overworld.level23Done = save.world.level23Done
  overworld.levelsDone = save.world.levelsDone.slice()
  overworld.profileId = book.activeId
  overworld.dailyDate = save.world.dailyDate
  overworld.dailyDone = save.world.dailyDone.slice()
  overworld.dailyClaimed = save.world.dailyClaimed
  overworld.buildingStamps = save.world.buildingStamps.slice()
  overworld.mathIndex = save.world.mathIndex
  overworld.missedLetters = save.world.missedLetters.slice()
  overworld.missedWords = save.world.missedWords.slice()
  overworld.soundIndex = save.world.soundIndex
  overworld.wordIndex = save.world.wordIndex
  if (save.world.listenOrder.length >= 2) {
    overworld.listen = { order: save.world.listenOrder.slice(), index: save.world.listenIndex, cooldown: 0, search: 0, letterCase: 'upper' }
  }
  overworld.teardownPlay()
  const level = save.world.level
  if (level >= 1 && level <= 65) overworld.enterLevel(level)
  else overworld.enterLevel(1)
  overworld.applySave(save.world)
  if (save.world.hero) overworld.setHero(save.world.hero)
}

function switchProfile(id: string): void {
  if (!book.profiles.some((item) => item.id === id) || id === book.activeId) return
  syncWorld()
  book = { ...book, activeId: id }
  save = activeProfile(book).save
  resetArmed = false
  applySavedWorld()
  persist()
  paintParent()
  paintTitleProfiles()
  paintAlphabet()
}

function paintTitleProfiles(): void {
  const row = document.getElementById('title-profiles')
  if (!row) return
  row.replaceChildren()
  for (const item of book.profiles) {
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.profile = item.id
    button.setAttribute('aria-pressed', item.id === book.activeId ? 'true' : 'false')
    button.textContent = `${item.name} · Level ${item.save.world.level} · ★ ${item.save.world.stars}`
    button.addEventListener('click', () => switchProfile(item.id))
    row.append(button)
  }
}

function syncWorld(): void {
  if (!overworld) return
  save.world = {
    ...save.world,
    hero: save.world.hero == null && phase === 'boot' ? null : overworld.heroName(),
    stars: overworld.progress.stars,
    lit: { ...overworld.progress.lit },
    coins: overworld.foundCoins.slice(),
    stickers: overworld.stickers.slice(),
    muted: overworld.sfx.muted,
    alphabet: overworld.alphabetFound(),
    rewardsClaimed: overworld.rewardsClaimed,
    purse: overworld.purse,
    matchCorrect: overworld.matchCorrect,
    shotsLeft: overworld.shotsLeft,
    demos: overworld.demos.slice(),
    level: overworld.level,
    level1Done: overworld.level1Done,
    level2Done: overworld.level2Done,
    level3Done: overworld.level3Done,
    level4Done: overworld.level4Done,
    level5Done: overworld.level5Done,
    level6Done: overworld.level6Done,
    level7Done: overworld.level7Done,
    level8Done: overworld.level8Done,
    level9Done: overworld.level9Done,
    level10Done: overworld.level10Done,
    level11Done: overworld.level11Done,
    level12Done: overworld.level12Done,
    level13Done: overworld.level13Done,
    level14Done: overworld.level14Done,
    level15Done: overworld.level15Done,
    level16Done: overworld.level16Done,
    level17Done: overworld.level17Done,
    level18Done: overworld.level18Done,
    level19Done: overworld.level19Done,
    level20Done: overworld.level20Done,
    level21Done: overworld.level21Done,
    level22Done: overworld.level22Done,
    level23Done: overworld.level23Done || overworld.levelsDone.includes(23),
    levelsDone: overworld.levelsDone.slice(),
    micReadAloud: save.world.micReadAloud,
    unlockedHats: overworld.unlockedHats.slice(),
    equippedHat: overworld.equippedHat,
    unlockedCompanions: overworld.unlockedCompanions.slice(),
    equippedCompanion: overworld.equippedCompanion,
    buildingStamps: overworld.buildingStamps.slice(),
    bridgeFixed: overworld.bridgeFixed,
    dailyDate: overworld.dailyDate,
    dailyDone: overworld.dailyDone.slice(),
    dailyClaimed: overworld.dailyClaimed,
    mathIndex: overworld.mathIndex,
    missedLetters: overworld.missedLetters.slice(),
    missedWords: overworld.missedWords.slice(),
    listenOrder: overworld.listen.order.slice(),
    listenIndex: overworld.listen.index,
    soundIndex: overworld.soundIndex,
    wordIndex: overworld.wordIndex,
  }
  persist()
}

function openSpot(id: SpotId): void {
  if (phase !== 'explore' || !overworld) return
  if (id === 'reward') {
    if (!shouldOpenMatch(document.getElementById('match')?.hidden)) return
    showMatch()
    overworld.stepOff('reward')
    return
  }
  overworld.stepOff(id)
  if (id === 'hunt') {
    beginHunt()
    return
  }
  void openLesson(id)
}

async function openLesson(id: 'letters' | 'numbers'): Promise<void> {
  if (!view) return
  const ready = await ensureWorld()
  if (!ready || !world) return
  activeSpot = id
  roundCorrect = 0
  overworld?.hide()
  dpad.hidden = true
  view.style.setProperty('display', 'block')
  world.resize()
  walkButton.textContent = 'Back'
  if (id === 'letters') startLetters()
  else startNumbers()
}

function beginNamedReward(id: RewardId): void {
  if (!overworld) return
  const game = overworld
  const exit = document.getElementById('round-exit')
  const match = document.getElementById('match')
  if (match) match.hidden = true
  if (exit) exit.hidden = false
  busy = true
  game.startReward(id)
  paintAlphabet()
  game.onThrowsDone = () => {
    busy = false
    if (exit) exit.hidden = true
    const makes = game.lastScore
    syncWorld()
    paintAlphabet()
    spoken(endLine(makes, game.lastGoal))
    if (stopPending) finishStop()
  }
}

function beginHunt(): void {
  if (!overworld) return
  phase = 'hunt'
  huntItem = nextHuntItem(rng, huntPrevious)
  huntPrevious = huntItem.answer
  const answer = huntItem.choices.findIndex((choice) => choice.letter === huntItem?.answer)
  overworld.startHunt(huntItem.choices.map(glyphFor), answer)
  spoken(letterLine(huntItem))
  mark('')
  say(letterPrompt(huntItem), () => undefined)
}

function answerHunt(index: number): void {
  if (!huntItem || !overworld || phase !== 'hunt') return
  if (busy) {
    overworld.keepHunt(index)
    return
  }
  const choice = huntItem.choices[index]
  if (!choice) return
  const ok = choice.letter === huntItem.answer
  save.letters = recordAnswer(save.letters, ok)
  overworld.noteHunt(index, ok)
  syncWorld()
  if (ok) {
    spoken('Yes. That is the one.')
    mark('praise')
    const done = (overworld.debug().hunt?.correct ?? 0) >= 3
    say([CLIPS.yes], () => {
      if (done) {
        overworld?.endHunt()
        phase = 'explore'
        overworld?.award('hunt')
        syncWorld()
        showHud(true)
        mark('')
        return
      }
      beginHunt()
    })
    return
  }
  spoken(`This one says /${huntItem.answer}/.`)
  mark('model')
  say([CLIPS.thisSound, soundFile(huntItem.answer)], () => {
    if (huntItem) say(letterPrompt(huntItem), () => undefined)
  })
}

function backToExplore(award: boolean): void {
  const from = activeSpot
  window.clearTimeout(promptTimer)
  voices().onIdle = null
  busy = false
  startExplore(from)
  if (award && from) overworld?.award(from)
}

function syncLevelAccordions(): void {
  const level = overworld?.level ?? save.world.level
  for (const stage of Array.from(document.querySelectorAll<HTMLDetailsElement>('details.level-stage'))) {
    const min = Number(stage.dataset.min)
    const max = Number(stage.dataset.max)
    stage.open = level >= min && level <= max
    if (stage.open) stage.scrollIntoView({ block: 'nearest' })
  }
}

function openParent(): void {
  if (pauseBegan == null && phase !== 'boot' && phase !== 'stopped') pauseBegan = Date.now()
  parentScreen.hidden = false
  document.body.dataset.grownups = 'open'
  clearBlendBar()
  syncLevelAccordions()
  paintParent()
  paintAlphabet()
  parentScreen.scrollTop = 0
  const card = parentScreen.querySelector('.parent-card')
  if (card instanceof HTMLElement) card.scrollTop = 0
}

function closeParent(): void {
  if (pauseBegan != null) {
    pausedAccum += Date.now() - pauseBegan
    pauseBegan = null
  }
  parentScreen.hidden = true
  delete document.body.dataset.grownups
  paintAlphabet()
  tick()
}

function practiceLetters(): string[] {
  const missed = save.world.missedLetters.map((letter) => letter.toUpperCase()).filter((letter) => /^[A-Z]$/.test(letter))
  if (missed.length) return [...new Set(missed)].slice(0, 5)
  return []
}

function practiceSummary(): string {
  const letters = practiceLetters()
  const words = save.world.missedWords.slice(0, 3)
  if (letters.length || words.length) return [...letters, ...words].join(', ')
  const found = overworld?.alphabetFound() ?? save.world.alphabet
  if (found < 26 && (save.world.level <= 1 || !save.world.level1Done)) {
    const next: string[] = []
    for (let i = found; i < Math.min(26, found + 5); i++) next.push(String.fromCharCode(65 + i))
    return next.join(', ')
  }
  const need = overworld?.laterNeed() ?? overworld?.targetLetter()
  if (need) return need
  return 'All caught up — great work!'
}

function paintReport(): void {
  const profile = activeProfile(book)
  const name = document.getElementById('report-name')
  const lines = document.getElementById('report-lines')
  const practice = document.getElementById('report-practice')
  if (name) name.textContent = profile.name
  const done = [save.world.level1Done, save.world.level2Done, save.world.level3Done, save.world.level4Done, save.world.level5Done, save.world.level6Done, save.world.level7Done, save.world.level8Done, save.world.level9Done, save.world.level10Done, save.world.level11Done, save.world.level12Done, save.world.level13Done, save.world.level14Done, save.world.level15Done, save.world.level16Done, save.world.level17Done, save.world.level18Done, save.world.level19Done, save.world.level20Done, save.world.level21Done, save.world.level22Done, save.world.level23Done]
  const mastered = done.map((flag, index) => (flag ? index + 1 : 0)).filter((level) => level > 0)
  if (lines) {
    lines.replaceChildren()
    const rows = [
      `Level ${save.world.level}`,
      `Stars ${save.world.stars}`,
      `Coins ${save.world.purse}`,
      `Island Passport ${save.world.buildingStamps.length}/8`,
      mastered.length ? `Mastered stages ${mastered.join(', ')}` : 'Mastered stages: none yet',
    ]
    for (const row of rows) {
      const item = document.createElement('li')
      item.textContent = row
      lines.append(item)
    }
  }
  if (practice) practice.textContent = `Practice Next: ${practiceSummary()}`
  const stages = document.getElementById('report-stages')
  if (stages) {
    stages.replaceChildren()
    const bands = [
      [1, 15, 'Stage 1 · Letter Recognition & Counting 1–5'],
      [16, 25, 'Stage 2 · Letter Sounds & Counting 1–10'],
      [26, 35, 'Stage 3 · CVC Words & Math to 10'],
      [36, 45, 'Stage 4 · Digraphs & Teen Numbers'],
      [46, 55, 'Stage 5 · Blends, Silent-E & Math to 20'],
      [56, 65, 'Stage 6 · Vowel Teams & Stories'],
    ] as const
    for (const [min, max, title] of bands) {
      const box = document.createElement('details')
      box.open = save.world.level >= min && save.world.level <= max
      const summary = document.createElement('summary')
      summary.textContent = title
      box.append(summary)
      const list = document.createElement('p')
      const done = []
      for (let level = min; level <= max; level++) if (save.world.levelsDone.includes(level) || save.world.level > level) done.push(level)
      list.textContent = done.length ? `Finished ${done.join(', ')}` : 'Not started yet'
      box.append(list)
      stages.append(box)
    }
  }
}

function paintParent(): void {
  for (const button of minuteButtons) {
    button.setAttribute('aria-pressed', button.dataset.minutes === String(save.sessionMinutes) ? 'true' : 'false')
  }
  const next = save.world.alphabet >= 26 ? 'all 26' : String.fromCharCode(65 + save.world.alphabet)
  const profile = activeProfile(book)
  const done = [save.world.level1Done, save.world.level2Done, save.world.level3Done, save.world.level4Done, save.world.level5Done, save.world.level6Done, save.world.level7Done, save.world.level8Done, save.world.level9Done, save.world.level10Done, save.world.level11Done, save.world.level12Done, save.world.level13Done, save.world.level14Done, save.world.level15Done, save.world.level16Done, save.world.level17Done, save.world.level18Done, save.world.level19Done, save.world.level20Done, save.world.level21Done, save.world.level22Done, save.world.level23Done]
  const unlocked = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24].filter((level) => level === 1 || done[level - 2])
  const mastery = document.getElementById('mastery-strip')
  if (mastery) {
    const practicing = save.world.missedWords[0] ?? save.world.missedLetters[0] ?? 'none yet'
    mastery.textContent = `Stars ${save.world.stars} · Coins ${save.world.purse} · Stamps ${save.world.buildingStamps.length}/8 · Level ${save.world.level} · Practicing ${practicing}`
  }
  const practice = document.getElementById('practice-next')
  if (practice) practice.textContent = `Practice Next: ${practiceSummary()}`
  const mic = document.getElementById('mic-toggle') as HTMLInputElement | null
  if (mic) mic.checked = save.world.micReadAloud
  const mastered = save.letters.mastered ? 'letters mastered' : `${save.letters.correct} letters right`
  parentStatus.textContent = `${profile.name}: Level ${save.world.level}. Unlocked ${unlocked.join(', ')}. Stars ${save.world.stars}. Coins ${save.world.purse}. ${mastered}. Alphabet: ${next}. ${line('Letters', save.letters)}`
  const list = document.getElementById('profile-list')
  if (list) {
    list.replaceChildren()
    for (const item of book.profiles) {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = item.name
      button.dataset.profile = item.id
      button.setAttribute('aria-pressed', item.id === book.activeId ? 'true' : 'false')
      button.addEventListener('click', () => switchProfile(item.id))
      list.append(button)
    }
  }
  const add = document.getElementById('profile-add') as HTMLButtonElement | null
  if (add) add.disabled = book.profiles.length >= 4
  const code = document.getElementById('save-code') as HTMLTextAreaElement | null
  if (code && document.activeElement !== code) code.value = exportSaveCode(book)
  if (!resetArmed) resetButton.textContent = 'Reset progress'
  const mute = document.querySelector<HTMLInputElement>('#mute')
  if (mute) mute.checked = save.world.muted
  const resetToday = document.getElementById('reset-today')
  if (resetToday) resetToday.hidden = noCap
  againButton.hidden = noCap
}

function line(label: string, progress: SaveData['letters']): string {
  if (progress.mastered) return `${label}: knows these.`
  if (progress.answered === 0) return `${label}: not started.`
  return `${label}: ${progress.correctInARow} correct in a row.`
}

function samePick(a: PickResult, b: PickResult): boolean {
  if (a.type !== b.type) return false
  if (a.type === 'choice' && b.type === 'choice') return a.index === b.index
  if (a.type === 'place' && b.type === 'place') return a.place === b.place
  return true
}

function bindPointer(canvas: HTMLCanvasElement): void {
  let down: { x: number; y: number; pick: PickResult } | null = null
  let lastAccept = 0
  canvas.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || phase === 'stopped' || phase === 'boot') return
    window.clearTimeout(promptTimer)
    const pick = world?.pick(event.clientX, event.clientY) ?? { type: 'none' }
    if (pick.type === 'choice' && phase === 'letters') {
      answerLetter(pick.index)
      down = null
      return
    }
    if (pick.type === 'choice' && phase === 'numbers') {
      answerNumber(pick.index)
      down = null
      return
    }
    down = { x: event.clientX, y: event.clientY, pick }
  })
  canvas.addEventListener('pointerup', (event) => {
    if (!down || !event.isPrimary || !world) return
    const moved = Math.hypot(event.clientX - down.x, event.clientY - down.y)
    const up = world.pick(event.clientX, event.clientY)
    const start = down.pick
    down = null
    if (moved > 36 || !samePick(start, up)) return
    const now = performance.now()
    if (now - lastAccept < 280) return
    lastAccept = now
    if (up.type === 'ground') world.walkTo(up.x, up.z)
    else if (up.type === 'place') world.walkToPlace(up.place)
    else if (up.type === 'choice' && phase === 'letters') answerLetter(up.index)
    else if (up.type === 'choice' && phase === 'numbers') answerNumber(up.index)
  })
  canvas.addEventListener('pointercancel', () => {
    down = null
  })
}

function bindChrome(): void {
  const block = (event: Event) => event.preventDefault()
  document.addEventListener('gesturestart', block)
  document.addEventListener('gesturechange', block)
  document.addEventListener('contextmenu', block)
  document.addEventListener('touchmove', block, { passive: false })
  window.addEventListener('resize', () => world?.resize())

  hereButton.addEventListener('click', () => {
    if (phase === 'stopped') return
    beginSession()
  })
  document.getElementById('play')?.addEventListener('click', () => {
    if (phase === 'stopped') return
    if (!save.world.hero) {
      overworld?.setHero('boy')
      save.world.hero = 'boy'
      persist()
    }
    overworld?.sfx.unlock()
    overworld?.sfx.startMusic()
    beginSession()
  })
  stopButton.addEventListener('click', () => world?.halt())
  walkButton.addEventListener('click', () => {
    if (phase !== 'letters' && phase !== 'numbers') return
    window.clearTimeout(promptTimer)
    if (world2 && overworld) {
      backToExplore(false)
      return
    }
    phase = 'walk'
    world?.leave()
    showHud(true)
    spoken('Tap the ground where you want to walk.')
    mark('')
  })
  replayButton.addEventListener('click', () => replay())
  document.getElementById('say-it')?.addEventListener('click', () => startReading())

  let holdTimer = 0
  const endHold = () => {
    window.clearInterval(holdTimer)
    holdBar.style.transform = 'scaleX(0)'
  }
  grownups.addEventListener('pointerdown', (event) => {
    event.preventDefault()
    const start = performance.now()
    grownups.setPointerCapture(event.pointerId)
    window.clearInterval(holdTimer)
    holdTimer = window.setInterval(() => {
      const amount = (performance.now() - start) / 1600
      holdBar.style.transform = `scaleX(${Math.min(1, amount)})`
      if (amount >= 1) {
        endHold()
        openParent()
      }
    }, 40)
  })
  grownups.addEventListener('pointerup', endHold)
  grownups.addEventListener('pointercancel', endHold)

  for (const button of minuteButtons) {
    button.addEventListener('click', () => {
      const minutes = Number(button.dataset.minutes)
      if (!isSessionChoice(minutes)) return
      save.sessionMinutes = minutes
      persist()
      paintParent()
    })
  }
  resetButton.addEventListener('click', () => {
    if (!resetArmed) {
      resetArmed = true
      resetButton.textContent = `Yes, reset ${activeProfile(book).name}`
      return
    }
    resetArmed = false
    const minutes: SessionMinutes = save.sessionMinutes
    save = emptySave()
    save.sessionMinutes = minutes
    overworld?.resetProgress()
    overworld?.sfx.setMuted(false)
    persist()
    paintParent()
  })
  mustGet<HTMLButtonElement>('reset-today').addEventListener('click', () => {
    save = clearTodayTimer(save)
    sessionAnchor = Date.now()
    save.sessionStartedAt = sessionAnchor
    pausedAccum = 0
    pauseBegan = null
    stopPending = false
    persist()
    parentScreen.hidden = true
    stoppedScreen.hidden = true
    startScreen.hidden = true
    if (world2 && overworld) {
      startExplore(null)
      return
    }
    phase = 'walk'
    showHud(true)
    mark('')
    spoken('Tap the ground where you want to walk.')
  })
  againButton.addEventListener('click', () => {
    save.stoppedOn = null
    save.sessionStartedAt = null
    sessionAnchor = null
    pausedAccum = 0
    pauseBegan = null
    stopPending = false
    persist()
    phase = 'boot'
    overworld?.hide()
    dpad.hidden = true
    stoppedScreen.hidden = true
    parentScreen.hidden = true
    startScreen.hidden = false
    showHud(false)
    mark('')
  })
  closeParentButton.addEventListener('click', () => {
    resetArmed = false
    closeParent()
  })
  document.getElementById('practice-tricky')?.addEventListener('click', () => {
    const letters = practiceLetters()
    const focus = letters.length ? letters : ['S', 'A', 'T', 'P', 'I']
    closeParent()
    overworld?.startPractice(focus)
    paintAlphabet()
    speakTarget()
  })
  document.getElementById('view-report')?.addEventListener('click', () => {
    paintReport()
    const report = document.getElementById('report')
    if (report) report.hidden = false
  })
  document.getElementById('report-close')?.addEventListener('click', () => {
    const report = document.getElementById('report')
    if (report) report.hidden = true
  })
  document.getElementById('report-print')?.addEventListener('click', () => {
    paintReport()
    window.print()
  })
  document.getElementById('profile-add')?.addEventListener('click', () => {
    const input = document.getElementById('profile-name') as HTMLInputElement | null
    syncWorld()
    book = addProfile(book, input?.value || `Child ${book.profiles.length + 1}`)
    save = activeProfile(book).save
    if (input) input.value = ''
    applySavedWorld()
    persist()
    paintParent()
  })
  document.getElementById('profile-rename')?.addEventListener('click', () => {
    const input = document.getElementById('profile-name') as HTMLInputElement | null
    book = renameProfile(book, input?.value || activeProfile(book).name)
    persist()
    paintParent()
  })
  document.getElementById('save-copy')?.addEventListener('click', () => {
    const code = exportSaveCode(book)
    const note = document.getElementById('save-note')
    void navigator.clipboard?.writeText(code).catch(() => undefined)
    if (note) note.textContent = 'Save code copied.'
  })
  document.getElementById('save-import')?.addEventListener('click', () => {
    const field = document.getElementById('save-code') as HTMLTextAreaElement | null
    const note = document.getElementById('save-note')
    const result = importSaveCode(field?.value ?? '')
    if (!result.ok) {
      if (note) note.textContent = result.error
      return
    }
    book = result.book
    save = activeProfile(book).save
    applySavedWorld()
    persist()
    paintParent()
    if (note) note.textContent = 'Save code imported.'
  })
  document.getElementById('round-exit')?.addEventListener('click', () => overworld?.finishReward())
  document.getElementById('level-1')?.addEventListener('click', () => {
    overworld?.teardownPlay()
    overworld?.enterLevel(1)
    syncWorld()
    paintAlphabet()
    closeParent()
  })
  const pickLevel = (level: GameLevel) => {
    overworld?.teardownPlay()
    if (level === 2) overworld?.enterLevel(2, save.world.listenOrder.length < 2)
    else overworld?.enterLevel(level, level >= 3)
    syncWorld()
    paintAlphabet()
    closeParent()
    if (document.body.dataset.mode === 'explore') speakTarget()
  }
  document.getElementById('level-2')?.addEventListener('click', () => pickLevel(2))
  document.getElementById('level-3')?.addEventListener('click', () => pickLevel(3))
  document.getElementById('level-4')?.addEventListener('click', () => pickLevel(4))
  document.getElementById('level-5')?.addEventListener('click', () => pickLevel(5))
  document.getElementById('level-6')?.addEventListener('click', () => pickLevel(6))
  document.getElementById('level-7')?.addEventListener('click', () => pickLevel(7))
  document.getElementById('level-8')?.addEventListener('click', () => pickLevel(8))
  document.getElementById('level-9')?.addEventListener('click', () => pickLevel(9))
  document.getElementById('level-10')?.addEventListener('click', () => pickLevel(10))
  document.getElementById('level-11')?.addEventListener('click', () => pickLevel(11))
  document.getElementById('level-12')?.addEventListener('click', () => pickLevel(12))
  document.getElementById('level-13')?.addEventListener('click', () => pickLevel(13))
  document.getElementById('level-14')?.addEventListener('click', () => pickLevel(14))
  document.getElementById('level-15')?.addEventListener('click', () => pickLevel(15))
  document.getElementById('level-16')?.addEventListener('click', () => pickLevel(16))
  for (let level = 2; level <= 65; level++) {
    document.getElementById(`level-${level}`)?.addEventListener('click', () => pickLevel(level as GameLevel))
  }
  document.getElementById('mic-toggle')?.addEventListener('change', (event) => {
    const box = event.target as HTMLInputElement
    save.world.micReadAloud = box.checked
    persist()
    syncSayButton()
  })
  document.getElementById('complete-next')?.addEventListener('click', () => {
    const screen = document.getElementById('complete')
    if (screen) screen.hidden = true
    if (!overworld) return
    if (passportCheer || completedLevel === 65) {
      passportCheer = false
      paintAlphabet()
      return
    }
    if (completedLevel === 1) {
      overworld.level1Done = true
      overworld.enterLevel(2, true)
    } else if (completedLevel === 2) {
      overworld.level2Done = true
      overworld.enterLevel(3, true)
    } else if (completedLevel === 3) {
      overworld.level3Done = true
      overworld.enterLevel(4, true)
    } else if (completedLevel === 4) {
      overworld.level4Done = true
      overworld.enterLevel(5, true)
    } else if (completedLevel === 5) {
      overworld.level5Done = true
      overworld.enterLevel(6, true)
    } else if (completedLevel === 6) {
      overworld.level6Done = true
      overworld.enterLevel(7, true)
    } else if (completedLevel === 7) {
      overworld.level7Done = true
      overworld.enterLevel(8, true)
    } else if (completedLevel === 8) {
      overworld.level8Done = true
      overworld.enterLevel(9, true)
    } else if (completedLevel === 9) {
      overworld.level9Done = true
      overworld.enterLevel(10, true)
    } else if (completedLevel === 10) {
      overworld.level10Done = true
      overworld.enterLevel(11, true)
    } else if (completedLevel === 11) {
      overworld.level11Done = true
      overworld.enterLevel(12, true)
    } else if (completedLevel === 12) {
      overworld.level12Done = true
      overworld.enterLevel(13, true)
    } else if (completedLevel === 13) {
      overworld.level13Done = true
      overworld.enterLevel(14, true)
    } else if (completedLevel === 14) {
      overworld.level14Done = true
      overworld.enterLevel(15, true)
    } else if (completedLevel === 15) {
      overworld.level15Done = true
      overworld.enterLevel(16, true)
    } else if (completedLevel === 16) {
      overworld.level16Done = true
      overworld.enterLevel(17, true)
    } else if (completedLevel === 17) {
      overworld.level17Done = true
      overworld.enterLevel(18, true)
    } else if (completedLevel === 18) {
      overworld.level18Done = true
      overworld.enterLevel(19, true)
    } else if (completedLevel === 19) {
      overworld.level19Done = true
      overworld.enterLevel(20, true)
    } else if (completedLevel === 20) {
      overworld.level20Done = true
      overworld.enterLevel(21, true)
    } else if (completedLevel === 21) {
      overworld.level21Done = true
      overworld.enterLevel(22, true)
    } else if (completedLevel === 22) {
      overworld.level22Done = true
      overworld.enterLevel(23, true)
    } else if (completedLevel === 23) {
      overworld.level23Done = true
      overworld.enterLevel(24, true)
    } else if (completedLevel >= 1 && completedLevel < 65) {
      if (!overworld.levelsDone.includes(completedLevel)) overworld.levelsDone.push(completedLevel)
      overworld.enterLevel(completedLevel + 1, true)
    } else overworld.enterLevel(1)
    syncWorld()
    paintAlphabet()
    speakTarget()
  })
  document.getElementById('complete-again')?.addEventListener('click', () => {
    const screen = document.getElementById('complete')
    if (screen) screen.hidden = true
    overworld?.replayLevel()
    syncWorld()
    paintAlphabet()
    speakTarget()
  })
  document.getElementById('match-later')?.addEventListener('click', () => {
    if ((save.world.matchCorrect % 5) !== 0 || save.world.matchCorrect === 0) return
    const screen = document.getElementById('match')
    if (screen) screen.hidden = true
    paintAlphabet()
    overworld?.stepOff('reward')
  })
  document.getElementById('match-shown')?.addEventListener('click', () => {
    if (!matchItem) return
    lookFor(letterNameFiles(matchItem.shown))
  })
  for (const [id, reward] of [
    ['play-throws', 'throws'],
    ['play-targets', 'targets'],
    ['play-fishing', 'fishing'],
  ] as const) {
    document.getElementById(id)?.addEventListener('click', () => beginNamedReward(reward))
  }
  const mute = document.querySelector<HTMLInputElement>('#mute')
  mute?.addEventListener('change', () => {
    save.world.muted = mute.checked
    overworld?.sfx.setMuted(mute.checked)
    persist()
  })
}

function showStoppedNow(): void {
  phase = 'stopped'
  stoppedScreen.hidden = false
  startScreen.hidden = true
  showHud(true)
  stopButton.hidden = true
  walkButton.hidden = true
  replayButton.hidden = true
  spoken('All done for today. See you tomorrow.')
  mark('')
}

async function ensureWorld(): Promise<boolean> {
  if (world) return true
  if (!view) return false
  try {
    world = await LessonBoard.create(view)
  } catch {
    startScreen.hidden = true
    unsupportedScreen.hidden = false
    return false
  }
  return true
}

async function main(): Promise<void> {
  bindChrome()
  if (!view) {
    startScreen.hidden = true
    unsupportedScreen.hidden = false
    return
  }
  if (!world2) {
    const ready = await ensureWorld()
    if (!ready) return
  }
  if (world2 && overCanvas) {
    const lead = startScreen.querySelector('.lead')
    if (lead) lead.textContent = 'Loading the island…'
    try {
      overworld = await Overworld.create(overCanvas, import.meta.env.BASE_URL)
    } catch {
      overworld = null
    }
  }
  if (world2 && overworld) {
    hereButton.hidden = true
    heroes.hidden = false
    const play = document.getElementById('play')
    const profiles = document.getElementById('title-profiles')
    if (play) play.hidden = false
    if (profiles) profiles.hidden = false
    startScreen.style.backgroundImage = `url("${import.meta.env.BASE_URL}art/island/title-backdrop.webp")`
    paintTitleProfiles()
    const lead = startScreen.querySelector('.lead')
    if (lead) lead.textContent = 'Find the letters in order. A, then B, then C. Pick your hero, then walk.'
    const pick = (h: Hero) => {
      document.getElementById('hero-boy')?.setAttribute('aria-pressed', h === 'boy' ? 'true' : 'false')
      document.getElementById('hero-girl')?.setAttribute('aria-pressed', h === 'girl' ? 'true' : 'false')
      overworld?.setHero(h)
      save.world.hero = h
      persist()
      overworld?.sfx.unlock()
      overworld?.sfx.startMusic()
      if (phase === 'boot') beginSession()
    }
    mustGet('hero-boy').addEventListener('click', () => pick('boy'))
    mustGet('hero-girl').addEventListener('click', () => pick('girl'))
    overworld.applySave(save.world)
    overworld.level1Done = save.world.level1Done
    overworld.level2Done = save.world.level2Done
    overworld.level3Done = save.world.level3Done
    overworld.level4Done = save.world.level4Done
    overworld.level5Done = save.world.level5Done
    overworld.level6Done = save.world.level6Done
    overworld.level7Done = save.world.level7Done
    overworld.level8Done = save.world.level8Done
    overworld.level9Done = save.world.level9Done
    overworld.level10Done = save.world.level10Done
  overworld.level11Done = save.world.level11Done
  overworld.level12Done = save.world.level12Done
  overworld.level13Done = save.world.level13Done
  overworld.level14Done = save.world.level14Done
  overworld.level15Done = save.world.level15Done
  overworld.level16Done = save.world.level16Done
  overworld.level17Done = save.world.level17Done
  overworld.level18Done = save.world.level18Done
  overworld.level19Done = save.world.level19Done
  overworld.level20Done = save.world.level20Done
  overworld.level21Done = save.world.level21Done
  overworld.level22Done = save.world.level22Done
  overworld.level23Done = save.world.level23Done
  overworld.levelsDone = save.world.levelsDone.slice()
  overworld.profileId = book.activeId
  overworld.dailyDate = save.world.dailyDate
  overworld.dailyDone = save.world.dailyDone.slice()
  overworld.dailyClaimed = save.world.dailyClaimed
  overworld.buildingStamps = save.world.buildingStamps.slice()
  overworld.mathIndex = save.world.mathIndex
  overworld.missedLetters = save.world.missedLetters.slice()
  overworld.missedWords = save.world.missedWords.slice()
  overworld.soundIndex = save.world.soundIndex
  overworld.wordIndex = save.world.wordIndex
  if (save.world.listenOrder.length >= 2) {
    overworld.listen = { order: save.world.listenOrder.slice(), index: save.world.listenIndex, cooldown: 0, search: 0, letterCase: 'upper' }
  }
  overworld.teardownPlay()
  const asked = Number(levelQuery || (!levelQuery ? save.world.level : 1))
    if (asked >= 1 && asked <= 65) overworld.enterLevel(asked as GameLevel)
    else overworld.syncGate()
    overworld.onOpen = (id) => openSpot(id)
    overworld.onHuntChoice = (index) => answerHunt(index)
    overworld.onLevelComplete = (finished) => showComplete(finished)
    overworld.onPassportFull = () => showComplete(overworld?.level ?? 1, true)
    overworld.onGate = () => {
      overworld?.enterLevel(2, save.world.listenOrder.length !== 10)
      syncWorld()
      paintAlphabet()
      speakTarget()
    }
    overworld.onAlphabet = (event) => {
      paintAlphabet()
      syncWorld()
      if (event.kind === 'wrong' && event.letter) {
        if (event.letter.length === 1) overworld?.noteMiss('letter', event.letter)
        else overworld?.noteMiss('word', event.letter)
      }
      if (overworld?.level === 3 || overworld?.level === 5) {
        const next = overworld.currentSound()
        spoken(event.finished ? 'Level complete!' : 'Yes!')
        say(next ? [letterFile(next), soundFile(next)] : event.finished ? ['say-level-complete.mp3'] : [], () => undefined)
        return
      }
      if (overworld?.level === 7) {
        const next = overworld.currentPictureSound()
        spoken(event.kind === 'wrong' ? 'Listen.' : event.finished ? 'Level complete!' : 'Yes!')
        say(next ? [soundFile(next)] : event.finished ? ['say-level-complete.mp3'] : [], () => undefined)
        return
      }
      if (overworld?.level === 8 && event.letter.length === 1) {
        const next = overworld.shownReview() ?? overworld.currentWordLetter()
        spoken(event.finished ? 'Level complete!' : 'Yes!')
        say(next ? [soundFile(next)] : event.finished ? ['say-level-complete.mp3'] : [], () => undefined)
        return
      }
      if (overworld?.level === 4 || overworld?.level === 6 || overworld?.level === 8) {
        if (event.letter.length === 3) {
          // The three pure phonemes play in order. There is no recording of the blended word.
          spoken(event.finished ? 'Level complete!' : 'Listen.')
          say(
            splitGraphemes(event.letter).flatMap((part) => part.sounds.map((sound) => soundFile(sound))).concat(
              event.finished ? ['say-level-complete.mp3'] : [],
            ),
            () => undefined,
          )
          return
        }
        const next = overworld.currentWordLetter()
        spoken('Yes!')
        say(next ? [soundFile(next)] : [], () => undefined)
        return
      }
      if (overworld?.level === 2) {
        if (event.kind === 'wrong') {
          spoken('Try again.')
          say(wrongLetterFiles(event.letter, event.need), () => undefined)
          return
        }
        if (event.kind === 'hint') {
          speakTarget()
          return
        }
        const files = foundLetterFiles(event.letter)
        const next = overworld.currentListen()
        if (next) files.push(...letterNameFiles(next))
        if (event.finished) files.push('say-level-complete.mp3')
        spoken(event.finished ? 'Level complete! You found every letter!' : `${event.letter}! You found ${event.letter}!`)
        say(files, () => undefined)
        return
      }
      if (event.kind === 'wrong') {
        spoken('Try again.')
        say(wrongLetterFiles(event.letter, event.need), () => undefined)
        return
      }
      if (event.kind === 'hint') {
        spoken('Listen.')
        say([soundFile(event.letter)], () => undefined)
        return
      }
      const files = foundLetterFiles(event.letter)
      const next = overworld?.targetLetter()
      if (next) files.push(letterFile(next))
      if (event.finished) files.push('say-level-complete.mp3')
      spoken(event.finished ? 'You found every letter!' : `${event.letter}! You found ${event.letter}!`)
      say(files, () => undefined)
    }
    overworld.onAlmost = () => {
      spoken('Almost!')
      voices().play(['say-almost.mp3'])
    }
    overworld.onWrongPick = (wanted) => {
      spoken("That's not it.")
      say(['say-not-it.mp3', letterFile(wanted)], () => undefined)
    }
    overworld.onEncounter = (event) => {
      paintAlphabet()
      syncWorld()
      if (event.kind === 'ask' || event.kind === 'hear') {
        const need = overworld?.encounterNeed()
        if (need && /^[A-Za-z]$/.test(need.answer)) {
          spoken('Listen.')
          lookFor(letterNameFiles(need.answer))
          return
        }
        spoken(event.prompt)
        speakWholeText(event.prompt)
        return
      }
      if (event.kind === 'wrong') {
        spoken('Try again.')
        return
      }
      if (event.kind === 'done') {
        spoken(
          event.encounter === 'bridge'
            ? 'The bridge is ready!'
            : event.encounter === 'chest'
              ? 'The chest is open!'
              : event.encounter === 'lodge'
                ? 'The trail lanterns are lit!'
                : 'The campfire stories are done!',
        )
        return
      }
      spoken('Yes!')
    }
    overworld.onPurse = () => {
      paintAlphabet()
      syncWorld()
    }
    overworld.onHud = () => paintAlphabet()
    overworld.onBuilder = (event) => {
      paintAlphabet()
      if (event.kind === 'ask' || event.kind === 'hear') {
        spoken('Build the word.')
        say(splitGraphemes(event.word).flatMap((part) => part.sounds.map((sound) => soundFile(sound))), () => undefined)
        return
      }
      if (event.kind === 'tap' || event.kind === 'wrong') {
        if (event.letter) say([soundFile(event.letter)], () => undefined)
        return
      }
      if (event.kind === 'reward') {
        spoken('A coin for you!')
        return
      }
      spoken('You built the word!')
    }
    overworld.onTargets = (event) => {
      paintAlphabet()
      if (event.kind === 'ask' || event.kind === 'hear') {
        if (event.mode === 'math') {
          const line = event.prompt === 'Count' ? 'How many?' : `${event.prompt}. How many altogether?`
          spoken(line)
          speakWholeText(line)
        }
        else if (event.mode === 'sound') {
          spoken('Listen.')
          lookFor([soundFile(event.label)])
        } else {
          spoken('Listen.')
          lookFor(letterNameFiles(event.label))
        }
        return
      }
      if (event.kind === 'wrong') {
        spoken('Try the next target.')
        return
      }
      if (event.kind === 'reward') {
        spoken('A coin for you!')
        return
      }
      spoken('Bullseye!')
    }
    overworld.onBarn = (event) => {
      paintAlphabet()
      syncWorld()
      if (event.kind === 'ask' || event.kind === 'hear') speakTarget()
      else if (event.kind === 'reward') spoken('A coin for you!')
      else if (event.kind === 'wrong') spoken('Try the other stall.')
    }
    overworld.onBakery = (event) => {
      paintAlphabet()
      syncWorld()
      if (event.kind === 'ask' || event.kind === 'hear') speakTarget()
      else if (event.kind === 'reward') spoken('A coin for you!')
      else if (event.kind === 'wrong') spoken('Try another cookie.')
    }
    overworld.onReel = (event) => {
      paintAlphabet()
      if (event.kind === 'ask' || event.kind === 'hear') {
        if (event.letter.length > 1 && phonemeSoundFile(event.letter)) {
          spoken('Listen.')
          lookFor([soundFile(event.letter)])
        } else if (event.letter.length > 1) {
          spoken(event.letter)
          speakWholeText(event.letter)
        } else if (event.mode === 'sound') {
          spoken('Listen.')
          lookFor([soundFile(event.letter)])
        } else {
          spoken('Listen.')
          lookFor(letterNameFiles(event.letter))
        }
        return
      }
      if (event.kind === 'wrong') {
        save.letters = recordAnswer(save.letters, false)
        persist()
        spoken(`That's ${event.picked ?? event.letter}.`)
        const again = event.mode === 'sound' ? [soundFile(event.letter)] : letterNameFiles(event.letter)
        say(['say-not-it.mp3', letterFile(event.picked ?? event.letter), ...again], () => undefined)
        return
      }
      if (event.kind === 'reward') {
        spoken('A coin for you!')
        return
      }
      save.letters = recordAnswer(save.letters, true)
      persist()
      spoken(`You found ${event.letter}!`)
      say(foundLetterFiles(event.letter), () => undefined)
    }
    overworld.onHut = (event) => {
      paintAlphabet()
      if (event.kind === 'ask') {
        if (event.letter.length > 1 && phonemeSoundFile(event.letter)) {
          spoken('Listen.')
          lookFor([soundFile(event.letter)])
          return
        }
        if (event.letter.length > 1) {
          spoken('Listen and find the word!')
          speakWholeText(event.letter)
          return
        }
        spoken('Listen.')
        lookFor(letterNameFiles(event.letter))
        return
      }
      if (event.kind === 'wrong') {
        overworld?.noteMiss('letter', event.letter)
        spoken('Try again.')
        return
      }
      if (event.kind === 'reward') {
        spoken('A coin for you!')
        return
      }
      spoken(`${event.letter}!`)
      say(foundLetterFiles(event.letter), () => undefined)
    }
    overworld.onSpeak = (letter, intro, game) => {
      if (game === 'throws') {
        spoken('Listen.')
        lookFor(letterNameFiles(letter))
        return
      }
      const lead = game === 'fishing' ? CLIPS.fish : CLIPS.pop
      spoken('Listen.')
      lookFor(intro ? [lead, letterNameFiles(letter)[0]!] : letterNameFiles(letter))
    }
    const strip = document.getElementById('letter-strip')
    if (strip && strip.childElementCount === 0) {
      for (let i = 0; i < 26; i++) {
        const span = document.createElement('span')
        span.textContent = String.fromCharCode(65 + i)
        strip.appendChild(span)
      }
    }
    document.getElementById('letter-badge')?.addEventListener('click', () => speakTarget())
    syncWorld()
    const down = { up: false, down: false, left: false, right: false }
    const push = () =>
      overworld?.setPad((down.right ? 1 : 0) - (down.left ? 1 : 0), (down.down ? 1 : 0) - (down.up ? 1 : 0))
    for (const b of Array.from(dpad.querySelectorAll<HTMLButtonElement>('button'))) {
      const dir = b.dataset.dir as keyof typeof down
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault()
        try {
          b.setPointerCapture(e.pointerId)
        } catch {
          // A synthetic pointer in a test has no active pointer to capture.
        }
        down[dir] = true
        push()
      })
      const up = () => {
        down[dir] = false
        push()
      }
      b.addEventListener('pointerup', up)
      b.addEventListener('pointercancel', up)
    }
  }
  if (world2 && overworld && save.world.hero && phase === 'boot') {
    overworld.setHero(save.world.hero)
    beginSession()
  }
  bindPointer(view)
  window.__lanternvale = {
    screenPoint: (kind, index) => world?.screenPoint(kind, index ?? 0) ?? { x: 0, y: 0 },
    stats: () => world?.stats() ?? { calls: 0, triangles: 0, pixelRatio: 1, height: 0 },
    correctIndex: () =>
      phase === 'letters' && letterItem
        ? letterItem.choices.findIndex((c) => c.letter === letterItem?.answer)
        : phase === 'numbers' && numberItem
          ? numberItem.choices.indexOf(numberItem.count)
          : -1,
    over: overworld
      ? {
          state: () => overworld?.debug(),
          teleport: (x: number, y: number) => overworld?.teleport(x, y),
          doors: () => overworld?.doors() ?? [],
          letters: () => overworld?.letterSpots() ?? [],
          needLetter: () => overworld?.needLetter() ?? null,
          controls: () => overworld?.controls() ?? { exit: null, trace: null, hear: null, banner: null },
          reels: () => overworld?.reels() ?? [],
          sideSpots: () => overworld?.sideSpots() ?? [],
          builderNeed: () => overworld?.builderNeed() ?? null,
          targetNeed: () => overworld?.targetNeed() ?? null,
          mathPrompt: () => overworld?.mathPrompt() ?? null,
          laterPrompt: () => overworld?.laterPrompt() ?? null,
          digraphPrompt: () => overworld?.digraphPrompt() ?? null,
          barnNeed: () => overworld?.barnNeed() ?? null,
          bakeryNeed: () => overworld?.bakeryNeed() ?? null,
          hutNeed: () => overworld?.hutPrompt()?.letter ?? null,
          hearAgain: () => overworld?.hearAgain() ?? true,
          solveOpenGame: () => overworld?.solveOpenGame(),
          harborNeed: () => overworld?.harborNeed() ?? null,
          throwsNeed: () => overworld?.throwsNeed() ?? null,
          laterNeed: () => overworld?.laterNeed() ?? null,
          activePickup: () => overworld?.activePickup() ?? null,
          startReward: (id: 'throws' | 'targets' | 'fishing' = 'throws') => overworld?.startReward(id),
          enterLevel: (level: number) => {
            overworld?.enterLevel(level as 1, true)
            paintAlphabet()
          },
          beginPopRound: () => overworld?.beginPopRound() ?? false,
          teardownPlay: () => overworld?.teardownPlay(),
          popNeed: () => overworld?.popNeed() ?? null,
          popSpots: () => overworld?.popSpots() ?? { balloons: [], finish: null },
          howmanyChoices: () => overworld?.howmanyChoices() ?? [],
          twinsNeed: () => overworld?.twinsNeed() ?? null,
          reelNeed: () => overworld?.reelSpoken() ?? null,
          grantCoins: (n: number) => overworld?.grantCoins(n),
          wardrobe: () => overworld?.wardrobe() ?? null,
          stamps: () => overworld?.buildingStamps.slice() ?? [],
          overview: () => overworld?.overviewURL() ?? '',
          interact: () => overworld?.interactNow() ?? false,
          spots: () => overworld?.map.spots ?? [],
          coins: () => overworld?.map.coins ?? [],
          place: () => overworld?.place ?? 'lanternvale',
          sail: () => overworld?.beginSail() ?? false,
          landmarks: () => overworld?.landmarks() ?? [],
          encounterNeed: () => overworld?.encounterNeed() ?? null,
          daily: () => {
            const quest = overworld?.todayQuest()
            return quest
              ? { date: quest.date, done: overworld?.dailyDone.slice() ?? [], claimed: overworld?.dailyClaimed ?? false, purse: overworld?.purse ?? 0, steps: quest.steps }
              : null
          },
          noteDaily: (activity: string) => overworld?.noteDaily(activity),
        }
      : undefined,
  }
  const capBadge = document.getElementById('nocap')
  if (capBadge) capBadge.hidden = params.get('test') !== '1' && params.get('debug') !== '1'
  const alreadyStopped = !testMode && sessionBlocked(save, new Date(), noCap)
  if (alreadyStopped) {
    if (!save.stoppedOn) {
      save.stoppedOn = dayKey(new Date())
      persist()
    }
    showStoppedNow()
  }
  window.setInterval(tick, 400)
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'Escape' || event.repeat) return
    if (parentScreen.hidden === false) {
      closeParent()
      return
    }
    const report = document.getElementById('report')
    if (report && report.hidden === false) {
      report.hidden = true
    }
  })
}

declare global {
  interface Window {
    __lanternvale?: {
      screenPoint: (kind: 'letters' | 'numbers' | 'choice', index?: number) => { x: number; y: number }
      stats: () => { calls: number; triangles: number; pixelRatio: number; height: number }
      correctIndex?: () => number
      over?: {
        state: () => Record<string, unknown> | undefined
        teleport: (x: number, y: number) => void
        doors: () => { kind: string; x: number; y: number }[]
        letters: () => { letter: string; x: number; y: number }[]
        needLetter: () => string | null
        controls: () => {
          exit: { x: number; y: number; w: number; h: number } | null
          trace: { x: number; y: number; w: number; h: number } | null
          hear: { x: number; y: number; w: number; h: number } | null
          banner: { x: number; y: number; w: number; h: number } | null
        }
        reels: () => { id: number; letter: string; x: number; y: number; r: number }[]
        sideSpots: () => { id: string; label: string; x: number; y: number; w: number; h: number }[]
        builderNeed: () => { word: string; next: string; step: number; done: boolean } | null
        targetNeed: () => { label: string; mode: string; prompt: string; caught: number; done: boolean; busy: boolean } | null
          mathPrompt: () => { level: 9 | 10 | 12 | 15; answer: string; count: number; a: number; b: number; kind: string } | null
        laterPrompt: () => { level: number; text: string; answer: string; ones: number; kind: string; a: number; b: number; story: string } | null
        digraphPrompt: () => string | null
        barnNeed: () => { prompt: string; answer: string; mode: string; caught: number; done: boolean; busy: boolean } | null
        bakeryNeed: () => { prompt: string; answer: string; mode: string; caught: number; done: boolean; busy: boolean } | null
        hutNeed: () => string | null
        hearAgain: () => boolean
        solveOpenGame: () => void
        harborNeed: () => { prompt: string; target: string; mode: string; caught: number; done: boolean } | null
        throwsNeed: () => { target: string; hoops: { letter: string; x: number; y: number; r: number }[]; phase: string; score: number; done: boolean } | null
        laterNeed: () => string | null
        activePickup: () => { n: string; x: number; y: number } | null
        startReward: (id?: 'throws' | 'targets' | 'fishing') => void
        enterLevel: (level: number) => void
        beginPopRound: () => boolean
        teardownPlay: () => void
        popNeed: () => { need: number; popped: number; message: string; done: boolean } | null
        popSpots: () => { balloons: { i: number; x: number; y: number; r: number }[]; finish: { x: number; y: number; w: number; h: number } | null }
        howmanyChoices: () => { n: string; x: number; y: number }[]
        twinsNeed: () => { target: string; cards: string[]; done: boolean } | null
        reelNeed: () => { letter: string; mode: 'name' | 'sound'; done: boolean } | null
        grantCoins: (n: number) => void
        wardrobe: () => { purse: number; unlockedHats: string[]; equippedHat: string; unlockedCompanions: string[]; equippedCompanion: string } | null
        stamps: () => string[]
        overview: () => string
        interact: () => boolean
        spots: () => { id: string; x: number; y: number }[]
        coins: () => { x: number; y: number }[]
        place: () => string
        sail: () => boolean
        landmarks: () => { kind: string; x: number; y: number }[]
        encounterNeed: () => { kind: string; answer: string; done: boolean; caught: number } | null
        daily: () => { date: string; done: string[]; claimed: boolean; purse: number; steps: { id: string; label: string; go: string }[] } | null
        noteDaily: (activity: string) => void
      }
    }
  }
}

void main()
