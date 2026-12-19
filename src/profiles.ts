import { emptySave, loadSave, type SaveData } from './mastery.ts'

export const PROFILE_LIMIT = 4
export const SAVE_PREFIX = 'LV2.'

export type ChildProfile = {
  id: string
  name: string
  save: SaveData
}

export type ProfileBook = {
  version: 2
  activeId: string
  profiles: ChildProfile[]
}

export function emptyBook(): ProfileBook {
  const profile = { id: 'explorer', name: 'Explorer', save: emptySave() }
  return { version: 2, activeId: profile.id, profiles: [profile] }
}

export function cleanName(value: string): string {
  const name = value.replace(/\s+/g, ' ').trim().slice(0, 18)
  return name || 'Explorer'
}

function readProfile(value: unknown, index: number): ChildProfile | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Partial<ChildProfile>
  const id = typeof row.id === 'string' && row.id.trim() ? row.id.trim().slice(0, 40) : `child-${index + 1}`
  const name = cleanName(typeof row.name === 'string' ? row.name : 'Explorer')
  const save = loadSave(JSON.stringify(row.save ?? {}))
  return { id, name, save }
}

/** Accept a version 2 book, or wrap an older single save as Explorer. */
export function readBook(value: unknown): ProfileBook {
  if (!value || typeof value !== 'object') return emptyBook()
  const row = value as Partial<ProfileBook> & Partial<SaveData>
  if (row.version === 2 && Array.isArray(row.profiles)) {
    const profiles = row.profiles.map((item, index) => readProfile(item, index)).filter((item): item is ChildProfile => !!item).slice(0, PROFILE_LIMIT)
    if (!profiles.length) return emptyBook()
    const activeId = profiles.some((item) => item.id === row.activeId) ? String(row.activeId) : profiles[0]!.id
    return { version: 2, activeId, profiles }
  }
  if (row.world || row.letters) {
    const book = emptyBook()
    book.profiles[0]!.save = loadSave(JSON.stringify(row))
    return book
  }
  return emptyBook()
}

export function loadBook(raw: string | null): ProfileBook {
  if (!raw) return emptyBook()
  try {
    return readBook(JSON.parse(raw))
  } catch {
    return emptyBook()
  }
}

export function activeProfile(book: ProfileBook): ChildProfile {
  return book.profiles.find((item) => item.id === book.activeId) ?? book.profiles[0]!
}

export function writeActive(book: ProfileBook, save: SaveData): ProfileBook {
  return {
    ...book,
    profiles: book.profiles.map((item) => (item.id === book.activeId ? { ...item, save } : item)),
  }
}

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let bin = ''
  for (const byte of bytes) bin += String.fromCharCode(byte)
  return btoa(bin)
}

function fromBase64(text: string): string {
  const bin = atob(text)
  const bytes = Uint8Array.from(bin, (char) => char.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

export function exportSaveCode(book: ProfileBook): string {
  return SAVE_PREFIX + toBase64(JSON.stringify(book))
}

export function importSaveCode(code: string): { ok: true; book: ProfileBook } | { ok: false; error: string } {
  const trimmed = code.trim()
  if (!trimmed) return { ok: false, error: 'Paste a save code first.' }
  if (!trimmed.startsWith(SAVE_PREFIX)) return { ok: false, error: 'That is not a Lanternvale save code.' }
  try {
    const parsed = JSON.parse(fromBase64(trimmed.slice(SAVE_PREFIX.length))) as unknown
    if (!parsed || typeof parsed !== 'object' || (parsed as { version?: unknown }).version !== 2) {
      return { ok: false, error: 'That save code is damaged.' }
    }
    const book = readBook(parsed)
    if (!book.profiles.length) return { ok: false, error: 'That save code is damaged.' }
    return { ok: true, book }
  } catch {
    return { ok: false, error: 'That save code is damaged.' }
  }
}

export function addProfile(book: ProfileBook, name: string): ProfileBook {
  if (book.profiles.length >= PROFILE_LIMIT) return book
  const id = `child-${Date.now().toString(36)}-${book.profiles.length + 1}`
  const profile = { id, name: cleanName(name), save: emptySave() }
  return { version: 2, activeId: id, profiles: [...book.profiles, profile] }
}

export function renameProfile(book: ProfileBook, name: string): ProfileBook {
  const next = cleanName(name)
  return {
    ...book,
    profiles: book.profiles.map((item) => (item.id === book.activeId ? { ...item, name: next } : item)),
  }
}
