import { memo, type ReactNode } from 'react'

const stone = '#e6ce9e'
const shade = '#ad8d68'
const dark = '#635548'
const windowColor = '#566368'
const slate = '#5c7271'
const brick = '#b46f54'
const copper = '#799486'
const gold = '#c49a4e'

/** One stamp coordinate system is used for both the board miniatures and the city panels. */
function Windows({
  x,
  y,
  count,
  step = 5,
  height = 4,
}: {
  x: number
  y: number
  count: number
  step?: number
  height?: number
}) {
  return (
    <g fill={windowColor} stroke="none">
      {Array.from({ length: count }, (_, i) => (
        <path
          key={i}
          d={`M${x + i * step} ${y + height}v-${height - 1}q1.25-2.6 2.5 0v${height - 1}z`}
        />
      ))}
    </g>
  )
}

function Townhouse({
  x,
  y,
  width = 12,
  height = 14,
  roof = brick,
  stepped = false,
}: {
  x: number
  y: number
  width?: number
  height?: number
  roof?: string
  stepped?: boolean
}) {
  const w = width,
    h = height
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={`M0 0h${w}v${h}H0z`} fill={stone} />
      <path d={`M${w} 0l4-2v${h}l-4 2z`} fill={shade} />
      <path
        d={
          stepped
            ? `M-1 0v-3h3v-3h3v-3h${w - 10}v3h3v3h3v3z`
            : `M-1 0l${w / 2 + 1}-8L${w + 1} 0z`
        }
        fill={roof}
      />
      <Windows
        x={2}
        y={3}
        count={Math.max(1, Math.floor(w / 4))}
        step={4}
        height={3}
      />
      <path d={`M${w / 2 - 1.6} ${h}v-4q1.5-2.5 3.2 0v4z`} fill={dark} />
    </g>
  )
}

function Spire({
  x,
  y,
  height = 27,
  w = 7,
  roof = slate,
  clock = false,
}: {
  x: number
  y: number
  height?: number
  w?: number
  roof?: string
  clock?: boolean
}) {
  const cap = height * 0.36
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={`M${-w / 2} 0h${w}v${-height + cap}h${-w}z`} fill={stone} />
      <path d={`M${w / 2} 0l2.2-1.4v${-height + cap}l-2.2 1z`} fill={shade} />
      <path
        d={`M${-w / 2 - 1.3} ${-height + cap}l${w / 2 + 1.3} ${-cap}l${w / 2 + 1.6} ${cap - 1}z`}
        fill={roof}
      />
      <path d={`M0 ${-height - 1.7}v3`} fill="none" strokeWidth=".85" />
      {clock ? (
        <>
          <circle cy={-height + cap + 5} r={w * 0.32} fill="#fcf1d5" />
          <path
            d={`M0 ${-height + cap + 3.4}v1.7l1.5.7`}
            fill="none"
            strokeWidth=".8"
          />
        </>
      ) : (
        <Windows x={-1.25} y={-height + cap + 2} count={1} height={4} />
      )}
    </g>
  )
}

function Dome({
  x,
  y,
  radius = 9,
  roof = copper,
}: {
  x: number
  y: number
  radius?: number
  roof?: string
}) {
  const r = radius
  return (
    <g transform={`translate(${x} ${y})`}>
      <path
        d={`M${-r} 0Q${-r} ${-r * 0.95} 0 ${-r * 1.15}Q${r} ${-r * 0.95} ${r} 0Z`}
        fill={roof}
      />
      <path
        d={`M1 ${-r * 1.13}Q${r * 0.65} ${-r * 0.8} ${r * 0.68} -.5L${r} 0Q${r} ${-r * 0.85} 1 ${-r * 1.13}Z`}
        fill="#514e43"
        opacity=".25"
        stroke="none"
      />
      <path
        d={`M0 ${-r * 1.35}v3M-1.5 ${-r * 1.22}h3`}
        fill="none"
        strokeWidth=".9"
      />
      <path d={`M${-r - 1} 0h${2 * r + 2}v2h${-2 * r - 2}z`} fill={shade} />
    </g>
  )
}

