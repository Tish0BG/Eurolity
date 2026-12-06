/**
 * Gezeichnete, animierte Epochenillustrationen (SVG + CSS, keine Bilddateien).
 * Jede Szene besteht aus Ebenen (Himmel, Hintergrund, Motiv, Vordergrund), die nacheinander erscheinen.
 * Flaggen sind vereinfacht (ohne Wappen). Bei reduzierter Bewegung steht jede Szene sofort im Endzustand.
 */
import type { CSSProperties, ReactNode } from 'react'

type FlagId = 'BE' | 'DE' | 'FR' | 'IT' | 'LU' | 'NL' | 'DK' | 'IE' | 'UK' | 'GR' | 'ES' | 'PT' | 'BG' | 'RO' | 'HR' | 'EU'
const H = (a: string, b: string, c: string) => ({ dir: 'h' as const, c: [a, b, c] })
const V = (a: string, b: string, c: string) => ({ dir: 'v' as const, c: [a, b, c] })
const STRIPES: Partial<Record<FlagId, { dir: 'h' | 'v'; c: string[] }>> = {
  BE: V('#1b1b1b', '#f7d117', '#e3242b'),
  DE: H('#1b1b1b', '#d1201f', '#f2c200'),
  FR: V('#1f3d99', '#f4f2ea', '#e1253a'),
  IT: V('#119a48', '#f4f2ea', '#cf2734'),
  LU: H('#e1253a', '#f4f2ea', '#36a6dd'),
  NL: H('#ae1c28', '#f4f2ea', '#21468b'),
  IE: V('#169b62', '#f4f2ea', '#ff883e'),
  BG: H('#f4f2ea', '#00966e', '#d62612'),
  RO: V('#002b7f', '#fcd116', '#ce1126'),
  HR: H('#d8202b', '#f4f2ea', '#171796'),
}

/** Vereinfachte Flagge 3:2 mit Fahnenstange; weht leicht. */
function Flag({ id, x, y, w = 60, pole = 70, delay = 0, wave = true }: { id: FlagId; x: number; y: number; w?: number; pole?: number; delay?: number; wave?: boolean }) {
  const h = (w * 2) / 3
  const st = STRIPES[id]
  let body: ReactNode
  if (st)
    body = st.c.map((c, i) =>
      st.dir === 'h' ? <rect key={i} x={0} y={(i * h) / 3} width={w} height={h / 3 + 0.4} fill={c} /> : <rect key={i} x={(i * w) / 3} y={0} width={w / 3 + 0.4} height={h} fill={c} />
    )
  else if (id === 'DK')
    body = (
      <>
        <rect width={w} height={h} fill="#c8102e" />
        <rect x={w * 0.32} width={w * 0.12} height={h} fill="#f4f2ea" />
        <rect y={h * 0.42} width={w} height={h * 0.16} fill="#f4f2ea" />
      </>
    )
  else if (id === 'GR')
    body = (
      <>
        {Array.from({ length: 9 }, (_, i) => (
          <rect key={i} y={(i * h) / 9} width={w} height={h / 9 + 0.3} fill={i % 2 ? '#f4f2ea' : '#0d5eaf'} />
        ))}
        <rect width={w * 0.4} height={(h * 5) / 9} fill="#0d5eaf" />
        <rect x={w * 0.16} width={w * 0.08} height={(h * 5) / 9} fill="#f4f2ea" />
        <rect y={(h * 2) / 9} width={w * 0.4} height={h / 9} fill="#f4f2ea" />
      </>
    )
  else if (id === 'ES')
    body = (
      <>
        <rect width={w} height={h} fill="#c60b1e" />
        <rect y={h / 4} width={w} height={h / 2} fill="#ffc400" />
      </>
    )
  else if (id === 'PT')
    body = (
      <>
        <rect width={w} height={h} fill="#da291c" />
        <rect width={w * 0.4} height={h} fill="#046a38" />
        <circle cx={w * 0.4} cy={h / 2} r={h * 0.2} fill="#ffe900" stroke="#c8a400" />
      </>
    )
  else if (id === 'UK')
    body = (
      <>
        <rect width={w} height={h} fill="#012169" />
        <path d={`M0 0L${w} ${h}M${w} 0L0 ${h}`} stroke="#f4f2ea" strokeWidth={h * 0.2} />
        <path d={`M0 0L${w} ${h}M${w} 0L0 ${h}`} stroke="#c8102e" strokeWidth={h * 0.07} />
        <path d={`M${w / 2} 0V${h}M0 ${h / 2}H${w}`} stroke="#f4f2ea" strokeWidth={h * 0.32} />
        <path d={`M${w / 2} 0V${h}M0 ${h / 2}H${w}`} stroke="#c8102e" strokeWidth={h * 0.18} />
      </>
    )
  else if (id === 'EU')
    body = (
      <>
        <rect width={w} height={h} fill="#1f3f9c" />
        <StarRing cx={w / 2} cy={h / 2} r={h * 0.32} size={h * 0.065} />
      </>
    )
  return (
    <g className="ea-rise" style={{ animationDelay: delay + 'ms' } as CSSProperties} transform={`translate(${x} ${y})`}>
      <rect x={-2} y={-pole + h} width={3} height={pole} fill="#4b3a2a" />
      <circle cx={-0.5} cy={-pole + h} r={3} fill="#c9a24a" />
      <g transform={`translate(1 ${-pole + h + 2})`}>
        <g className={wave ? 'ea-wave' : ''} style={{ animationDelay: delay / 3 + 'ms' } as CSSProperties}>
          <clipPath id={`fl-${id}-${x}-${y}`}>
            <path d={`M0 0 Q${w * 0.5} ${-h * 0.06} ${w} 0 V${h} Q${w * 0.5} ${h * 0.94} 0 ${h}Z`} />
          </clipPath>
          <g clipPath={`url(#fl-${id}-${x}-${y})`}>{body}</g>
          <path d={`M0 0 Q${w * 0.5} ${-h * 0.06} ${w} 0 V${h} Q${w * 0.5} ${h * 0.94} 0 ${h}Z`} fill="url(#ea-sheen)" opacity="0.35" />
        </g>
      </g>
    </g>
  )
}

