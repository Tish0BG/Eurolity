import { useId, type ReactNode } from 'react'
import {
  botNames,
  colors,
  labels,
  type BotPersonality,
  type Resource,
} from '../engine/model'

type Action = 'build' | 'route' | 'trade' | 'invest'
const actionLabels: Record<Action, string> = {
  build: 'Bauen',
  route: 'Route bauen',
  trade: 'Handeln',
  invest: 'Investieren',
}
const ink = '#332c27'
const ivory = '#fff0c8'
const brass = '#daae65'
const slate = '#354e55'

/** One shared artboard keeps miniature pieces legible beside text and numbers. */
function Miniature({
  size,
  label,
  children,
}: {
  size: number
  label: string
  children: ReactNode
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label={label}
      style={{
        display: 'inline-block',
        verticalAlign: 'middle',
        flexShrink: 0,
      }}
      stroke={ink}
      strokeWidth={1.5}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <ellipse
        cx="32"
        cy="54"
        rx="26"
        ry="5"
        fill="#1b2326"
        stroke="none"
        opacity=".25"
      />
      {children}
    </svg>
  )
}

function Coin({
  x = 0,
  y = 0,
  scale = 1,
}: {
  x?: number
  y?: number
  scale?: number
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M4 10Q7 4 20 4Q33 4 36 10V16C35 24 6 25 4 16Z" fill="#a96c2d" />
      <path d="M7 16v2m4-1v3m5-2v3m5-3v3m5-4v3m5-5v3" stroke="#e9b65a" />
      <ellipse cx="20" cy="10" rx="16" ry="7.5" fill="#e5b455" />
      <ellipse cx="20" cy="10" rx="12.4" ry="5" fill="none" stroke="#fff1a7" />
      <path
        d="m19 6 2 2 5 1-3 2 .3 2-4-1-4 .2 1.8-2-2-1.6 4-.5Z"
        fill="#bb8738"
        stroke="none"
      />
    </g>
  )
}
function Capital() {
  return (
    <>
      <Coin x={2} y={33} />
      <Coin x={2} y={27} />
      <Coin x={2} y={21} />
      <Coin x={23} y={34} />
      <Coin x={23} y={28} />
      <g transform="rotate(18 43 23)">
        <ellipse cx="44" cy="23" rx="12" ry="15" fill="#ad7036" />
        <ellipse cx="42" cy="22" rx="12" ry="15" fill="#f3c86c" />
        <ellipse
          cx="42"
          cy="22"
          rx="9"
          ry="11.7"
          fill="none"
          stroke="#a56d29"
        />
        <path
          d="m42 13 1.8 5.3 4.7.7-3.1 3.8.8 5-4.2-2.7-4.1 2.7 1-5-3.1-3.8 4.3-.7Z"
          fill="#c2923f"
          stroke="#f8dfa2"
          strokeWidth="1"
        />
      </g>
    </>
  )
}
function Ingot({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="m0 9 23-10 13 5-24 11Z" fill="#b9c9c6" />
      <path d="m12 15 24-11 2 9-27 12Z" fill="#5b7680" />
      <path d="m0 9 12 6-1 10-13-7Z" fill="#869da1" />
      <path d="m14 16 17-8" stroke="#e1e4d7" />
      <path d="m4 10 5 2m9-7 6-2" stroke="#dbe1d8" strokeWidth="1" />
    </g>
  )
}
function Industry() {
  return (
    <>
      <Ingot x={23} y={22} />
      <Ingot x={9} y={32} />
      <Ingot x={14} y={19} />
    </>
  )
}
function Book() {
  return (
    <g transform="rotate(-9 32 32)">
      <path
        d="M4 18c13-3 22 0 28 5 9-5 18-7 27-4v29c-9-2-19-1-27 5-9-5-19-7-28-4Z"
        fill="#29424b"
      />
      <path
        d="M6 17c10-3 20 0 26 6 9-6 18-7 25-5v26c-9-2-19 0-25 5-7-5-17-7-26-6Z"
        fill="#d9be89"
      />
      <path d="M7 14c12-2 19 1 25 7v26c-6-5-15-8-25-7Z" fill="#f1ddb0" />
      <path d="M32 21c7-6 15-8 24-7v26c-10-1-18 2-24 7Z" fill="#fff0d0" />
      <path
        d="M11 21q9-1 16 4m-16 2q9-1 16 4m-16 2q9-1 13 3m14-12q6-4 13-4m-13 10q6-4 13-4m-13 10q6-4 11-4"
        stroke="#ab8d62"
        fill="none"
      />
      <path d="M42 16q3-1 6-1v18l-3-2-3 3Z" fill="#993f43" />
      <path d="M31 49q1 2 3 0" fill="none" stroke={brass} />
    </g>
  )
}
function Seal({
  x = 0,
  y = 0,
  scale = 1,
}: {
  x?: number
  y?: number
  scale?: number
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="m-4 4-2 13 5-3 4 3 1-12m-2 1 5 9 1-4 4 1-5-10" fill="#973e40" />
      <path
        d="m0-8 4 1 2 2 3 3-1 4-1 3-4 2-4 1-3-2-3-3v-4l1-3 3-3Z"
        fill="#ae4e4b"
      />
      <circle r="5.2" fill="#984341" stroke="#d78561" strokeWidth="1" />
      <path
        d="m0-3 1 2 2 .5-2 1 .5 2-2-1-2 .6.8-2-1.5-1.4 2-.3Z"
        fill="#e4a77b"
        stroke="none"
      />
    </g>
  )
}
function Diplomacy() {
  return (
    <g transform="rotate(-12 32 32)">
      <path d="M6 17h48l4 4v26H8l-2-3Z" fill="#c39b61" />
      <path d="M6 16h48v28H6Z" fill="#e6cc98" />
      <path d="m7 43 18-16h10l18 16" fill="#edd4a1" />
      <path d="m6 16 23 19 3 1 22-20Z" fill="#fff0c8" />
      <path d="m9 17 20 15" fill="none" stroke="white" opacity=".6" />
      <Seal x={32} y={34} scale={0.94} />
    </g>
  )
}
const resourceObjects = {
  kapital: Capital,
  industrie: Industry,
  wissen: Book,
  diplomatie: Diplomacy,
}
export function ResourceToken({
  resource,
  size = 32,
}: {
  resource: Resource
  size?: number
}) {
  const Drawing = resourceObjects[resource]
  return (
    <Miniature size={size} label={labels[resource]}>
      <Drawing />
    </Miniature>
  )
}