function Portico({
  x,
  y,
  width = 30,
}: {
  x: number
  y: number
  width?: number
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${width / 30} 1)`}>
      <path d="M1 0h28v13H1z" fill="#857b68" />
      {[2, 8, 14, 20, 26].map((at) => (
        <path
          key={at}
          d={`M${at} 0h2.5l-.35 10.4.85 1.4h-3.5l.65-1.4z`}
          fill="#f3dfb3"
          strokeWidth=".45"
        />
      ))}
      <path d="m-2 0 17-8 17 8v2H-2z" fill={stone} />
      <path d="m2 -.2 13-5.8 12.5 5.8z" fill={shade} strokeWidth=".6" />
      <path d="M-1 13h32v2H-1z" fill={shade} />
    </g>
  )
}

function Gate({ triumph = false }: { triumph?: boolean }) {
  return (
    <g>
      <path d="M9 34 52 33l8 3-44 4z" fill={shade} />
      <path d="M11 21h41v14H11z" fill={stone} />
      {[16, 26, 38, 47].map((x, i) => (
        <path
          key={x}
          d={`M${x - 2} 35v-8q2.5-${i === 1 ? 9 : 5} 5 0v8z`}
          fill={windowColor}
        />
      ))}
      <path d="M9 21 51 20l5-3-41 1z" fill={triumph ? slate : stone} />
      <path d="M10 19h42v3H10zm9-4h25v3H19z" fill={shade} />
      <path d="M21 15h21l-4-4H25z" fill={stone} />
      <path
        d="M24 13v-3m5 3-1-4m6 4v-3m4 3 1-4"
        strokeWidth="2.1"
        stroke={triumph ? copper : shade}
      />
      {!triumph && (
        <>
          <path d="M10 19v-3h3v3m35 0v-3h3v3" fill={stone} />
          <circle cx="31" cy="10" r="1.8" fill={shade} />
        </>
      )}
    </g>
  )
}

const illustrations: Record<string, { name: string; art: ReactNode }> = {
  Paris: {
    name: 'Eiffelturm',
    art: (
      <>
        <path
          d="m10 38 14-1 11-2 7 3 13-1-4 4H15z"
          fill="#9d987c"
          stroke="none"
        />
        <path
          d="M29 36q5-7 11 0l7 3h7C42 30 37 15 36 4h-2c-1 13-7 28-18 35h8z"
          fill="#987756"
        />
        <path
          d="m25 33 11-19 9 20M29 28l10-5m-8 1 11 5m-9-11 5 3"
          fill="none"
          stroke="#efcf98"
          strokeWidth="1.2"
        />
        <path d="M27 27h16v2H26zm5-10h7v1.8h-7z" fill={dark} />
        <path d="M35 3V0" fill="none" />
      </>
    ),
  },
  Berlin: {
    name: 'Brandenburger Tor',
    art: (
      <>
        <path d="m8 34 41-2 11 3-42 5z" fill={shade} />
        <path d="M10 20h42v14H10z" fill="#6a6b60" />
        {[10, 17, 24, 31, 38, 45].map((x) => (
          <path
            key={x}
            d={`M${x} 19h5l-.8 2v12l.8 1.6h-5l.9-1.6V21z`}
            fill={stone}
          />
        ))}
        <path d="M7 16h45l6-3h-43z" fill="#f1dbb1" />
        <path d="M7 16h45v4H7zm45 0 6-3v4l-6 3z" fill={shade} />
        <path d="M18 14h24v-2H18z" fill={stone} />
        <path
          d="m23 12 1-4 2-1 1 2 2-3 2 1 1 2 2-3 2 1 1 3 2-2 1 4z"
          fill={copper}
        />
        <path d="M32 6V3m-1 1h2" strokeWidth=".8" />
      </>
    ),
  },
  London: {
    name: 'Westminster und Elizabeth Tower',
    art: (
      <>
        <path d="M8 25h39v11H8z" fill={stone} />
        <path d="m7 25 6-7h29l8 7z" fill={slate} />
        <Windows x={11} y={27} count={7} step={5} height={6} />
        <Spire x={11} y={35} height={24} w={4} />
        <Spire x={44} y={36} height={37} w={8} clock />
      </>
    ),
  },
  Dublin: {
    name: 'Ha’penny Bridge',
    art: (
      <>
        <path
          d="M7 35q22-10 45-4l8 4q-29 7-53 4z"
          fill="#9bb6af"
          stroke="none"
        />
        <path d="M8 32q22-26 47-3l1 5q-26-18-47 3z" fill="#f2e7c9" />
        <path
          d="M9 30q23-29 47-3M11 28v5m5-12v8m5-12v9m6-12v10m6-10v10m6-9v10m6-7v10m6-8v11"
          fill="none"
          strokeWidth="1.2"
        />
        <path d="M10 30v-9m21-6V7m23 20v-9" fill="none" />
        {[
          { x: 10, y: 20 },
          { x: 31, y: 6 },
          { x: 54, y: 17 },
        ].map((p) => (
          <circle key={p.x} cx={p.x} cy={p.y} r="1.7" fill={gold} />
        ))}
      </>
    ),
  },
  Brüssel: {
    name: 'Rathaus am Grand-Place',
    art: (
      <>
        <Townhouse x={7} y={26} height={10} width={11} stepped />
        <Townhouse x={44} y={23} height={13} width={10} stepped />
        <path d="M18 24h25v12H18z" fill={stone} />
        <path d="m16 24 6-7h18l6 7z" fill={slate} />
        <Windows x={19} y={27} count={5} />
        <Spire x={32} y={36} height={35} w={5} roof={copper} />
      </>
    ),
  },
  Amsterdam: {
    name: 'Grachtenhäuser',
    art: (
      <>
        <path d="M5 36 49 34l11 3-46 4z" fill="#82a8a2" stroke="none" />
        <Townhouse x={9} y={20} width={12} height={16} stepped roof="#92583f" />
        <Townhouse x={23} y={18} width={11} height={18} roof={slate} />
        <Townhouse x={36} y={22} width={10} height={14} stepped roof={brick} />
        <Townhouse x={47} y={24} width={9} height={11} roof={copper} />
      </>
    ),
  },
  Frankfurt: {
    name: 'Römer',
    art: (
      <>
        {[
          { x: 9, y: 23, w: 12 },
          { x: 22, y: 19, w: 17 },
          { x: 40, y: 23, w: 12 },
        ].map((p) => (
          <Townhouse
            key={p.x}
            x={p.x}
            y={p.y}
            width={p.w}
            height={36 - p.y}
            stepped
            roof="#b87961"
          />
        ))}
        <path d="M25 25h11v2H25z" fill={shade} />
        <circle cx="30.5" cy="18" r="2" fill={gold} />
      </>
    ),
  },
  Prag: {
    name: 'Teynkirche',
    art: (
      <>
        <path d="M18 25h31v11H18z" fill={stone} />
        <path d="m16 25 16-12 17 12z" fill={brick} />
        <Spire x={18} y={36} height={33} w={7} />
        <Spire x={46} y={35} height={36} w={7} />
        {[15, 21, 43, 49].map((x) => (
          <path key={x} d={`m${x - 1.7} 16 1.7-8 1.8 8z`} fill={slate} />
        ))}
        <path d="M28 34v-6q4-8 8 0v6z" fill={windowColor} />
      </>
    ),
  },
  Wien: {
    name: 'Stephansdom',
    art: (
      <>
        <path d="M11 25h34v11H11z" fill={stone} />
        <path d="m9 25 10-13 25 3 5 11z" fill={slate} />
        <path
          d="m15 22 7-6 3 5 5-4 4 5 5-4 4 5"
          fill="none"
          stroke="#d8b970"
          strokeWidth="2"
        />
        <Spire x={46} y={36} height={37} w={7} />
        <Windows x={15} y={26} count={5} />
      </>
    ),
  },
  Zürich: {
    name: 'Grossmünster',
    art: (
      <>
        <path d="M22 23h26l7 4v9H22z" fill={stone} />
        <path d="m21 23 7-8h16l10 12z" fill={brick} />
        {[15, 29].map((x, i) => (
          <g key={x} transform={`translate(${x} ${i ? -2 : 0})`}>
            <path d="M-5 14h10v22H-5z" fill={stone} />
            <path d="M-6 14q0-5 4-5l2-5 2 5q4 0 4 5z" fill={slate} />
            <Windows x={-3.1} y={17} count={2} step={3.5} />
          </g>
        ))}
        <Windows x={37} y={27} count={3} />
      </>
    ),
  },
  Kopenhagen: {
    name: 'Børsen und Drachenturm',
    art: (
      <>
        <path d="M7 25h45v11H7z" fill="#ce957a" />
        <path d="m5 25 8-7h35l8 7z" fill={copper} />
        <Windows x={10} y={27} count={8} />
        <path d="M25 24v-7l3-3 1-5 3 4 3-4-1 6 3 3v6z" fill={copper} />
        <path
          d="m29 15 4-14-1 13m0-7 3-4"
          fill="none"
          stroke="#58685b"
          strokeWidth="1.4"
        />
      </>
    ),
  },
  Oslo: {
    name: 'Festung Akershus',
    art: (
      <>
        <path d="M7 34 16 25l35-2 9 10-10 6-37-1z" fill="#828c72" />
        <Townhouse x={14} y={22} width={17} height={12} roof={brick} />
        <Townhouse x={35} y={23} width={14} height={11} roof={brick} />
        <Spire x={32} y={33} height={27} w={7} roof={copper} />
        <path d="M10 31v-5l3-1v3l3-1v-3l3-1v5z" fill={shade} />
      </>
    ),
  },
  Stockholm: {
    name: 'Stadshuset',
    art: (
      <>
        <path d="M10 22h39v14H10z" fill="#bd8269" />
        <path d="m8 22 9-7h29l7 7z" fill={copper} />
        <Windows x={13} y={26} count={7} height={7} />
        <path d="M44 11h8v24h-8z" fill="#bf7c5e" />
        <path d="m42 11 2.5-2V5h7v4l2.5 2z" fill={copper} />
        <path d="m45 5 3-4 3 4z" fill={gold} />
        <Windows x={46.7} y={13} count={1} />
      </>
    ),
  },
  Helsinki: {
    name: 'Dom von Helsinki',
    art: (
      <>
        <path d="M10 26h44v10H10z" fill="#f1e4c6" />
        <path d="M23 18h18v13H23z" fill="#efe9d2" />
        <Dome x={32} y={18} radius={8.5} />
        <Dome x={16} y={25} radius={4} />
        <Dome x={48} y={25} radius={4} />
        <g transform="translate(0 3) scale(1 .83)">
          <Portico x={21} y={26} width={23} />
        </g>
      </>
    ),
  },
  Madrid: { name: 'Puerta de Alcalá', art: <Gate /> },
  Lissabon: {
    name: 'Torre de Belém',
    art: (
      <>
        <path d="M6 34 33 28l25 7-20 6z" fill="#91b3ad" stroke="none" />
        <path d="M10 26 33 22l13 6v8l-24 2-12-5z" fill={stone} />
        <path d="m10 26 12 6 24-4-13-6z" fill="#c6a579" />
        <path d="M32 11h14v22H32z" fill={stone} />
        <path d="m46 11 5-2v21l-5 3z" fill={shade} />
        <path d="M30 11V7h3v2h3V6h3v3h3V6h3v2h3v3z" fill={stone} />
        <Windows x={34} y={14} count={2} step={5} />
        <Windows x={34} y={23} count={2} step={5} />
        <Dome x={16} y={26} radius={3.2} />
        <Dome x={28} y={29} radius={3.2} />
      </>
    ),
  },
  Rom: {
    name: 'Kolosseum',
    art: (
      <>
        <path
          d="M7 23Q12 11 30 10L32 16Q44 13 55 21v10q-8 9-28 8Q9 37 7 30z"
          fill="#cfaa7b"
        />
        <path d="M7 23q9-10 22-10v8q16-5 26 0-19 12-48 5z" fill="#967a5c" />
        <path
          d="M8 21Q19 11 29 11l1 9q15-4 25 0v3q-10-4-26 0l-1-9q-13 2-20 9z"
          fill="#f0d7a3"
        />
        <path
          d="M8 28q21 13 46-4m-45 8q18 11 44-3"
          fill="none"
          stroke="#a27e56"
        />
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <path
            key={i}
            d={`M${10 + i * 5} ${31 + 4 * Math.sin((i / 8) * Math.PI) - i * 0.27}v-3q1.5-3.4 3 0v3z`}
            fill="#715c4c"
            stroke="none"
          />
        ))}
      </>
    ),
  },
  Mailand: {
    name: 'Mailänder Dom',
    art: (
      <>
        <path d="m9 27 9-7 7 1 7-11 7 11 7-1 8 7v9H9z" fill="#eee0bf" />
        {[11, 19, 25, 32, 39, 46, 53].map((x, i) => (
          <path
            key={x}
            d={`M${x - 1.5} ${25 - Math.min(i, 6 - i) * 3}l1.5-${i === 3 ? 10 : 6} 1.6 ${i === 3 ? 10 : 6}z`}
            fill={stone}
          />
        ))}
        <circle cx="32" cy="24" r="2.5" fill={windowColor} />
        <Windows x={12} y={29} count={9} step={4.5} height={6} />
      </>
    ),
  },
  Athen: {
    name: 'Parthenon auf der Akropolis',
    art: (
      <>
        <path d="m5 37 8-7 26-4 18 5 4 6-13 4-37-1z" fill="#b9a17c" />
        <path d="m11 18 25-8 20 7-22 8z" fill="#ba9671" />
        <path d="M33 21l23-6v15l-23 6z" fill={shade} />
        {[38, 44, 50].map((x) => (
          <path
            key={x}
            d={`m${x} ${22 - (x - 38) * 0.25}v10`}
            stroke="#e9d4a9"
            strokeWidth="2.6"
          />
        ))}
        <Portico x={9} y={21} width={29} />
      </>
    ),
  },
  Warschau: {
    name: 'Königsschloss',
    art: (
      <>
        <path d="M8 24h46v12H8z" fill="#cc927a" />
        <path d="m6 24 8-8h35l7 8z" fill="#a16b57" />
        <Windows x={11} y={25} count={8} height={6} />
        <Spire x={32} y={36} height={30} w={8} roof={copper} clock />
      </>
    ),
  },
  Budapest: {
    name: 'Parlament an der Donau',
    art: (
      <>
        <path d="M5 28h52v8H5z" fill="#e7cba4" />
        <path d="m5 28 8-6 9 3 10-10 10 10 10-4 6 7z" fill={brick} />
        <path d="M24 22h15v14H24z" fill={stone} />
        <Dome x={31.5} y={21} radius={8.5} roof="#ac6750" />
        {[9, 17, 47, 54].map((x) => (
          <Spire
            key={x}
            x={x}
            y={34}
            height={15 + (x === 17 || x === 47 ? 4 : 0)}
            w={3}
            roof={brick}
          />
        ))}
        <Windows x={25.5} y={26} count={3} step={4.7} height={7} />
      </>
    ),
  },
  Bukarest: {
    name: 'Rumänisches Athenäum',
    art: (
      <>
        <path d="M11 22q20-11 39-2l3 15-40 1z" fill={stone} />
        <Dome x={32} y={19} radius={14} roof={slate} />
        <path d="M17 18q13-12 26-2" fill="none" stroke="#98aaa0" />
        <Portico x={11} y={24} width={32} />
      </>
    ),
  },
  Sofia: {
    name: 'Alexander-Newski-Kathedrale',
    art: (
      <>
        <path d="M9 27h46v9H9z" fill={stone} />
        <path d="M21 18h21v18H21z" fill="#ece0bc" />
        <Dome x={31.5} y={18} radius={10} roof={gold} />
        <Dome x={15} y={26} radius={6} />
        <Dome x={47} y={25} radius={7} />
        <Dome x={30} y={27} radius={6} roof="#9bad88" />
        <path d="M26 36v-4q4-7 8 0v4z" fill={windowColor} />
        <Windows x={17} y={29} count={2} step={4} />
        <Windows x={41} y={28} count={2} />
      </>
    ),
  },
  Tallinn: {
    name: 'Viru-Tor',
    art: (
      <>
        <path d="M10 26h44v9H10z" fill={stone} />
        <path d="M17 27q9 1 15-3t17-2" fill="none" />
        {[
          { x: 18, y: 0 },
          { x: 46, y: -2 },
        ].map((p) => (
          <g key={p.x} transform={`translate(${p.x} ${p.y})`}>
            <path d="M-6 19q6-3 12 0v16q-6 3-12 0z" fill={stone} />
            <path d="m-7 19 7-13 7 13q-7 3-14 0z" fill={brick} />
            <Windows x={-1.3} y={23} count={1} height={4} />
          </g>
        ))}
        <Townhouse x={27} y={25} width={9} height={9} />
      </>
    ),
  },
}

export const Landmark = memo(function Landmark({ city }: { city: string }) {
  return (
    <g
      stroke={dark}
      strokeWidth=".95"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {illustrations[city]?.art}
    </g>
  )
})

export function CityArt({ city }: { city: string }) {
  const name = illustrations[city]?.name
  return (
    <svg
      className="city-art"
      role="img"
      aria-label={name ? city + ' · ' + name : city}
      viewBox="0 -3 66 49"
      width="104"
      height="74"
    >
      <ellipse cx="35" cy="37" rx="26" ry="3.2" fill="#4a4935" opacity=".19" />
      <Landmark city={city} />
    </svg>
  )
}

export const landmarkName = (city: string) => illustrations[city]?.name ?? city