function Star({ x, y, s, fill = '#ffcc00' }: { x: number; y: number; s: number; fill?: string }) {
  const p = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const r = i % 2 ? s * 0.42 : s
    return `${x + Math.cos(a) * r},${y + Math.sin(a) * r}`
  }).join(' ')
  return <polygon points={p} fill={fill} />
}
function StarRing({ cx, cy, r, size, twinkle }: { cx: number; cy: number; r: number; size: number; twinkle?: boolean }) {
  return (
    <g>
      {Array.from({ length: 12 }, (_, i) => {
        const a = -Math.PI / 2 + (i * Math.PI) / 6
        return (
          <g key={i} className={twinkle ? 'ea-twinkle' : ''} style={{ animationDelay: i * 140 + 'ms' } as CSSProperties}>
            <Star x={cx + Math.cos(a) * r} y={cy + Math.sin(a) * r} s={size} />
          </g>
        )
      })}
    </g>
  )
}

/** Gemeinsame Defs: Glanz auf Flaggen, Körnung, Vignette */
function Defs({ sky }: { sky: [string, string, string] }) {
  return (
    <defs>
      <linearGradient id="ea-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={sky[0]} />
        <stop offset="0.6" stopColor={sky[1]} />
        <stop offset="1" stopColor={sky[2]} />
      </linearGradient>
      <linearGradient id="ea-sheen" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#000" stopOpacity="0.25" />
        <stop offset="0.3" stopColor="#fff" stopOpacity="0.35" />
        <stop offset="0.55" stopColor="#000" stopOpacity="0.12" />
        <stop offset="0.8" stopColor="#fff" stopOpacity="0.25" />
        <stop offset="1" stopColor="#000" stopOpacity="0.2" />
      </linearGradient>
      <radialGradient id="ea-vignette" cx="0.5" cy="0.45" r="0.75">
        <stop offset="0.6" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#0b1622" stopOpacity="0.45" />
      </radialGradient>
      <radialGradient id="ea-glow" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#ffd98a" stopOpacity="0.95" />
        <stop offset="1" stopColor="#ffb347" stopOpacity="0" />
      </radialGradient>
      <filter id="ea-grain">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
        <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.06 0" />
      </filter>
    </defs>
  )
}
const Frame = () => (
  <>
    <rect width="800" height="400" filter="url(#ea-grain)" />
    <rect width="800" height="400" fill="url(#ea-vignette)" pointerEvents="none" />
  </>
)
const Plaque = ({ x, y, text }: { x: number; y: number; text: string }) => (
  <g className="ea-rise" style={{ animationDelay: '900ms' }} transform={`translate(${x} ${y})`}>
    <rect x={-46} y={-15} width={92} height={30} rx={4} fill="#1d2a36" stroke="#c9a24a" strokeWidth="2" />
    <text textAnchor="middle" y={6} fontSize="16" fontWeight="700" fill="#f1e2b8" fontFamily="Inter, system-ui, sans-serif" letterSpacing="1">
      {text}
    </text>
  </g>
)
function Smoke({ x, y, n = 3, delay = 0 }: { x: number; y: number; n?: number; delay?: number }) {
  return (
    <g>
      {Array.from({ length: n }, (_, i) => (
        <circle key={i} className="ea-smoke" cx={x} cy={y} r={9 + i * 2} fill="#d9d3c7" style={{ animationDelay: delay + i * 900 + 'ms' } as CSSProperties} />
      ))}
    </g>
  )
}

