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
