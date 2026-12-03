/** Marke, Symbole und Porträts von EUROLITY (eigene SVG-Zeichnungen). */
import type { Res } from '../core/balance'
import { colorHex, colorName, colorSymbol, type ColorId } from '../core/model'

/** Bildmarke: Sechseck aus sechs Feldern mit Stern in der Mitte. */
export function LogoMark({ size = 40, light = false }: { size?: number; light?: boolean }) {
  const ink = light ? '#F4F0E5' : '#182C42'
  const fills = ['#729EB8', '#A7BE7C', '#61805B', '#C6A15B', '#9B9E99', '#729EB8']
  const hex = (cx: number, cy: number, r: number) =>
    Array.from({ length: 6 }, (_, i) => {
      const a = (Math.PI / 3) * i - Math.PI / 2
      return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`
    }).join(' ')
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="logo-mark">
      <polygon points={hex(50, 50, 48)} fill={ink} />
      {fills.map((f, i) => {
        const a = (Math.PI / 3) * i - Math.PI / 2 + Math.PI / 6
        return <polygon key={i} points={hex(50 + 24 * Math.cos(a), 50 + 24 * Math.sin(a), 12.5)} fill={f} />
      })}
      <polygon points={hex(50, 50, 12.5)} fill="#F4F0E5" />
      <path d="M50 42 L52.4 47.6 L58 48 L53.7 51.6 L55 57 L50 54 L45 57 L46.3 51.6 L42 48 L47.6 47.6 Z" fill="#C6A15B" />
    </svg>
  )
}
export function Logo({ size = 40, light = false, claim = false }: { size?: number; light?: boolean; claim?: boolean }) {
  return (
    <span className={'logo' + (light ? ' light' : '')}>
      <LogoMark size={size} light={light} />
      <span className="logo-text">
        <span className="logo-word" style={{ fontSize: size * 0.62 }}>
          EUROLITY
        </span>
        {claim && <span className="logo-claim">Entdecke Europa. Baue Geschichte.</span>}
      </span>
    </span>
  )
}

const resColor: Record<Res | 'EP', string> = { K: '#C6A15B', I: '#9B9E99', W: '#729EB8', D: '#61805B', EP: '#182C42' }
export const resLabel: Record<Res | 'EP', string> = { K: 'Kapital', I: 'Industrie', W: 'Wissen', D: 'Diplomatie', EP: 'Europapunkte' }
/** Ressourcensymbole: Münze, Zahnrad, Buch, Siegel, Stern. */
export function ResIcon({ r, size = 20 }: { r: Res | 'EP'; size?: number }) {
  const c = resColor[r]
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-label={resLabel[r]} role="img" className="res-icon">
      {r === 'K' && (
        <>
          <circle cx="12" cy="12" r="10" fill={c} />
          <circle cx="12" cy="12" r="7" fill="none" stroke="#fff6dd" strokeWidth="1.4" />
          <text x="12" y="16" textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff6dd">€</text>
        </>
      )}
      {r === 'I' && (
        <>
          <path
            d="M12 2l1.8 2.6 3-.9.6 3.1 3 .9-.9 3 2.6 1.8-2.6 1.8.9 3-3 .9-.6 3.1-3-.9L12 22l-1.8-2.6-3 .9-.6-3.1-3-.9.9-3L2 12l2.6-1.8-.9-3 3-.9.6-3.1 3 .9z"
            fill={c}
          />
          <circle cx="12" cy="12" r="3.6" fill="#f4f0e5" />
        </>
      )}
      {r === 'W' && (
        <>
          <path d="M3 5c3-1 6-1 9 1v14c-3-2-6-2-9-1z" fill={c} />
          <path d="M21 5c-3-1-6-1-9 1v14c3-2 6-2 9-1z" fill="#5a86a0" />
          <path d="M5 8.5c2-.5 3.5-.3 5 .5M5 11.5c2-.5 3.5-.3 5 .5M14 9c1.5-.8 3-1 5-.5M14 12c1.5-.8 3-1 5-.5" stroke="#f4f0e5" strokeWidth="1" fill="none" />
        </>
      )}
      {r === 'D' && (
        <>
          <path d="M8 15l-3 7 4-1.5 2 3 1-7z M16 15l3 7-4-1.5-2 3-1-7z" fill="#a33b33" />
          <circle cx="12" cy="10" r="8" fill={c} />
          <path d="M8 10.5l2.5 2.5 5-5.5" stroke="#f4f0e5" strokeWidth="2" fill="none" strokeLinecap="round" />
        </>
      )}
      {r === 'EP' && (
        <>
          <polygon points="12,1.5 21.1,6.75 21.1,17.25 12,22.5 2.9,17.25 2.9,6.75" fill={c} />
          <path d="M12 6l1.7 3.8 4.1.4-3.1 2.7.9 4-3.6-2.1-3.6 2.1.9-4-3.1-2.7 4.1-.4z" fill="#C6A15B" />
        </>
      )}
    </svg>
  )
}
export function ResAmount({ r, n, size = 18 }: { r: Res | 'EP'; n: number; size?: number }) {
  return (
    <span className="res-amount" title={`${n} ${resLabel[r]}`}>
      <ResIcon r={r} size={size} />
      <b>{n}</b>
    </span>
  )
}

/** Sechs gezeichnete Porträts (stilisierte Delegierte). */
export const AVATARS = 6
export function Avatar({ i, color, size = 40 }: { i: number; color?: string; size?: number }) {
  const skin = ['#f1c9a5', '#d9a47c', '#a8714d', '#f3d2b3', '#8a5a3c', '#e8b892'][i % 6]
  const hair = ['#3b2a20', '#c48a3f', '#1e1e1e', '#8c8c8c', '#5a3220', '#d9c07a'][i % 6]
  const bg = color ?? '#729EB8'
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className="avatar" aria-hidden="true">
      <circle cx="24" cy="24" r="24" fill={bg} />
      <path d="M8 46c2-9 8-13 16-13s14 4 16 13z" fill="#26333c" />
      <path d="M20 33l4 6 4-6z" fill="#f4f0e5" />
      <circle cx="24" cy="21" r="9" fill={skin} />
      {i % 6 === 0 && <path d="M15 20c0-7 5-10 9-10s9 3 9 10c-2-4-5-5-9-5s-7 1-9 5z" fill={hair} />}
      {i % 6 === 1 && <path d="M14 23c0-9 5-13 10-13s10 4 10 13l-2 8c0-6-1-12-8-12s-8 6-8 12z" fill={hair} />}
      {i % 6 === 2 && (
        <>
          <path d="M15 19c1-6 5-8 9-8s8 2 9 8c-3-2-6-3-9-3s-6 1-9 3z" fill={hair} />
          <rect x="17" y="20" width="14" height="3" rx="1.5" fill="none" stroke="#26333c" strokeWidth="1.2" />
        </>
      )}
      {i % 6 === 3 && <path d="M15 19c1-5 4-8 9-8s8 3 9 8l-1 3c-1-4-4-6-8-6s-7 2-8 6z" fill={hair} />}
      {i % 6 === 4 && (
        <>
          <circle cx="24" cy="12" r="5" fill={hair} />
          <path d="M15 21c0-6 4-9 9-9s9 3 9 9c-2-3-5-4-9-4s-7 1-9 4z" fill={hair} />
        </>
      )}
      {i % 6 === 5 && <path d="M14 26c-1-10 4-15 10-15s11 5 10 15c-1-5-3-9-10-9s-9 4-10 9z" fill={hair} />}
      <circle cx="20.5" cy="21.5" r="1.1" fill="#26333c" />
      <circle cx="27.5" cy="21.5" r="1.1" fill="#26333c" />
      <path d="M21 26c2 1.5 4 1.5 6 0" stroke="#8a4b3a" strokeWidth="1.2" fill="none" strokeLinecap="round" />
    </svg>
  )
}
/** Farbmarke mit Symbol, damit Besitz nicht nur über Farbe erkennbar ist. */
export function ColorMark({ c, size = 18 }: { c: ColorId; size?: number }) {
  return (
    <span className="color-mark" style={{ background: colorHex[c], width: size, height: size, fontSize: size * 0.62 }} title={colorName[c]}>
      {colorSymbol[c]}
    </span>
  )
}
