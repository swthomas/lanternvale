import './style.css'
import { World } from './scene'
import {
  CLIPS,
  findNameFile,
  phonemeFile,
  thisIsFile,
  Voice,
  type SoundId,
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
  isHardStopped,
  isSessionChoice,
  loadSave,
  recordAnswer,
  STORAGE_KEY,
  type SaveData,
  type SessionMinutes,
} from './mastery'
import type { PickResult, Place } from './scene'

type Phase = 'boot' | 'walk' | 'letters' | 'numbers' | 'stopped'

const params = new URLSearchParams(location.search)
const testMode = params.get('test') === '1'
const stopInRaw = params.get('stopIn')
const stopInMs = testMode && stopInRaw ? Number(stopInRaw) : null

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
const minuteButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('#minutes button'))

const voice = new Voice()
function voices(): Voice {
  return voice
}
const rng = mulberry32(testMode ? 1 : Date.now() & 0x7fffffff)

let save = testMode ? emptySave() : loadSave(safeGet(STORAGE_KEY))
if (testMode) persist()

let world: World | null = null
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
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save))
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
  window.clearTimeout(promptTimer)
  busy = true
  document.body.dataset.busy = '1'
  voices().onIdle = () => {
    busy = false
    document.body.dataset.busy = '0'
    if (stopPending) {
      finishStop()
      return
    }
    after()
  }
  voices().play(files)
}

function armPrompt(): void {
  window.clearTimeout(promptTimer)
  promptTimer = window.setTimeout(() => {
    if (!busy && (phase === 'letters' || phase === 'numbers')) replay()
  }, 8000)
}

function letterPrompt(item: LetterItem): string[] {
  if (item.prompt === 'sound') return [CLIPS.findSound, phonemeFile(item.answer as SoundId)]
  return [findNameFile(item.answer)]
}

function letterLine(item: LetterItem): string {
  if (item.prompt === 'sound') return `Find the letter that says /${item.answer}/.`
  return `Find the letter ${item.answer.toUpperCase()}.`
}

function numberLine(item: NumberItem): string {
  return item.kind === 'set' ? 'How many apples? Tap the number.' : 'Find this many.'
}

function showHud(on: boolean): void {
  hud.hidden = !on
  stopButton.hidden = phase !== 'walk'
  walkButton.hidden = phase !== 'letters' && phase !== 'numbers'
  replayButton.hidden = phase !== 'letters' && phase !== 'numbers'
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
    say([CLIPS.yes], () => {
      world?.highlight(null)
      startLetters()
    })
    return
  }
  const correct = letterItem.choices.findIndex((item) => item.letter === letterItem?.answer)
  spoken(letterItem.prompt === 'sound' ? `This one says /${letterItem.answer}/.` : `This letter is ${letterItem.answer.toUpperCase()}.`)
  mark('model')
  world?.highlight(correct)
  const model =
    letterItem.prompt === 'sound'
      ? [CLIPS.thisSound, phonemeFile(letterItem.answer as SoundId)]
      : [thisIsFile(letterItem.answer)]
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
    say([CLIPS.yes], () => {
      world?.highlight(null)
      startNumbers()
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
  if (busy) return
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
  if (phase === 'boot' || phase === 'stopped' || sessionAnchor == null) return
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
  const atTask = world?.atActivity() ?? false
  phase = 'walk'
  if (atTask) world?.leave()
  else world?.prepareGreen()
  showHud(true)
  mark('')
  spoken('Tap the ground where you want to walk.')
  voices().play([CLIPS.hello])
}

function openParent(): void {
  if (pauseBegan == null && phase !== 'boot' && phase !== 'stopped') pauseBegan = Date.now()
  parentScreen.hidden = false
  paintParent()
}

function closeParent(): void {
  if (pauseBegan != null) {
    pausedAccum += Date.now() - pauseBegan
    pauseBegan = null
  }
  parentScreen.hidden = true
  tick()
}

function paintParent(): void {
  for (const button of minuteButtons) {
    button.setAttribute('aria-pressed', button.dataset.minutes === String(save.sessionMinutes) ? 'true' : 'false')
  }
  parentStatus.textContent = `${line('Letters', save.letters)} ${line('Numbers', save.numbers)}`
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
    down = { x: event.clientX, y: event.clientY, pick: world?.pick(event.clientX, event.clientY) ?? { type: 'none' } }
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
  stopButton.addEventListener('click', () => world?.halt())
  walkButton.addEventListener('click', () => {
    if (phase !== 'letters' && phase !== 'numbers') return
    window.clearTimeout(promptTimer)
    phase = 'walk'
    world?.leave()
    showHud(true)
    spoken('Tap the ground where you want to walk.')
    mark('')
  })
  replayButton.addEventListener('click', () => replay())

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
    const minutes: SessionMinutes = save.sessionMinutes
    save = emptySave()
    save.sessionMinutes = minutes
    persist()
    paintParent()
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
    stoppedScreen.hidden = true
    parentScreen.hidden = true
    startScreen.hidden = false
    showHud(false)
    mark('')
  })
  closeParentButton.addEventListener('click', () => closeParent())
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

async function main(): Promise<void> {
  bindChrome()
  if (!view) {
    startScreen.hidden = true
    unsupportedScreen.hidden = false
    return
  }
  try {
    world = await World.create(view)
  } catch {
    startScreen.hidden = true
    unsupportedScreen.hidden = false
    return
  }
  bindPointer(view)
  world.onArrive = (place: Place) => {
    if (phase !== 'walk') return
    if (place === 'letters') startLetters()
    else startNumbers()
  }
  window.__lanternvale = {
    screenPoint: (kind, index) => world?.screenPoint(kind, index ?? 0) ?? { x: 0, y: 0 },
    stats: () => world?.stats() ?? { calls: 0, triangles: 0, pixelRatio: 1, height: 0 },
  }
  const alreadyStopped =
    !testMode &&
    (isHardStopped(save, new Date()) ||
      (save.sessionStartedAt != null && Date.now() >= save.sessionStartedAt + save.sessionMinutes * 60_000))
  if (alreadyStopped) {
    if (!save.stoppedOn) {
      save.stoppedOn = dayKey(new Date())
      persist()
    }
    showStoppedNow()
  }
  window.setInterval(tick, 400)
}

declare global {
  interface Window {
    __lanternvale?: {
      screenPoint: (kind: 'letters' | 'numbers' | 'choice', index?: number) => { x: number; y: number }
      stats: () => { calls: number; triangles: number; pixelRatio: number; height: number }
    }
  }
}

void main()