function Building() {
  return (
    <>
      <path d="m4 44 31-13 26 10-31 16Z" fill="#bd925c" />
      <path d="m4 44 26 12 31-15v5L30 60 4 49Z" fill="#8f694c" />
      <path d="m11 26 19 8v18l-19-9Z" fill="#c9aa79" />
      <path d="m30 34 24-10v18L30 53Z" fill="#f4ddac" />
      <path d="m8 26 13-16 23 1 13 12-28 13Z" fill="#3a555c" />
      <path d="m8 26 13-16 10 25Z" fill="#f1d8a4" />
      <path
        d="m22 13 19 1m-15 6 20-2m-11 9 13-5"
        fill="none"
        stroke="#738585"
      />
      <path
        d="m10 26 12-12 8 20m1 1 25-11"
        fill="none"
        stroke="#a87d45"
        strokeWidth="2"
      />
      <path
        d="m17 43 .2-9q2-4 5 1v11Zm17-7 4-2v5l-4 2zm9-4 4-2v5l-4 2zm-9 12 4-2v5l-4 2zm9-4 4-2v5l-4 2z"
        fill="#45585b"
      />
      <circle cx="21" cy="24" r="2" fill="#46636a" />
    </>
  )
}
function Bridge() {
  return (
    <>
      <path d="m4 46 36-19 21 9-38 20Z" fill="#477a84" />
      <path d="m8 47 7-3m13 7 11-5m3-4 7-3" stroke="#a7c7bc" />
      <path
        d="M8 37 53 15l4 2v17l-5 2v-9q-5-3-9 7v7l-6 3v-9q-5-3-9 6v8l-7 3v-9q-4-3-8 6v5l-5-2Z"
        fill="#a48053"
      />
      <path
        d="M7 35 52 13v19l-4 2v-7q-2-4-7 5v8l-5 2v-8q-4-4-9 5v7l-6 3v-8q-4-3-9 6v6l-5-2Z"
        fill="#e2c48e"
      />
      <path d="m5 34 46-23 7 4L12 39z" fill="#7b644a" />
      <path
        d="m6 32 45-22m-38 26 44-22"
        fill="none"
        stroke="#e7d4a0"
        strokeWidth="2"
      />
      <path
        d="m8 34 5 2m2-6 5 3m3-7 4 3m3-6 5 2m3-6 5 2m3-6 4 2"
        stroke="#e0b777"
      />
    </>
  )
}
function Trade() {
  return (
    <>
      <path d="m7 33 16-7 16 6-16 9Z" fill="#e8bd7d" />
      <path d="m7 33 16 8v14L7 47Z" fill="#b67f42" />
      <path d="m23 41 16-9v14l-16 9Z" fill="#92683e" />
      <path
        d="m10 36 10 15m-10-7 10-3m6 2 10-8m-10 15 10-14"
        stroke="#e7ba75"
        strokeWidth="2"
      />
      <Coin x={30} y={34} scale={0.8} />
      <Coin x={30} y={30} scale={0.8} />
      <path
        d="M11 23q10-14 28-10l1-5 10 10-14 5 1-5q-14-4-25 7Z"
        fill="#c9a157"
      />
      <path
        d="m13 23q11-12 26-9"
        fill="none"
        stroke={ivory}
        strokeWidth="1.5"
      />
    </>
  )
}
function Invest() {
  return (
    <>
      <path d="m5 28 29-8 19 7-28 12Z" fill="#fff0cd" />
      <path d="m5 28 20 11 28-12v14L25 53 5 42Z" fill="#dac395" />
      <path d="m10 29 24-6 11 4-21 8z" fill="none" stroke="#ad8e5e" />
      <path d="m11 35 10 5m-10-1 8 4m8-3 9-4m-9 8 7-4" stroke="#957745" />
      <path
        d="M52 5Q39 9 33 25l-1 11 5-5q4-1 8-7l-4 1 6-5 2-5-3 1 5-5Z"
        fill="#40636a"
      />
      <path
        d="M52 6Q40 16 32 34l-2 5"
        fill="none"
        stroke={brass}
        strokeWidth="2"
      />
      <Coin x={33} y={38} scale={0.66} />
      <Coin x={34} y={34} scale={0.66} />
    </>
  )
}
const actionObjects = {
  build: Building,
  route: Bridge,
  trade: Trade,
  invest: Invest,
}
export function ActionToken({
  action,
  size = 32,
}: {
  action: Action
  size?: number
}) {
  const Drawing = actionObjects[action]
  return (
    <Miniature size={size} label={actionLabels[action]}>
      <Drawing />
    </Miniature>
  )
}

