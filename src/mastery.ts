export const STREAK_TO_MASTER = 5
export const SESSION_CHOICES = [5, 10, 15] as const
export type SessionMinutes = (typeof SESSION_CHOICES)[number]

export type TaskProgress = {
  correctInARow: number
  mastered: boolean
  answered: number
  correct: number
}

export type SaveData = {
  letters: TaskProgress
  numbers: TaskProgress
  sessionMinutes: SessionMinutes
  sessionStartedAt: number | null
  stoppedOn: string | null
}

export function emptyProgress(): TaskProgress {
  return { correctInARow: 0, mastered: false, answered: 0, correct: 0 }
}

export function emptySave(): SaveData {
  return {
    letters: emptyProgress(),
    numbers: emptyProgress(),
    sessionMinutes: 10,
    sessionStartedAt: null,
    stoppedOn: null,
  }
}

export function recordAnswer(progress: TaskProgress, ok: boolean): TaskProgress {
  const correctInARow = ok ? progress.correctInARow + 1 : 0
  return {
    correctInARow,
    mastered: progress.mastered || correctInARow >= STREAK_TO_MASTER,
    answered: progress.answered + 1,
    correct: progress.correct + (ok ? 1 : 0),
  }
}

export function dayKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function isHardStopped(save: SaveData, now: Date): boolean {
  return save.stoppedOn === dayKey(now)
}

export function isSessionChoice(value: number): value is SessionMinutes {
  return value === 5 || value === 10 || value === 15
}

function readProgress(value: unknown): TaskProgress {
  const blank = emptyProgress()
  if (!value || typeof value !== 'object') return blank
  const row = value as Partial<TaskProgress>
  return {
    correctInARow: typeof row.correctInARow === 'number' ? row.correctInARow : 0,
    mastered: row.mastered === true,
    answered: typeof row.answered === 'number' ? row.answered : 0,
    correct: typeof row.correct === 'number' ? row.correct : 0,
  }
}

export function loadSave(raw: string | null): SaveData {
  if (!raw) return emptySave()
  try {
    const parsed = JSON.parse(raw) as Partial<SaveData>
    const minutes = typeof parsed.sessionMinutes === 'number' ? parsed.sessionMinutes : 10
    return {
      letters: readProgress(parsed.letters),
      numbers: readProgress(parsed.numbers),
      sessionMinutes: isSessionChoice(minutes) ? minutes : 10,
      sessionStartedAt: typeof parsed.sessionStartedAt === 'number' ? parsed.sessionStartedAt : null,
      stoppedOn: typeof parsed.stoppedOn === 'string' ? parsed.stoppedOn : null,
    }
  } catch {
    return emptySave()
  }
}

export const STORAGE_KEY = 'lanternvale.v1'
