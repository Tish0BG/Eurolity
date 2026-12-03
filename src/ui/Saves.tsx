import { useRef, useState } from 'react'
import { Upload, Download, Save, FolderOpen, Trash2 } from 'lucide-react'
import { deserializeGame, serializeGame } from '../engine/rules'
import type { GameState } from '../engine/model'
import { key, loadSlot, saveSlot } from './storage'
export default function Saves({
  s,
  resume,
}: {
  s: GameState | null
  resume: (s: GameState) => void
}) {
  const [msg, setMsg] = useState(''),
    [, refresh] = useState(0),
    [confirm, setConfirm] = useState('')
  const file = useRef<HTMLInputElement>(null)
  function perform(fn: () => void) {
    try {
      fn()
      refresh((x) => x + 1)
      setConfirm('')
    } catch {
      setMsg(
        'Der Spielstand konnte nicht verarbeitet werden. Prüfe Datei und verfügbaren Speicher.'
      )
    }
  }
  function exp() {
    const data = s ? serializeGame(s) : loadSlot('auto')?.json
    if (!data) return
    const url = URL.createObjectURL(
      new Blob([data], { type: 'application/json' })
    )
    const a = document.createElement('a')
    a.href = url
    a.download = 'europa-spielstand.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }
  return (
    <div className="stack">
      {['auto', '1', '2', '3'].map((id) => {
        const x = loadSlot(id),
          label =
            id === 'auto' ? 'Automatische Speicherung' : 'Speicherplatz ' + id
        return (
          <div className="slot" key={id}>
            <div>
              <strong>{label}</strong>
              <small>
                {x
                  ? 'Runde ' +
                    x.round +
                    ' · ' +
                    x.name +
                    ' · ' +
                    new Date(x.date).toLocaleString('de-DE')
                  : 'Frei'}
              </small>
            </div>
            <div className="row">
              {x && (
                <button
                  title="Laden"
                  aria-label={label + ' laden'}
                  onClick={() => perform(() => resume(deserializeGame(x.json)))}
                >
                  <FolderOpen size={16} />
                </button>
              )}
              {s && id !== 'auto' && (
                <button
                  title="Speichern"
                  aria-label={label + ' speichern'}
                  onClick={() =>
                    x && confirm !== 'save' + id
                      ? setConfirm('save' + id)
                      : perform(() => {
                          saveSlot(id, s)
                          setMsg('Partie gespeichert.')
                        })
                  }
                >
                  {confirm === 'save' + id ? (
                    'Überschreiben?'
                  ) : (
                    <Save size={16} />
                  )}
                </button>
              )}
              {x && (
                <button
                  title="Löschen"
                  aria-label={label + ' löschen'}
                  onClick={() =>
                    confirm !== 'del' + id
                      ? setConfirm('del' + id)
                      : perform(() => {
                          localStorage.removeItem(key(id))
                          setMsg('Speicherplatz geleert.')
                        })
                  }
                >
                  {confirm === 'del' + id ? 'Löschen?' : <Trash2 size={16} />}
                </button>
              )}
            </div>
          </div>
        )
      })}
      <div className="row">
        <button onClick={exp} disabled={!s && !loadSlot('auto')}>
          <Download size={16} />
          JSON exportieren
        </button>
        <button onClick={() => file.current?.click()}>
          <Upload size={16} />
          JSON importieren
        </button>
      </div>
      <input
        hidden
        ref={file}
        type="file"
        accept=".json,application/json"
        onChange={async (e) => {
          const f = e.target.files?.[0]
          if (!f) return
          if (f.size > 2000000) {
            setMsg('Diese Datei ist zu groß.')
            return
          }
          try {
            const text = await f.text()
            perform(() => resume(deserializeGame(text)))
          } catch {
            setMsg('Datei konnte nicht gelesen werden.')
          }
          e.target.value = ''
        }}
      />
      <p role="status">{msg}</p>
    </div>
  )
}