type PortraitStyle = {
  skin: string
  skinShade: string
  hair: string
  gleam: string
  suit: string
  lapel: string
}
const portraitStyles: Record<BotPersonality, PortraitStyle> = {
  Clara: {
    skin: '#e3b18a',
    skinShade: '#b48065',
    hair: '#713d2d',
    gleam: '#aa6948',
    suit: '#743e4c',
    lapel: '#b76a64',
  },
  Emil: {
    skin: '#e6bb95',
    skinShade: '#ac8268',
    hair: '#b8af98',
    gleam: '#eadcc1',
    suit: '#4c4a49',
    lapel: '#8b7662',
  },
  Sofia: {
    skin: '#c69071',
    skinShade: '#996a53',
    hair: '#453329',
    gleam: '#94735c',
    suit: '#54756c',
    lapel: '#9aa788',
  },
  Alexander: {
    skin: '#cda07a',
    skinShade: '#946a52',
    hair: '#3e332f',
    gleam: '#876d56',
    suit: '#455d72',
    lapel: '#7d9499',
  },
  Helena: {
    skin: '#bd896b',
    skinShade: '#8b624c',
    hair: '#d1c5a6',
    gleam: '#f3e5bf',
    suit: '#365856',
    lapel: '#77958c',
  },
}

function Hair({
  person,
  style,
}: {
  person: BotPersonality
  style: PortraitStyle
}) {
  const outlines: Record<BotPersonality, string> = {
    Clara:
      'M20 30c-4-4-3-11 1-15 4-5 10-7 17-5 9 2 11 9 10 15l-4 7-1-12c-6 2-11-3-14-5-2 5-5 9-9 11Z',
    Emil: 'M20 29c-3-8 0-17 8-20 8-3 17 2 18 10l-2 9-2-7-1-4c-4-2-13-2-18 2l-1 8Z',
    Sofia:
      'M18 29c-6-2-5-9-2-12-1-4 4-8 8-8 3-5 9-5 12-2 5-2 10 1 11 5 5 1 6 6 4 10 0 6-3 9-7 11l-1-11c-2-1-3-4-4-6-4 5-13 3-17 9l-2 8Z',
    Alexander:
      'M19 30c-3-5-2-12 0-17l6-5 9 1 8-1 5 5-2 12-2 4-1-9-3-5c-5 4-12 5-17 5l-1 9Z',
    Helena:
      'M18 30c-5-6-3-15 2-19 4-4 10-5 16-3 8-1 14 6 13 13-.2 5-2 9-5 12l-2-12c-6-1-10-3-11-7-1 7-6 10-11 12Z',
  }
  const highlights: Record<BotPersonality, string> = {
    Clara: 'M21 21q4-10 11-8m0 1q5 5 11 5',
    Emil: 'M22 18q3-6 8-7m1 3q5-2 10 1',
    Sofia: 'M18 19q-1-5 4-5m0-1q2-4 6-3m2 0q1-3 6-1m6 5q4-1 5 4',
    Alexander: 'm21 17 9-4m-5 4 12-4',
    Helena: 'M19 22q3-9 10-11m2 2q5 6 13 6m-24 8 5-4',
  }
  return (
    <>
      <path d={outlines[person]} fill={style.hair} />
      <path
        d={highlights[person]}
        stroke={style.gleam}
        strokeWidth="1.2"
        fill="none"
      />
    </>
  )
}
function Delegate({ person }: { person: BotPersonality }) {
  const p = portraitStyles[person]
  return (
    <>
      {person === 'Clara' && (
        <ellipse cx="46" cy="27" rx="6" ry="8" fill={p.hair} />
      )}
      {person === 'Helena' && (
        <path
          d="M17 25q-3 10 3 16l7-1v-8m17-10q6 7 3 15l-5 4-3-9Z"
          fill={p.hair}
        />
      )}
      <path d="m24 40 4-3v-6h10v7l5 3-9 12Z" fill={p.skinShade} />
      <path d="M8 62q0-12 6-16l12-6 7 5 6-6 11 6q6 3 7 17Z" fill={p.suit} />
      <path d="m26 40 7 5 6-6-3 20h-5Z" fill="#efdfbc" />
      <path
        d="m25 40-8 5 5 2-1 4 12 11-4-19m11-3 8 4-4 4 1 3-11 11 3-17Z"
        fill={p.lapel}
      />
      {person === 'Emil' || person === 'Alexander' ? (
        <path
          d="m31 46 3-2 3 2-2 3 1 8-3 3-2-4 2-7Z"
          fill={person === 'Emil' ? '#8e4b41' : '#aa8346'}
        />
      ) : (
        <path
          d="M28 42q5 6 12-1l-2 7-7 2Z"
          fill={person === 'Clara' ? '#c99675' : '#cfba90'}
        />
      )}
      <path
        d="M20 23q0-13 12-14 12 0 13 13l-2 12q-3 8-10 9-8-1-11-9Z"
        fill={p.skin}
      />
      <path
        d="m40 20 3 3-2 11q-3 6-8 8 7 0 10-7l2-12Z"
        fill={p.skinShade}
        stroke="none"
      />
      <path
        d="m24 26 4-1 2 1m5 0 2-1 4 1"
        stroke={p.hair}
        strokeWidth="1.6"
        fill="none"
      />
      <path d="m25 28 3-.1m9 .1 2.5.1" stroke={ink} strokeWidth="1.7" />
      <path d="m32 28-1 5 3 .3" stroke={p.skinShade} fill="none" />
      <path
        d={person === 'Alexander' ? 'm29 37 7-.2' : 'M29 36q4 2 7-.5'}
        stroke="#8c5948"
        fill="none"
      />
      <Hair person={person} style={p} />
      {person === 'Sofia' && (
        <g fill="none" stroke="#58453c" strokeWidth="1.5">
          <ellipse cx="26.4" cy="28.4" rx="4.4" ry="3.3" />
          <ellipse cx="38.2" cy="28.3" rx="4.4" ry="3.3" />
          <path d="M31 28q1-2 3 0m-12-1-2-1m23 1 2-1" />
        </g>
      )}
      {person === 'Emil' && (
        <path
          d="M27 34q3-3 6-.7 3-2 6 1-3 1-6-.2-3 1.8-6-.1Z"
          fill={p.hair}
          stroke="none"
        />
      )}
      {person === 'Alexander' && (
        <path
          d="M22 30q4 8 8 8l3 2 3-2q4-1 7-8l-1 6q-3 7-9 8-6-1-10-8Z"
          fill={p.hair}
          stroke="none"
        />
      )}
      {person === 'Helena' && (
        <>
          <circle cx="42" cy="34" r="1.55" fill={brass} />
          <path d="m41 47 2-2 2 2-2 3Z" fill={brass} />
        </>
      )}
    </>
  )
}
function Crest({ avatar, color }: { avatar: number; color: string }) {
  const mark = [
    <g key="hall">
      <path d="m20 29 12-8 12 8Zm2 13h20m-18-3V31m6 8V31m5 8V31m5 8V31" />
    </g>,
    <g key="feather">
      <path d="M23 41 42 21q-12-2-18 11l-1 9Zm5-7 6-2m-1-4 6-2" />
    </g>,
    <g key="ship">
      <path d="m18 36 27-2-5 7H25Zm13-14v12H21Zm3 1 8 9h-8Z" />
    </g>,
    <g key="sun">
      <circle cx="32" cy="32" r="6" />
      {Array.from({ length: 10 }, (_, i) => (
        <path key={i} d="M32 20v3" transform={`rotate(${i * 36} 32 32)`} />
      ))}
    </g>,
  ][avatar]
  return (
    <>
      <path d="m13 17 19-5 19 5-1 18q-3 11-18 18-16-8-18-19Z" fill="#b99155" />
      <path d="m16 19 16-4 16 4-1 15q-2 10-15 16-12-6-15-16Z" fill={color} />
      <path
        d="m17 19 15-4v34q-13-8-15-16Z"
        fill="#152e3b"
        opacity=".25"
        stroke="none"
      />
      <g stroke={ivory} strokeWidth="2.1" fill="none">
        {mark}
      </g>
    </>
  )
}