// ------------------------------------------------------------------ Epoche 1: Wiederaufbau, Kohle und Stahl, sechs Gründerstaaten
function Epoch1() {
  return (
    <>
      <Defs sky={['#f3c98b', '#f6e2bd', '#e9dfcf']} />
      <rect width="800" height="400" fill="url(#ea-sky)" />
      <circle cx="610" cy="120" r="70" fill="url(#ea-glow)" className="ea-pulse" />
      {/* Ruinen, die wieder aufgebaut werden */}
      <g className="ea-layer" style={{ animationDelay: '0ms' }}>
        <path d="M0 260 L0 170 L30 170 L30 140 L52 155 L70 120 L95 150 L95 190 L130 190 L130 150 L150 165 L170 130 L190 160 L190 260Z" fill="#8a7d6c" />
        <g fill="#6e6356">
          {[20, 45, 110, 150].map((x) => (
            <rect key={x} x={x} y={200} width={12} height={16} />
          ))}
        </g>
        {/* Gerüst und Kran */}
        <g stroke="#5a4a38" strokeWidth="2" fill="none">
          <path d="M60 260V150M85 260V150M60 180H85M60 210H85M60 150L85 180L60 210L85 240" />
          <path d="M210 260V70M210 72H300M210 90L240 72M296 72V110" />
        </g>
        <rect x="288" y="110" width="16" height="12" fill="#b0453a" className="ea-swing" />
      </g>
      {/* Stahlwerk mit Rauch */}
      <g className="ea-layer" style={{ animationDelay: '200ms' }}>
        <rect x="560" y="170" width="200" height="100" fill="#5b5148" />
        <path d="M560 170 L600 140 L640 170 L680 140 L720 170 L760 140 L760 170Z" fill="#4a4139" />
        <rect x="590" y="90" width="18" height="90" fill="#3e3630" />
        <rect x="650" y="70" width="20" height="110" fill="#3e3630" />
        <rect x="712" y="100" width="16" height="80" fill="#3e3630" />
        <Smoke x={599} y={86} />
        <Smoke x={660} y={66} delay={400} />
        <Smoke x={720} y={96} delay={800} />
        <rect x="620" y="215" width="40" height="30" fill="#ffb347" className="ea-pulse" />
        <rect x="680" y="215" width="40" height="30" fill="#ffcf73" className="ea-pulse" style={{ animationDelay: '500ms' }} />
      </g>
      {/* Boden und Gleis mit Kohlewagen */}
      <rect y="262" width="800" height="138" fill="#a99a82" />
      <rect y="262" width="800" height="8" fill="#8d7f69" />
      <g stroke="#5b4c3c" strokeWidth="3">
        <path d="M0 352H800M0 366H800" />
      </g>
      <g className="ea-roll">
        {[0, 70, 140].map((x) => (
          <g key={x} transform={`translate(${x} 0)`}>
            <path d="M20 322 L80 322 L74 350 L26 350Z" fill="#3a3530" />
            <path d="M24 322 Q50 304 76 322Z" fill="#1d1b19" />
            <circle cx="34" cy="354" r="6" fill="#222" />
            <circle cx="66" cy="354" r="6" fill="#222" />
          </g>
        ))}
      </g>
      {/* Sechs Gründerstaaten */}
      {(['BE', 'DE', 'FR', 'IT', 'LU', 'NL'] as FlagId[]).map((f, i) => (
        <Flag key={f} id={f} x={250 + i * 52} y={180} w={44} pole={110} delay={500 + i * 220} />
      ))}
      <Plaque x={400} y={300} text="1951" />
      <Frame />
    </>
  )
}

