/**
 * Einmalige Umwandlung: Die Archivtexte und Fragen von EUROPA 4.0 werden als
 * TESTINHALTE in das neue Epochenformat von EUROLITY übertragen.
 * Die endgültigen fünf Epochen werden später geliefert (siehe docs/INHALTE-LIEFERN.md).
 */
import { writeFileSync } from 'node:fs'
import { archive, events, questions } from '../../src/data/history'

const blocks = [
  { from: 1945, to: 1956 },
  { from: 1957, to: 1972 },
  { from: 1973, to: 1988 },
  { from: 1989, to: 2004 },
  { from: 2005, to: 2020 },
]
const entries = [...events, ...archive].sort((a, b) => a.year - b.year)
const perEpoch = Math.ceil(questions.length / 5)
blocks.forEach((b, i) => {
  const id = `epoch-0${i + 1}`
  const own = entries.filter((e) => e.year >= b.from && e.year <= b.to)
  const archiveEntries = own.map((e, k) => ({
    id: `${id}-archiv-${String(k + 1).padStart(2, '0')}`,
    year: e.year,
    date: e.date,
    title: e.title,
    text: e.text,
    source: e.source,
  }))
  const qs = questions.slice(i * perEpoch, (i + 1) * perEpoch).map((q, k) => {
    const ref = archiveEntries.find((a) => a.source === q.source) ?? archiveEntries[0]
    return {
      id: `${id}-question-${String(k + 1).padStart(2, '0')}`,
      epochId: id,
      status: 'test',
      question: q.prompt,
      answers: q.options,
      correctAnswerIndex: q.correct,
      explanation: q.explanation,
      archiveEntryId: ref?.id ?? null,
      source: q.source,
      difficulty: q.difficulty,
    }
  })
  const epoch = {
    id,
    status: 'test',
    title: `Epoche ${i + 1} (Testinhalt)`,
    period: { from: b.from, to: b.to, label: `${b.from}–${b.to}` },
    intro:
      'Testinhalt: Diese Epoche verwendet vorläufig Archivtexte aus EUROPA 4.0. Die endgültigen Texte werden später geliefert.',
    illustration: `/art/era-${Math.min(i, 5)}.webp`,
    archive: archiveEntries,
    sources: [...new Set(archiveEntries.map((a) => a.source))],
    questions: qs,
    mapChanges: [],
  }
  writeFileSync(`src/content/epochs/${id}.json`, JSON.stringify(epoch, null, 2) + '\n')
  console.log(id, archiveEntries.length, 'Archiv', qs.length, 'Fragen')
})
