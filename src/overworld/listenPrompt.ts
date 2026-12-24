/** Visible cue when the child must find a letter by listening. The letter itself stays off the prompt. */
export const LISTEN_LETTER = 'Listen and find the letter!'

export function singleLetter(value: string): boolean {
  return /^[A-Za-z]$/.test(value)
}

/** True when a find-a-letter tray would otherwise print the target letter. */
export function hidesLetterPrompt(text: string, answer: string): boolean {
  if (!singleLetter(answer)) return false
  const shown = text.trim()
  if (!shown) return true
  if (singleLetter(shown)) return true
  if (/^find\b/i.test(shown)) return true
  return shown.toLowerCase() === answer.toLowerCase()
}

/** Prompt the child sees. Letter hunts become a listen cue; other tasks keep their text. */
export function visibleQuestPrompt(text: string, answer: string): string {
  return hidesLetterPrompt(text, answer) ? LISTEN_LETTER : text
}