// ------------------------------------------------------------------ Epoche 2: gemeinsamer Markt und Erweiterungen bis zwölf
function Epoch2() {
  const ring: { f: FlagId; y: string }[] = [
    { f: 'BE', y: '' },
    { f: 'DE', y: '' },
    { f: 'FR', y: '' },
    { f: 'IT', y: '' },
    { f: 'LU', y: '' },
    { f: 'NL', y: '' },
    { f: 'DK', y: '1973' },
    { f: 'IE', y: '1973' },
    { f: 'UK', y: '1973' },
    { f: 'GR', y: '1981' },
    { f: 'ES', y: '1986' },
    { f: 'PT', y: '1986' },
  ]
  return (
    <>
      <Defs sky={['#9cc3de', '#d7e7ef', '#eef1ea']} />
      <rect width="800" height="400" fill="url(#ea-sky)" />
      {/* Eiserner Vorhang am rechten Rand */}
      <g className="ea-layer" style={{ animationDelay: '100ms' }}>
        <rect x="700" y="0" width="100" height="400" fill="#3b4652" opacity="0.85" />
        <path d="M700 0V400" stroke="#20272e" strokeWidth="6" strokeDasharray="14 8" />
        <text x="752" y="200" fill="#c7ced6" fontSize="13" textAnchor="middle" fontFamily="Inter, system-ui, sans-serif" transform="rotate(-90 752 200)">
          geteiltes Europa
        </text>
      </g>
      {/* Felder und Straße des gemeinsamen Marktes */}
      <path d="M0 290 Q200 250 400 270 T700 260 V400 H0Z" fill="#b9c98a" />
      <path d="M0 330 Q200 300 400 318 T700 312 V400 H0Z" fill="#a3b673" />
      <path d="M60 400 L330 286 L380 286 L260 400Z" fill="#6f6a62" />
      <path d="M200 400 L352 290" stroke="#f3eedf" strokeWidth="3" strokeDasharray="12 10" />
      {/* Schlagbaum öffnet sich */}
      <g transform="translate(300 318)">
        <rect x="-6" y="-30" width="12" height="34" fill="#4b3a2a" />
        <g className="ea-gate">
          <rect x="0" y="-30" width="90" height="7" fill="#c8102e" />
          <rect x="18" y="-30" width="14" height="7" fill="#f4f2ea" />
          <rect x="50" y="-30" width="14" height="7" fill="#f4f2ea" />
        </g>
      </g>
      {/* Lastwagen fährt über die offene Grenze */}
      <g className="ea-drive">
        <rect x="0" y="0" width="34" height="20" fill="#2c5d8f" />
        <rect x="34" y="6" width="14" height="14" fill="#1d3f63" />
        <circle cx="10" cy="22" r="4" fill="#222" />
        <circle cx="40" cy="22" r="4" fill="#222" />
      </g>
      {/* Kreis der Mitgliedstaaten, wächst von 6 auf 12 */}
      <circle cx="430" cy="140" r="104" fill="#1f3f9c" opacity="0.12" />
      {ring.map((x, i) => {
        const a = -Math.PI / 2 + (i * Math.PI) / 6
        return (
          <g key={x.f}>
            <Flag id={x.f} x={430 + Math.cos(a) * 104 - 16} y={140 + Math.sin(a) * 104 - 12} w={32} pole={30} delay={300 + i * 180} wave={false} />
            {x.y && x.y !== ring[i - 1]?.y && (
              <text
                className="ea-rise"
                style={{ animationDelay: 300 + i * 180 + 'ms' }}
                x={430 + Math.cos(a) * 146}
                y={146 + Math.sin(a) * 140}
                fontSize="13"
                fontWeight="700"
                fill="#1d2a36"
                textAnchor="middle"
                fontFamily="Inter, system-ui, sans-serif"
              >
                {x.y}
              </text>
            )}
          </g>
        )
      })}
      <g className="ea-rise" style={{ animationDelay: '2600ms' }}>
        <text x="430" y="152" textAnchor="middle" fontSize="40" fontWeight="800" fill="#1d2a36" fontFamily="Inter, system-ui, sans-serif">
          12
        </text>
      </g>
      <Frame />
    </>
  )
}

