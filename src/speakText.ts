/** Local whole-word and sentence speech. Missing speechSynthesis is a quiet no-op. */

export const WHOLE_TEXT_RATE = 0.9

type SpeakHost = {
  speechSynthesis?: {
    cancel: () => void
    speak: (utterance: unknown) => void
    getVoices?: () => { lang: string; name: string }[]
  }
  SpeechSynthesisUtterance?: new (text: string) => {
    rate: number
    lang: string
    voice: { lang: string; name: string } | null
  }
}

/** Speak a short carrier, then run `after`. Missing speech calls `after` immediately. */
export function speakThen(text: string, after: () => void, host: SpeakHost = globalThis as SpeakHost): void {
  const clean = text.replace(/\s+/g, ' ').trim()
  const synth = host.speechSynthesis
  const Utterance = host.SpeechSynthesisUtterance
  if (!clean || !synth || typeof synth.speak !== 'function' || typeof Utterance !== 'function') {
    after()
    return
  }
  try {
    synth.cancel()
    const utterance = new Utterance(clean) as {
      rate: number
      lang: string
      voice: { lang: string; name: string } | null
      onend: (() => void) | null
      onerror: (() => void) | null
    }
    utterance.rate = WHOLE_TEXT_RATE
    utterance.lang = 'en-US'
    let done = false
    const finish = () => {
      if (done) return
      done = true
      after()
    }
    utterance.onend = finish
    utterance.onerror = finish
    synth.speak(utterance)
    const timer = (globalThis as { setTimeout?: typeof setTimeout }).setTimeout
    timer?.(finish, 1600)
  } catch {
    after()
  }
}

export function speakWholeText(text: string, host: SpeakHost = globalThis as SpeakHost): boolean {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean) return false
  try {
    const synth = host.speechSynthesis
    const Utterance = host.SpeechSynthesisUtterance
    if (!synth || typeof synth.speak !== 'function' || typeof Utterance !== 'function') return false
    synth.cancel()
    const utterance = new Utterance(clean)
    utterance.rate = WHOLE_TEXT_RATE
    utterance.lang = 'en-US'
    const voices = typeof synth.getVoices === 'function' ? synth.getVoices() : []
    const english = voices.find((voice) => voice.lang.toLowerCase().startsWith('en'))
    if (english) utterance.voice = english
    synth.speak(utterance)
    return true
  } catch {
    return false
  }
}