/** Set isBot explicitly when the human delegation shares a bot's first name. */
export function Portrait({
  name,
  avatar,
  color,
  size = 40,
  isBot,
}: {
  name: string
  avatar: number
  color: number
  size?: number
  isBot?: boolean
}) {
  const clip = useId()
  const shade = colors[color] ?? colors[0]
  const person =
    isBot === false ? undefined : botNames.find((bot) => bot === name)
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label={
        person ? 'Porträt von ' + person : 'Delegationswappen von ' + name
      }
      style={{ flexShrink: 0, verticalAlign: 'middle' }}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <defs>
        <clipPath id={clip}>
          <circle cx="32" cy="32" r="27" />
        </clipPath>
      </defs>
      <circle cx="32" cy="32" r="31" fill="#594633" stroke="#242526" />
      <circle
        cx="32"
        cy="31"
        r="29"
        fill={shade}
        stroke="#ddba78"
        strokeWidth="1.5"
      />
      <g clipPath={`url(#${clip})`} stroke={ink} strokeWidth="1.2">
        <circle cx="32" cy="31" r="27" fill={person ? '#ead5a7' : slate} />
        {Array.from({ length: 12 }, (_, i) => (
          <path
            key={i}
            d={`M${-43 + i * 7} 60l67-54`}
            stroke={person ? '#baa481' : '#738083'}
            opacity=".34"
            strokeWidth=".8"
          />
        ))}
        {person ? (
          <Delegate person={person} />
        ) : (
          <Crest avatar={avatar} color={shade} />
        )}
      </g>
      <circle
        cx="32"
        cy="32"
        r="27"
        fill="none"
        stroke="#493d31"
        strokeWidth="1.2"
      />
      <path
        d="M9 16q8-11 21-12"
        fill="none"
        stroke={ivory}
        strokeWidth="1.2"
        opacity=".75"
      />
    </svg>
  )
}