// ------------------------------------------------------------------ Epoche 3: Mauerfall, Wiedervereinigung, Maastricht
function Epoch3() {
  return (
    <>
      <Defs sky={['#0e1b33', '#2a3a5c', '#5a5a6e']} />
      <rect width="800" height="400" fill="url(#ea-sky)" />
      {Array.from({ length: 40 }, (_, i) => (
        <circle key={i} cx={(i * 197) % 800} cy={(i * 71) % 170} r={i % 3 ? 1 : 1.6} fill="#fff" className="ea-twinkle" style={{ animationDelay: (i % 7) * 300 + 'ms' }} />
      ))}
      {/* Sterne der Europäischen Union steigen auf */}
      <g className="ea-rise" style={{ animationDelay: '1800ms' }}>
        <StarRing cx={640} cy={95} r={52} size={8} twinkle />
      </g>
      {/* Tor-Silhouette im Hintergrund */}
      <g className="ea-layer" fill="#232a3a">
        <rect x="300" y="150" width="200" height="22" />
        <rect x="320" y="138" width="160" height="14" />
        {[310, 345, 380, 415, 450, 480].map((x) => (
          <rect key={x} x={x} y={172} width={12} height={92} />
        ))}
        <rect x="380" y="118" width="40" height="22" />
      </g>
      <rect y="262" width="800" height="138" fill="#3a3d48" />
      {/* Mauer mit sich öffnender Lücke */}
      <g className="ea-wall-left">
        {[0, 70, 140, 210, 280].map((x, i) => (
          <g key={x}>
            <rect x={x} y={200} width={68} height={100} rx={2} fill="#c9c4b8" />
            <ellipse cx={x + 34} cy={200} rx={34} ry={8} fill="#d8d3c8" />
            <path d={`M${x + 8} ${250 - (i % 2) * 10} q20 -20 40 0 t30 0`} stroke={['#e1253a', '#1f9d55', '#2f6fd6', '#f2c200', '#d14fbf'][i]} strokeWidth="6" fill="none" />
          </g>
        ))}
      </g>
      <g className="ea-wall-right">
        {[450, 520, 590, 660, 730].map((x, i) => (
          <g key={x}>
            <rect x={x} y={200} width={68} height={100} rx={2} fill="#c9c4b8" />
            <ellipse cx={x + 34} cy={200} rx={34} ry={8} fill="#d8d3c8" />
            <path d={`M${x + 6} ${240 + (i % 2) * 12} l12 -18 l12 18 l12 -18 l12 18`} stroke={['#2f6fd6', '#f2c200', '#e1253a', '#1f9d55', '#ff883e'][i]} strokeWidth="6" fill="none" />
          </g>
        ))}
      </g>
      {/* Menschen mit Kerzen gehen durch die Lücke */}
      <g className="ea-walk">
        {[0, 26, 50, 78, 104].map((x, i) => (
          <g key={x} transform={`translate(${380 + x - 60} ${300 - (i % 2) * 6})`}>
            <circle cx="0" cy="-36" r="7" fill="#1a1d26" />
            <path d="M-8 -28 Q0 -32 8 -28 L10 0 L-10 0Z" fill="#1a1d26" />
            <circle cx="9" cy="-22" r="3" fill="#ffd98a" className="ea-pulse" />
          </g>
        ))}
      </g>
      <Plaque x={400} y={350} text="9.11.1989" />
      {/* Vertrag von Maastricht */}
      <g className="ea-rise" style={{ animationDelay: '2400ms' }} transform="translate(80 40) rotate(-6)">
        <rect width="110" height="76" rx="3" fill="#f4efe0" stroke="#c9a24a" />
        <path d="M14 18H96M14 30H96M14 42H76" stroke="#8c8270" strokeWidth="3" />
        <circle cx="84" cy="58" r="11" fill="#b03a2e" />
        <text x="14" y="66" fontSize="11" fontWeight="700" fill="#1d2a36" fontFamily="Inter, system-ui, sans-serif">
          1992
        </text>
      </g>
      <Frame />
    </>
  )
}

