/** Generous reading matcher. Pure, so unit tests do not need a microphone. */

const HOMOPHONES: Record<string, string> = {
  son: 'sun',
  read: 'red',
  four: 'for',
  too: 'to',
  two: 'to',
  won: 'one',
  sea: 'see',
  be: 'bee',
  bee: 'bee',
  ate: 'eight',
  write: 'right',
  no: 'know',
  know: 'know',
  hear: 'here',
  here: 'here',
}

const FILLER = new Set(['um', 'uh', 'the', 'a', 'and', 'please', 'okay', 'ok'])

export function normalizeReading(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => HOMOPHONES[word] ?? word)
}

export type ReadingMatch = {
  ok: boolean
  matched: string[]
}

/** Accept a spoken word or sentence. Sentences pass when the key words are present. */
export function matchSpokenReading(transcript: string, expectedText: string): ReadingMatch {
  const heard = normalizeReading(transcript)
  const expected = normalizeReading(expectedText)
  if (!expected.length) return { ok: false, matched: [] }
  if (expected.length === 1) {
    const want = expected[0]!
    const ok = heard.some((word) => word === want || word.includes(want))
    return { ok, matched: ok ? [want] : [] }
  }
  const key = expected.filter((word) => !FILLER.has(word))
  const need = key.length ? key : expected
  const matched: string[] = []
  let cursor = 0
  for (const word of need) {
    const at = heard.findIndex((item, index) => index >= cursor && (item === word || item.includes(word)))
    if (at < 0) continue
    matched.push(word)
    cursor = at + 1
  }
  const ok = matched.length >= Math.max(1, need.length - 1) && matched.length >= Math.ceil(need.length * 0.6)
  return { ok, matched }
}

export function speechSupported(): boolean {
  if (typeof window === 'undefined') return false
  const host = window as Window & { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }
  return typeof host.SpeechRecognition === 'function' || typeof host.webkitSpeechRecognition === 'function'
}
