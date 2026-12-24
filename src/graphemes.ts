import { phonemeSoundFile } from './audio.ts'

/** Split a reading word into graphemes a child can sound out, then blend. */

const TEAMS = ['igh', 'air', 'ear', 'ure', 'sh', 'ch', 'th', 'wh', 'ck', 'ng', 'qu', 'ee', 'ea', 'ai', 'ay', 'oa', 'ow', 'oo', 'ar', 'or', 'er', 'ir', 'ur', 'oi', 'oy', 'ou', 'ie', 'ue']

export type Grapheme = {
  text: string
  /** Letters whose Phonicademy clips play while this tile is highlighted. */
  sounds: string[]
}

export function splitGraphemes(word: string): Grapheme[] {
  const clean = word.toLowerCase().replace(/[^a-z]/g, '')
  const silentE = clean.length >= 3 && clean.endsWith('e') && !'aeiou'.includes(clean[clean.length - 2] ?? '') && 'aeiou'.includes(clean[clean.length - 3] ?? '')
  const body = silentE ? clean.slice(0, -1) : clean
  const parts: Grapheme[] = []
  let i = 0
  while (i < body.length) {
    const team = TEAMS.find((item) => body.startsWith(item, i))
    if (team) {
      parts.push({ text: team, sounds: phonemeSoundFile(team) ? [team] : team === 'ck' ? ['k'] : team.split('') })
      i += team.length
      continue
    }
    const letter = body[i] ?? ''
    parts.push({ text: letter, sounds: [letter] })
    i += 1
  }
  if (silentE) parts.push({ text: 'e', sounds: [] })
  return parts
}