// ------------------------------------------------------------------ Epoche 4: Erweiterung, Bulgarien, Schengen, Euro
function Epoch4() {
  return (
    <>
      <Defs sky={['#b9d6ec', '#e6eef2', '#f2ede2']} />
      <rect width="800" height="400" fill="url(#ea-sky)" />
      {/* EU-Sterne groß im Himmel */}
      <g className="ea-slow-spin" style={{ transformOrigin: '160px 120px' }}>
        <StarRing cx={160} cy={120} r={74} size={11} twinkle />
      </g>
      {/* Hügel und Gebäude mit Säulen und Kuppel (stilisiert, kein bestimmtes Bauwerk) */}
      <path d="M0 270 Q160 220 320 250 T640 236 T800 250 V400 H0Z" fill="#9fb57c" />
      <g className="ea-layer" style={{ animationDelay: '200ms' }}>
        <rect x="470" y="214" width="150" height="12" fill="#e9e3d3" />
        <path d="M462 214 L545 176 L628 214Z" fill="#efe9da" stroke="#b8ad94" />
        {[480, 502, 524, 546, 568, 590].map((x) => (
          <rect key={x} x={x} y={226} width={10} height={44} fill="#e3dccb" stroke="#b8ad94" />
        ))}
        <rect x="466" y="268" width="158" height="10" fill="#d6cdb7" />
        <path d="M520 176 Q545 136 570 176Z" fill="#c9a24a" />
        <rect x="543" y="128" width="4" height="14" fill="#c9a24a" />
      </g>
      <path d="M0 300 Q200 280 400 296 T800 290 V400 H0Z" fill="#8aa56a" />
      <Flag id="BG" x={330} y={214} w={80} pole={120} delay={1400} />
      {/* Zeitleiste der Erweiterungen */}
      <g className="ea-rise" style={{ animationDelay: '300ms' }}>
        <rect x="40" y="326" width="470" height="44" rx="8" fill="#1d2a36" opacity="0.9" />
      </g>
      {[
        { y: '2004', n: 10, x: 140 },
        { y: '2007', n: 2, x: 330 },
        { y: '2013', n: 1, x: 440 },
      ].map((w, k) => (
        <g key={w.y} className="ea-rise" style={{ animationDelay: 500 + k * 500 + 'ms' }}>
          <text x={w.x} y={344} fontSize="13" fontWeight="700" fill="#f1e2b8" textAnchor="middle" fontFamily="Inter, system-ui, sans-serif">
            {w.y}
          </text>
          {Array.from({ length: w.n }, (_, i) => (
            <circle key={i} cx={w.x - (w.n - 1) * 8 + i * 16} cy={358} r={5} fill="#1f3f9c" stroke="#ffcc00" strokeWidth="1.5" />
          ))}
        </g>
      ))}
      {/* Schengen: Schlagbaum hebt sich */}
      <g transform="translate(600 350)">
        <rect x="-6" y="-34" width="12" height="38" fill="#4b3a2a" />
        <g className="ea-gate" style={{ animationDelay: '2200ms' }}>
          <rect x="0" y="-34" width="110" height="8" fill="#1f3f9c" />
          <rect x="22" y="-34" width="14" height="8" fill="#ffcc00" />
          <rect x="62" y="-34" width="14" height="8" fill="#ffcc00" />
        </g>
        <text x="55" y="22" fontSize="13" fontWeight="700" fill="#1d2a36" textAnchor="middle" fontFamily="Inter, system-ui, sans-serif">
          2025
        </text>
      </g>
      {/* Euro-Münze */}
      <g className="ea-rise" style={{ animationDelay: '2600ms' }} transform="translate(720 120)">
        <g className="ea-coin">
          <circle r="42" fill="#c9a24a" />
          <circle r="34" fill="#d9dde0" />
          <circle r="34" fill="none" stroke="#a9a089" strokeWidth="2" />
          <text y="14" textAnchor="middle" fontSize="40" fontWeight="800" fill="#1f3f9c" fontFamily="Inter, system-ui, sans-serif">
            €
          </text>
        </g>
        <text y="66" textAnchor="middle" fontSize="14" fontWeight="700" fill="#1d2a36" fontFamily="Inter, system-ui, sans-serif">
          2026
        </text>
      </g>
      <Frame />
    </>
  )
}

