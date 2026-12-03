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
/**
 * Jede Frage gehört in die Epoche, deren Zeitraum das Jahr enthält, auf das sie sich bezieht.
 * Das Jahr steht meist in Frage, Antwort oder Erklärung. Für Fragen ohne Jahreszahl ist das
 * belegte Gründungs- bzw. Ereignisjahr hier ausdrücklich angegeben (Quellen: HISTORICAL_SOURCES.md).
 */
const explicitYear: [string, number][] = [
  ['Wie viele Staaten gründeten die Montanunion', 1951], // Vertrag von Paris, 18. April 1951
  ['Wofür steht die Abkürzung EWG', 1957], // Römische Verträge, 25. März 1957
  ['offizielle Sitz des Europäischen Parlaments', 1952], // Gemeinsame Versammlung tagt ab 1952 in Straßburg
  ['Welche Organisation ist von der EU unabhängig', 1949], // Europarat gegründet am 5. Mai 1949
  ['Welche Institution schlägt in der Regel neue EU-Gesetze vor', 1958], // EWG-Kommission ab 1958
  ['Wer vertritt die Mitgliedstaaten im Rat', 1958], // EWG-Ministerrat ab 1958
  ['Welche Aufgabe hat der Europäische Rat', 1974], // Pariser Gipfel, Dezember 1974
  ['vier Freiheiten des Binnenmarkts', 1993], // Binnenmarkt ab 1. Januar 1993
  ['Motive auf den Euro-Banknoten', 2002], // Euro-Bargeld ab 1. Januar 2002
]
function yearOf(q: (typeof questions)[number]): number {
  const fixed = explicitYear.find(([k]) => q.prompt.includes(k))
  if (fixed) return fixed[1]
  const m = (q.prompt + ' ' + q.options[q.correct] + ' ' + q.explanation).match(/\b(19[4-9]\d|20[0-2]\d)\b/)
  if (!m) throw new Error('Keine Jahreszahl für Testfrage: ' + q.prompt)
  return Number(m[1])
}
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
  const own_q = questions.filter((q) => yearOf(q) >= b.from && yearOf(q) <= b.to)
  const qs = own_q.map((q, k) => {
    const y = yearOf(q)
    const ref =
      archiveEntries.find((a) => a.source === q.source) ??
      [...archiveEntries].sort((a, c) => Math.abs(a.year - y) - Math.abs(c.year - y))[0]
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
      year: y,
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
