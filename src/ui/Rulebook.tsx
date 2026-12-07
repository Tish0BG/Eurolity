/**
 * Bildschirm „Spielregeln“: zeigt nur das Regelheft als PDF (public/eurolity-spielregeln.pdf), direkt im Bildschirm.
 * Telefone und Tablets zeigen eingebettete PDFs oft nicht an; dort erscheinen dieselben Seiten aus RulesPrint
 * (der Vorlage der PDF-Datei) als verkleinerte A4-Blätter.
 */
import { useEffect, useRef, useState } from 'react'
import { Download, ExternalLink } from 'lucide-react'
import { Screen } from './screens'
import { RulesPrint } from './RulesPrint'

const PDF = '/eurolity-spielregeln.pdf'
/** Breite einer A4-Seite in CSS-Pixeln (210 mm) */
const A4_PX = 793.7

function useSheets() {
  const q = () => typeof matchMedia === 'function' && (matchMedia('(pointer: coarse)').matches || matchMedia('(max-width: 760px)').matches)
  const [sheets, setSheets] = useState(q)
  useEffect(() => {
    if (typeof matchMedia !== 'function') return
    const m = [matchMedia('(pointer: coarse)'), matchMedia('(max-width: 760px)')]
    const f = () => setSheets(q())
    m.forEach((x) => x.addEventListener('change', f))
    return () => m.forEach((x) => x.removeEventListener('change', f))
  }, [])
  return sheets
}

function Sheets() {
  const ref = useRef<HTMLDivElement>(null)
  const [k, setK] = useState(0.45)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setK(Math.min(1, el.clientWidth / A4_PX)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <div className="rules-sheets" ref={ref} style={{ ['--k' as string]: k }} data-testid="rules-sheets">
      <RulesPrint />
    </div>
  )
}

export function Rulebook({ onBack }: { onBack: () => void }) {
  const sheets = useSheets()
  return (
    <Screen title="Spielregeln" onBack={onBack} wide>
      <div className="rules-pdf">
        <div className="rules-pdf-bar">
          <span className="muted small">Das Regelheft als PDF – zum Lesen, Drucken oder Teilen.</span>
          <a className="btn" href={PDF} target="_blank" rel="noopener">
            <ExternalLink size={16} /> In neuem Tab
          </a>
          <a className="btn gold" href={PDF} download="EUROLITY-Spielregeln.pdf">
            <Download size={16} /> Herunterladen
          </a>
        </div>
        {sheets ? <Sheets /> : <iframe className="rules-frame" src={`${PDF}#navpanes=0&view=FitH`} title="Spielregeln (PDF)" data-testid="rules-pdf" />}
      </div>
    </Screen>
  )
}
