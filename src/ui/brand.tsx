import { memo } from 'react'
/** Marke, Symbole und Porträts von EUROLITY (eigene SVG-Zeichnungen). */
import { AVATAR_COUNT, avatarInfo, Portrait } from './avatars'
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

/** 30 illustrierte Porträts (avatars.tsx) mit Ring in Spielerfarbe. */
export const AVATARS = AVATAR_COUNT
export const Avatar = memo(function Avatar({ i, color, size = 40 }: { i: number; color?: string; size?: number }) {
  return (
    <span className="avatar" style={{ width: size, height: size, ['--c' as string]: color ?? '#729EB8' }} aria-hidden="true">
      <Portrait i={i} size={size} framed={false} title={avatarInfo(i).role} />
    </span>
  )
})
/** Farbmarke mit Symbol, damit Besitz nicht nur über Farbe erkennbar ist. */
export function ColorMark({ c, size = 18 }: { c: ColorId; size?: number }) {
  return (
    <span className="color-mark" style={{ background: colorHex[c], width: size, height: size, fontSize: size * 0.62 }} title={colorName[c]}>
      {colorSymbol[c]}
    </span>
  )
}