// ------------------------------------------------------------------ Epoche 5: Brexit, Ärmelkanal, Zoll, Nordirland
function Epoch5() {
  return (
    <>
      <Defs sky={['#8fa6b8', '#c9d3d8', '#dfe2dc']} />
      <rect width="800" height="400" fill="url(#ea-sky)" />
      {/* Meer mit Wellen */}
      <rect y="200" width="800" height="200" fill="#3f6f8a" />
      <g className="ea-waves" stroke="#9cc3d6" strokeWidth="2" fill="none" opacity="0.6">
        {[230, 270, 310, 350].map((y) => (
          <path key={y} d={`M-40 ${y} q20 -8 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0`} />
        ))}
      </g>
      {/* Britische Inseln treiben ab */}
      <g className="ea-drift">
        <path d="M70 120 Q100 90 130 110 Q160 100 170 140 Q190 190 160 240 Q140 280 100 270 Q80 230 90 200 Q60 170 70 120Z" fill="#7c9a63" />
        <path d="M20 170 Q40 150 58 168 Q66 196 46 214 Q22 210 20 170Z" fill="#7c9a63" />
        <Flag id="UK" x={110} y={150} w={52} pole={80} delay={300} />
      </g>
      {/* offene Grenze auf der irischen Insel: gestrichelte Linie ohne Schlagbaum */}
      <path d="M28 182 Q40 178 52 186" stroke="#f4f2ea" strokeWidth="2" strokeDasharray="3 3" className="ea-rise" style={{ animationDelay: '1800ms' }} />
      {/* Festland mit EU-Flagge */}
      <path d="M620 130 Q680 110 800 120 V400 H600 Q590 330 610 280 Q580 220 620 130Z" fill="#9fb57c" />
      <Flag id="EU" x={690} y={150} w={64} pole={96} delay={600} />
      {/* Zollhäuschen mit Schlagbaum */}
      <g className="ea-rise" style={{ animationDelay: '1200ms' }} transform="translate(620 258)">
        <rect x="0" y="-36" width="40" height="36" fill="#e9e3d3" stroke="#4b3a2a" />
        <path d="M-4 -36 L20 -52 L44 -36Z" fill="#b03a2e" />
        <text x="20" y="-14" fontSize="10" fontWeight="800" textAnchor="middle" fill="#1d2a36" fontFamily="Inter, system-ui, sans-serif">
          ZOLL
        </text>
        <rect x="-60" y="-14" width="56" height="5" fill="#c8102e" />
      </g>
      {/* Fähre mit Containern */}
      <g className="ea-ferry">
        <path d="M0 0 H120 L108 22 H12Z" fill="#f4f2ea" stroke="#1d2a36" strokeWidth="2" />
        <rect x="18" y="-16" width="24" height="16" fill="#b03a2e" />
        <rect x="44" y="-16" width="24" height="16" fill="#1f3f9c" />
        <rect x="70" y="-16" width="24" height="16" fill="#c9a24a" />
        <rect x="96" y="-26" width="14" height="26" fill="#1d2a36" />
      </g>
      <g className="ea-rise" style={{ animationDelay: '900ms' }}>
        <Plaque x={380} y={120} text="2016" />
      </g>
      <g className="ea-rise" style={{ animationDelay: '1500ms' }}>
        <Plaque x={500} y={120} text="2020" />
      </g>
      <Frame />
    </>
  )
}

const SCENES = [Epoch1, Epoch2, Epoch3, Epoch4, Epoch5]
const LABELS = [
  'Wiederaufbau nach dem Krieg: Stahlwerk, Kohlewagen und die Flaggen der sechs Gründerstaaten',
  'Der gemeinsame Markt: Ein Schlagbaum öffnet sich, der Kreis der Mitglieder wächst auf zwölf',
  'Die Mauer öffnet sich, Menschen gehen hindurch; darüber der Vertrag von Maastricht und der Sternenkreis',
  'Sternenkreis, Bulgariens Flagge, Zeitleiste der Erweiterungen 2004, 2007 und 2013, Schengen-Schlagbaum und Euro-Münze',
  'Die britischen Inseln treiben ab, eine Fähre mit Containern, ein Zollhäuschen und die offene Grenze in Irland',
]

/** Illustration einer Epoche (Index 0–4); `art` aus den Inhalten („epoch-1“ …) wird ebenfalls verstanden. */
export function EpochArt({ index, className = '' }: { index: number; className?: string }) {
  const Scene = SCENES[Math.max(0, Math.min(4, index))]
  return (
    <svg className={'epoch-art ea ' + className} viewBox="0 0 800 400" role="img" aria-label={LABELS[index] ?? ''} preserveAspectRatio="xMidYMid slice">
      <Scene />
    </svg>
  )
}
export const artIndex = (illustration: string) => Math.max(0, Number(illustration.replace(/\D/g, '')) - 1)
