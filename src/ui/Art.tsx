import {
  Coins,
  Factory,
  BookOpen,
  Handshake,
  Landmark,
  Feather,
  Ship,
  Sun,
  Compass as SmallCompass,
} from 'lucide-react'
import { labels, type Resource, type BuildingKind } from '../engine/model'
export const resIcons = {
  kapital: Coins,
  industrie: Factory,
  wissen: BookOpen,
  diplomatie: Handshake,
}
export function Res({ r, n }: { r: Resource; n?: number }) {
  const Icon = resIcons[r]
  return (
    <span className={'res ' + r} title={labels[r]}>
      <Icon size={16} />
      {n !== undefined && <b>{n}</b>}
    </span>
  )
}
export function Avatar({ i, size = 22 }: { i: number; size?: number }) {
  const I = [Landmark, Feather, Ship, Sun][i] ?? SmallCompass
  return <I size={size} strokeWidth={1.6} />
}
export function Compass({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden="true"
    >
      <g stroke="currentColor">
        <circle cx="50" cy="50" r="32" strokeWidth="1.7" />
        <circle cx="50" cy="50" r="28" strokeWidth=".7" />
        {Array.from({ length: 16 }, (_, i) => (
          <path
            key={i}
            d="M50 18v4"
            transform={'rotate(' + i * 22.5 + ' 50 50)'}
          />
        ))}
        {[45, 135, 225, 315].map((d) => (
          <path
            key={d}
            d="M50 25 53 47 50 50 47 47Z"
            transform={'rotate(' + d + ' 50 50)'}
            fill="currentColor"
          />
        ))}
        {[0, 90, 180, 270].map((d) => (
          <g key={d} transform={'rotate(' + d + ' 50 50)'}>
            <path d="M50 4 57 43 50 50Z" fill="currentColor" />
            <path d="M50 4 43 43 50 50Z" fill="#192a30" />
          </g>
        ))}
        <circle cx="50" cy="50" r="3" fill="currentColor" />
      </g>
    </svg>
  )
}
export function Piece({
  kind,
  color = '#66899a',
}: {
  kind: BuildingKind
  color?: string
}) {
  const big = kind === 'center',
    science = kind === 'research',
    culture = kind === 'culture'
  return (
    <g stroke="#463e35" strokeWidth="1" strokeLinejoin="round">
      <ellipse
        cx="22"
        cy="34"
        rx="18"
        ry="5"
        fill="#25353b"
        opacity=".22"
        stroke="none"
      />
      <path d="m3 28 21-10 18 9v3l-21 11-18-9z" fill="#8a6e4c" />
      <path d="m3 28 21-10 18 9-21 11z" fill="#ddbc88" />
      <path d="m4 29 17 8 19-9" fill="none" stroke="#f4ddaa" strokeWidth=".7" />
      <path d="m6 16 15 7v12L6 28z" fill="#c29d71" />
      <path d="m21 23 17-8v13l-17 8z" fill="#efdbab" />
      {culture ? (
        <>
          <path d="m4 16 17 8 19-9-17-8z" fill={color} />
          <path d="m5 17 8-12 10 18z" fill="#eadac2" />
          <path d="m8 16 5-7 6 12z" fill="#937157" />
          {[0, 1, 2].map((n) => (
            <path
              key={n}
              d={'m' + (8 + n * 4) + ' ' + (18 + n * 2) + ' 2 1v10l-2-1z'}
              fill="#fff1d1"
            />
          ))}
        </>
      ) : science ? (
        <>
          <path d="m4 16 17 8 19-9-18-8Z" fill="#9b896d" />
          <path d="M13 14Q13-3 23 1Q30 2 32 13L23 18Z" fill={color} />
          <path
            d="M22 1q-5 5-5 14m7-13q5 4 5 12"
            stroke="#fcdf90"
            strokeWidth=".8"
            fill="none"
          />
          <path d="m12 13 10 5 11-5v2l-11 5-10-5z" fill="#dec08a" />
          <path d="M23 2v-5m-2 2h4" stroke="#614d31" />
        </>
      ) : (
        <>
          <path
            d={
              big
                ? 'm2 14 9-9 13 5 7-4 11 8-20 11z'
                : 'm3 16 9-11 17 1 11 9-19 9z'
            }
            fill={color}
          />
          <path d="m3 16 9-11 10 18z" fill="#ddc59a" />
          <path
            d="m13 7 15 1 9 7-15 7"
            fill="#fff6d8"
            opacity=".17"
            stroke="none"
          />
          <path d="m12 9 4 6-7-2z" fill="#907057" />
          {big ? (
            <g>
              <path d="m26 13 6 3 6-3v-12l-6-3-6 3z" fill="#e1c18b" />
              <path d="m32 3 6-2v12l-6 3z" fill="#aa865b" />
              <path d="m24 1 7-8 9 7-8 5z" fill={color} />
              <path d="m28 6 2 1v4l-2-1z" fill="#4a4940" />
            </g>
          ) : (
            <path d="m26 7 3 1 2-1v-5l-3-1-2 1z" fill="#ad7958" />
          )}
        </>
      )}
      {[0, 1, 2].map((i) => (
        <path
          key={i}
          d={'m' + (24 + i * 4) + ' ' + (24 - i * 1.9) + ' 1.8-.9v5l-1.8 1z'}
          fill="#57564c"
        />
      ))}
      <path d="m9 20 2 1v5l-2-1zm5 2 2 1v5l-2-1z" fill="#5b5649" />
    </g>
  )
}
