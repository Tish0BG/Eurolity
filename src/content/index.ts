/**
 * Historische Inhalte der fünf Epochen. Format siehe docs/INHALTE-LIEFERN.md.
 * Solange `status: "test"` gesetzt ist, zeigt das Spiel ein Abzeichen „Testinhalt“.
 */
import e1 from './epochs/epoch-01.json'
import e2 from './epochs/epoch-02.json'
import e3 from './epochs/epoch-03.json'
import e4 from './epochs/epoch-04.json'
import e5 from './epochs/epoch-05.json'

export interface ArchiveEntry {
  id: string
  year: number
  date: string
  title: string
  text: string
  source: string
}
export interface QuizQuestion {
  id: string
  epochId: string
  status?: 'test' | 'final'
  question: string
  answers: string[]
  correctAnswerIndex: number
  explanation: string
  archiveEntryId: string | null
  source: string
  /** Jahr, auf das sich die Frage bezieht (optional). Muss im Zeitraum der Epoche liegen. */
  year?: number
}
export interface Epoch {
  id: string
  status?: 'test' | 'final'
  title: string
  period: { from: number; to: number; label: string }
  intro: string
  illustration: string
  archive: ArchiveEntry[]
  sources: string[]
  questions: QuizQuestion[]
  mapChanges: string[]
}

export const epochs: Epoch[] = [e1, e2, e3, e4, e5] as Epoch[]
export const MIN_QUESTIONS_PER_EPOCH = 6

/** Prüft die Inhalte. Gibt eine Liste verständlicher Fehler zurück (leer = in Ordnung). */
export function validateContent(list: Epoch[] = epochs): string[] {
  const problems: string[] = []
  if (list.length !== 5) problems.push(`Es müssen genau 5 Epochen sein, gefunden: ${list.length}.`)
  const ids = new Set<string>()
  list.forEach((e, i) => {
    if (!e.id || !e.title) problems.push(`Epoche ${i + 1}: ID oder Titel fehlt.`)
    if (e.questions.length < MIN_QUESTIONS_PER_EPOCH)
      problems.push(`${e.id}: nur ${e.questions.length} Fragen, mindestens ${MIN_QUESTIONS_PER_EPOCH} nötig.`)
    const archiveIds = new Set(e.archive.map((a) => a.id))
    for (const q of e.questions) {
      if (ids.has(q.id)) problems.push(`Doppelte Fragen-ID ${q.id}.`)
      ids.add(q.id)
      if (q.epochId !== e.id) problems.push(`${q.id}: gehört zu ${q.epochId}, liegt aber in ${e.id}.`)
      if (q.answers.length !== 4) problems.push(`${q.id}: braucht genau 4 Antworten.`)
      if (!(q.correctAnswerIndex >= 0 && q.correctAnswerIndex < q.answers.length))
        problems.push(`${q.id}: richtige Antwort liegt außerhalb der Antworten.`)
      if (q.year !== undefined && (q.year < e.period.from || q.year > e.period.to))
        problems.push(`${q.id}: bezieht sich auf ${q.year}, liegt aber außerhalb von ${e.period.label}.`)
      if (q.archiveEntryId && !archiveIds.has(q.archiveEntryId))
        problems.push(`${q.id}: Archiveintrag ${q.archiveEntryId} fehlt in ${e.id}.`)
    }
  })
  return problems
}

export const isTestContent = (e: Epoch) => e.status !== 'final'
