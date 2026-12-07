/**
 * Gelände und Wasser des Dioramas.
 *
 * - Ein einziges zusammenhängendes Netz über die ganze Karte (Raster je nach Grafikstufe 0,16–0,34
 *   Feldgrößen). Höhen aus `geo.metersAt` (Natural-Earth-Näherung), dazu Kamm-Rauschen im Gebirge.
 * - Die Küstenlinie entsteht dort, wo das Netz die Wasserfläche schneidet; Land und Meer werden
 *   über die feinen Küstenpolygone bestimmt und zur Küste hin sanft abgeflacht.
 * - Der Shader mischt Vertexfarben (Biome) mit Detailrauschen, Ackerparzellen, Fels an steilen
 *   Hängen, Schnee nach Höhe und Breitengrad und feinen gravierten Hexfugen.
 * - Wasser: eigene Fläche mit Tiefenfarbe (türkis an der Küste, dunkel im offenen Meer), Schaumsaum
 *   und wandernder Wellen-Normal-Map.
 */
import * as T from 'three'
import { capitals, hexCenter, mapRadius, rivers } from '../core/map'
import { cityZones, elev, landAt, LineGrid, metersAt, terrainAt, routes } from './geo'
import { fieldTexture, terrainDetail, terrainNormal, waterNormal } from './textures'

export type Quality = 'low' | 'medium' | 'high'

/** Kleines Wertrauschen (deterministisch, ohne Tabellen). */
function hash2(x: number, y: number) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
export function noise2(x: number, y: number) {
  const xi = Math.floor(x),
    yi = Math.floor(y)
  const fx = x - xi,
    fy = y - yi
  const sx = fx * fx * (3 - 2 * fx),
    sy = fy * fy * (3 - 2 * fy)
  const a = hash2(xi, yi),
    b = hash2(xi + 1, yi),
    c = hash2(xi, yi + 1),
    d = hash2(xi + 1, yi + 1)
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy
}
export function fbm(x: number, y: number, oct = 4) {
  let s = 0,
    a = 0.5,
    f = 1
  for (let i = 0; i < oct; i++) {
    s += a * noise2(x * f, y * f)
    f *= 2.03
    a *= 0.5
  }
  return s / (1 - Math.pow(0.5, oct))
}
function ridged(x: number, y: number, oct = 5) {
  let s = 0,
    a = 0.5,
    f = 1,
    w = 1
  for (let i = 0; i < oct; i++) {
    let n = 1 - Math.abs(noise2(x * f, y * f) * 2 - 1)
    n *= n * w
    w = Math.min(1, n * 2)
    s += n * a
    f *= 2.1
    a *= 0.5
  }
  return s
}

/** Radius der Kartenfläche (großes Sechseck mit Ecken bei 0°, 60°, …). */
export const boardRadius = Math.sqrt(3) * mapRadius + 0.95
/** Innenkante des Rahmens (board.ts: hexRing(radius + 2.1, radius - 0.02)); bis hierhin wird Gelände gezeichnet */
const EDGE = boardRadius - 0.02
const BOARD_GLSL = `bool inBoard(vec2 p) {
  // genaues Sechseck der Spielfläche (Ecken auf der x-Achse), passt an die Innenkante des Rahmens
  float apo = ${(EDGE * 0.8660254).toFixed(5)};
  vec2 a = abs(p);
  return a.y <= apo && a.x * 0.8660254 + a.y * 0.5 <= apo;
}
`
export function insideBoard(x: number, y: number, r = boardRadius) {
  // Sechseck mit Ecken auf der x-Achse: Kanten senkrecht zu 30°, 90°, 150°
  const ax = Math.abs(x),
    ay = Math.abs(y)
  const apo = (r * Math.sqrt(3)) / 2
  return ay <= apo && ax * (Math.sqrt(3) / 2) + ay * 0.5 <= apo
}

/** Weiche, langsam ziehende Wolkenschatten (zwei Lagen Wertrauschen); liefert die Abdunklung 0–0.17. */
const CLOUD_GLSL = `
float cloudHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float cloudNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(cloudHash(i), cloudHash(i + vec2(1.0, 0.0)), u.x), mix(cloudHash(i + vec2(0.0, 1.0)), cloudHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float cloudShade(vec2 p, float t) {
  float c = cloudNoise(p * 0.085 + t * vec2(0.011, 0.005)) * 0.65 + cloudNoise(p * 0.2 - t * vec2(0.006, 0.009)) * 0.35;
  return smoothstep(0.56, 0.78, c) * 0.17;
}`

const BIOME: Record<string, T.Color> = {
  // Kräftige, warme Grüntöne; im Süden goldene Felder, im Norden kühleres Grün und dunkle Nadelwälder
  plain: new T.Color('#6e9c43'),
  plainSouth: new T.Color('#97a057'),
  plainNorth: new T.Color('#5f8b4e'),
  forest: new T.Color('#2f5b2b'),
  forestNorth: new T.Color('#254a35'),
  hill: new T.Color('#7a924a'),
  hillSouth: new T.Color('#9a905c'),
  mountain: new T.Color('#8c8373'),
  beach: new T.Color('#e8d8a4'),
  seabedShallow: new T.Color('#a6d3bd'),
  seabedDeep: new T.Color('#3d6f82'),
}

export interface Terrain {
  mesh: T.Mesh
  water: T.Mesh
  /** Welthöhe (y) des Geländes an einem Kartenpunkt (x, z); unter Wasser negativ. */
  heightAt(x: number, z: number): number
  /** Ist der Punkt Land (nach dem Raster)? */
  isLand(x: number, z: number): boolean
  setGrid(strength: number): void
  /** Territorien: Felder mit Farbe und Stufe (2 deutlich, 1 zurückhaltend, -1 umstritten). */
  setTerritory(cells: { q: number; r: number; color: string; level: number }[], fill: number, line: number): void
  tick(timeMs: number): void
}

export function buildTerrain(quality: Quality, grid = 0.5): Terrain {
  const step = quality === 'high' ? 0.16 : quality === 'medium' ? 0.21 : 0.34
  const R = boardRadius
  const x0 = -R,
    z0 = -(R * Math.sqrt(3)) / 2
  const nx = Math.ceil((2 * R) / step) + 1
  const nz = Math.ceil((R * Math.sqrt(3)) / step) + 1
  const N = nx * nz
  const at = (i: number, j: number) => j * nx + i
  const H = new Float32Array(N)
  const land = new Uint8Array(N)
  const meters = new Float32Array(N)

  // 1) Land/Meer und Rohhöhe
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const x = x0 + i * step,
        z = z0 + j * step
      const k = at(i, j)
      land[k] = landAt(x, z) ? 1 : 0
      meters[k] = metersAt(x, z)
    }
  // 2) Abstand zur Küste in Rasterschritten (Breitensuche, beidseitig)
  const dist = new Float32Array(N).fill(1e9)
  const queue: number[] = []
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const k = at(i, j)
      const edge = (i > 0 && land[k - 1] !== land[k]) || (i < nx - 1 && land[k + 1] !== land[k]) || (j > 0 && land[k - nx] !== land[k]) || (j < nz - 1 && land[k + nx] !== land[k])
      if (edge) {
        dist[k] = 0.5
        queue.push(k)
      }
    }
  for (let h = 0; h < queue.length; h++) {
    const k = queue[h]
    const i = k % nx,
      j = (k / nx) | 0
    const d = dist[k] + 1
    if (d > 60) continue
    const nb = [i > 0 ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, j > 0 ? k - nx : -1, j < nz - 1 ? k + nx : -1]
    for (const n of nb) if (n >= 0 && land[n] === land[k] && dist[n] > d) ((dist[n] = d), queue.push(n))
  }

  // 3) Linien für Flüsse und Stadtzonen
  const riverGrid = new LineGrid(rivers.map((r) => r.points), 1)
  const zoneList = capitals.map((c) => {
    const z = cityZones[c.id]
    const [cx, cy] = z ? [z.center[0], z.center[1]] : hexCenter(c.q, c.r)
    return { x: cx, z: cy, r: (z?.radius ?? 0.38) + 0.25, y: elev(z?.center[2] ?? metersAt(cx, cy)) }
  })
  const routeGrid = new LineGrid(routes.map((r) => r.points.map((p) => [p[0], p[1]] as [number, number])), 1)

  // 4) Endhöhe
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const k = at(i, j)
      const x = x0 + i * step,
        z = z0 + j * step
      const d = dist[k] * step
      if (land[k]) {
        const m = meters[k]
        const ter = terrainAt(x, z)
        const rough = ter === 'mountain' ? 1 : ter === 'hill' ? 0.32 : ter === 'forest' ? 0.12 : 0.06
        const hm = Math.min(1, m / 1400)
        let y = elev(m)
        y += (ridged(x * 1.3 + 17, z * 1.3 - 5) - 0.35) * 0.64 * rough * (0.35 + hm)
        y += (fbm(x * 3.1, z * 3.1, 3) - 0.5) * 0.05 * (0.4 + rough)
        // Küste sanft auslaufen lassen (Strand)
        const shore = Math.min(1, d / 0.55)
        y = 0.012 + (Math.max(0.012, y) - 0.012) * shore * shore * (3 - 2 * shore)
        // Flusstäler leicht einschneiden
        const rd = riverGrid.dist(x, z, 0.3)
        if (rd < 0.3) y -= (1 - rd / 0.3) ** 2 * Math.min(0.06, y * 0.35)
        // Straßenkorridore glätten (keine Rauschspitzen unter der Fahrbahn)
        const cd = routeGrid.dist(x, z, 0.25)
        if (cd < 0.25) {
          const base = elev(m)
          y = y + (Math.max(0.02, base) - y) * (1 - cd / 0.25) * 0.85
        }
        // Stadtzonen eben
        // Stadtzonen eben; der Übergang wird breiter, je höher das Gelände ringsum liegt (keine Steilwände)
        for (const c of zoneList) {
          const dd = Math.hypot(x - c.x, z - c.z)
          const target = Math.max(0.03, c.y)
          const band = Math.min(1.6, 0.35 + Math.abs(y - target) * 2.2)
          if (dd < c.r + band) {
            const u = dd < c.r ? 1 : 1 - (dd - c.r) / band
            const w = u * u * (3 - 2 * u)
            y = y + (target - y) * w
          }
        }
        H[k] = Math.max(0.004, y)
      } else {
        const depth = Math.min(1, d / 2.5)
        H[k] = -0.03 - depth * 0.55 - fbm(x * 0.7, z * 0.7, 3) * 0.12 * depth
      }
    }

  // 5) Geometrie (nur innerhalb des Brett-Sechsecks)
  const pos = new Float32Array(N * 3)
  const col = new Float32Array(N * 3)
  const uv = new Float32Array(N * 2)
  const fieldW = new Float32Array(N)
  const c = new T.Color()
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const k = at(i, j)
      const x = x0 + i * step,
        z = z0 + j * step
      pos[k * 3] = x
      pos[k * 3 + 1] = H[k]
      pos[k * 3 + 2] = z
      uv[k * 2] = x / 0.9
      uv[k * 2 + 1] = z / 0.9
      // Biome: über mehrere versetzte Proben gemischt, damit Feldgrenzen nicht als harte Sechsecke erscheinen
      const north = Math.max(0, Math.min(1, (-z - 6) / 22)),
        south = Math.max(0, Math.min(1, (z - 8) / 18))
      if (land[k]) {
        c.setRGB(0, 0, 0)
        let fw = 0
        const jitter = 0.42
        for (let s = 0; s < 4; s++) {
          const ox = (noise2(x * 2.3 + s * 7.1, z * 2.3) - 0.5) * 2 * jitter,
            oz = (noise2(x * 2.3, z * 2.3 + s * 5.3) - 0.5) * 2 * jitter
          const t = terrainAt(x + ox, z + oz) ?? 'plain'
          let b: T.Color
          if (t === 'forest') b = BIOME.forest.clone().lerp(BIOME.forestNorth, north)
          else if (t === 'mountain') b = BIOME.mountain
          else if (t === 'hill') b = BIOME.hill.clone().lerp(BIOME.hillSouth, south)
          else {
            b = BIOME.plain.clone().lerp(BIOME.plainNorth, north).lerp(BIOME.plainSouth, south)
            if (t === 'plain' || t === 'coast') fw += 0.25
          }
          c.r += b.r / 4
          c.g += b.g / 4
          c.b += b.b / 4
        }
        // Strand nahe der Küste
        const d = dist[k] * step
        if (d < 0.14) c.lerp(BIOME.beach, (1 - d / 0.14) * 0.8)
        // leichte großräumige Variation (Farbton, Sättigung, Helligkeit)
        const v = (fbm(x * 0.35, z * 0.35, 3) - 0.5) * 0.18
        c.offsetHSL(v * 0.05, v * 0.35, v * 0.2)
        // Felder: nicht im Gebirge, nicht in Städten, nicht überall
        const patch = fbm(x * 0.55 + 40, z * 0.55, 3)
        fieldW[k] = Math.max(0, Math.min(1, fw * (patch > 0.42 ? 1 : patch / 0.42) * (1 - north * 0.6)))
        if (d < 0.25) fieldW[k] *= d / 0.25
      } else {
        const d = Math.min(1, (dist[k] * step) / 2.2)
        c.copy(BIOME.seabedShallow).lerp(BIOME.seabedDeep, d)
        fieldW[k] = 0
      }
      col[k * 3] = c.r
      col[k * 3 + 1] = c.g
      col[k * 3 + 2] = c.b
    }
  // Städte: Felder und Wald zurücknehmen
  for (const zn of zoneList) {
    const i0 = Math.max(0, Math.floor((zn.x - zn.r - 0.6 - x0) / step)),
      i1 = Math.min(nx - 1, Math.ceil((zn.x + zn.r + 0.6 - x0) / step))
    const j0 = Math.max(0, Math.floor((zn.z - zn.r - 0.6 - z0) / step)),
      j1 = Math.min(nz - 1, Math.ceil((zn.z + zn.r + 0.6 - z0) / step))
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const k = at(i, j)
        const dd = Math.hypot(x0 + i * step - zn.x, z0 + j * step - zn.z)
        if (dd < zn.r + 0.4) fieldW[k] *= Math.max(0, (dd - zn.r) / 0.4)
      }
  }

  // Weiche Verschattung in Tälern und Senken (Umgebungsverdeckung aus der Höhe der Nachbarn)
  {
    const rr = 3
    for (let j = rr; j < nz - rr; j++)
      for (let i = rr; i < nx - rr; i++) {
        const k = at(i, j)
        if (!land[k]) continue
        const avg = (H[at(i - rr, j)] + H[at(i + rr, j)] + H[at(i, j - rr)] + H[at(i, j + rr)]) / 4
        const ao = 1 - Math.min(0.24, Math.max(0, avg - H[k]) * 1.8)
        col[k * 3] *= ao
        col[k * 3 + 1] *= ao
        col[k * 3 + 2] *= ao
      }
  }

  const idx: number[] = []
  for (let j = 0; j < nz - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const a = at(i, j),
        b = at(i + 1, j),
        cc = at(i, j + 1),
        d = at(i + 1, j + 1)
      const cx = x0 + (i + 0.5) * step,
        cz = z0 + (j + 0.5) * step
      // großzügig einschließen; der genaue Schnitt an der Brettkante passiert im Fragment-Shader
      if (!insideBoard(cx, cz, R + step * 1.5)) continue
      if ((i + j) % 2) idx.push(a, cc, b, b, cc, d)
      else idx.push(a, cc, d, a, d, b)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.BufferAttribute(col, 3))
  geo.setAttribute('uv', new T.BufferAttribute(uv, 2))
  geo.setAttribute('aField', new T.BufferAttribute(fieldW, 1))
  geo.setIndex(idx)
  geo.computeVertexNormals()

  // Territorien als kleine Datentextur je Axialkoordinate (q, r) + Kartenradius
  const TN = 2 * mapRadius + 1
  const terrData = new Uint8Array(TN * TN * 4)
  const terrTex = new T.DataTexture(terrData, TN, TN, T.RGBAFormat)
  terrTex.magFilter = terrTex.minFilter = T.NearestFilter
  terrTex.needsUpdate = true
  // Gemeinsame Zeit für Wellen und ziehende Wolkenschatten
  const time = { value: 0 }
  const clouds = { value: quality === 'low' ? 0 : 1 }
  const uniforms = {
    uTime: time,
    uClouds: clouds,
    uFields: { value: fieldTexture() },
    uGrid: { value: grid },
    uSnow: { value: 1 },
    uTerritory: { value: terrTex },
    uTerrN: { value: TN },
    uTerrFill: { value: 0.2 },
    uTerrLine: { value: 1 },
  }
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.93,
    metalness: 0,
    map: terrainDetail(),
    normalMap: terrainNormal(),
    normalScale: new T.Vector2(0.55, 0.55),
  })
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms)
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float aField;
varying vec3 vW;
varying vec3 vNW;
varying float vField;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
vW = (modelMatrix * vec4(transformed, 1.0)).xyz;
vNW = normalize(mat3(modelMatrix) * objectNormal);
vField = aField;`
      )
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform sampler2D uFields;
uniform float uGrid;
uniform float uSnow;
uniform sampler2D uTerritory;
uniform float uTerrN;
uniform float uTerrFill;
uniform float uTerrLine;
uniform float uTime;
uniform float uClouds;
${CLOUD_GLSL}
varying vec3 vW;
varying vec3 vNW;
varying float vField;
vec3 hexCube(vec2 p) {
  // spitze Sechsecke, Mittelpunkt–Ecke = 1 (wie hexCenter); liefert Würfelkoordinaten (q, -q-r, r)
  float q = 0.57735 * p.x - p.y / 3.0;
  float r = 0.66667 * p.y;
  vec3 cube = vec3(q, -q - r, r);
  vec3 rc = floor(cube + 0.5);
  vec3 d = abs(rc - cube);
  if (d.x > d.y && d.x > d.z) rc.x = -rc.y - rc.z; else if (d.y > d.z) rc.y = -rc.x - rc.z; else rc.z = -rc.x - rc.y;
  return rc;
}
${BOARD_GLSL}
vec2 hexMid(vec3 rc) { return vec2(1.7320508 * (rc.x + rc.z * 0.5), 1.5 * rc.z); }
vec4 terrAt(vec2 qr) {
  vec2 i = qr + (uTerrN - 1.0) * 0.5;
  if (i.x < 0.0 || i.y < 0.0 || i.x >= uTerrN || i.y >= uTerrN) return vec4(0.0);
  return texture2D(uTerritory, (i + 0.5) / uTerrN);
}
float hexEdge(vec2 p) {
  vec3 rc = hexCube(p);
  vec2 o = p - hexMid(rc);
  float m = max(abs(o.x), max(abs(0.5 * o.x + 0.8660254 * o.y), abs(-0.5 * o.x + 0.8660254 * o.y)));
  return 0.8660254 - m;
}`
      )
      .replace('#include <map_fragment>', '')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
if (!inBoard(vW.xz)) discard;
vec4 detail = texture2D(map, vMapUv);
vec3 base = diffuseColor.rgb;
// Ackerparzellen
vec3 fields = texture2D(uFields, vW.xz / 2.6).rgb;
base = mix(base, fields * vec3(0.86, 0.9, 0.78), clamp(vField, 0.0, 1.0) * 0.34);
// Fels an steilen Hängen
float slope = 1.0 - clamp(vNW.y, 0.0, 1.0);
float rock = smoothstep(0.28, 0.55, slope + (detail.r - 0.58) * 0.25) * step(0.03, vW.y);
base = mix(base, vec3(0.47, 0.45, 0.41) * (0.85 + detail.r * 0.4), rock);
// Schnee nach Höhe und Breite (Norden = negatives z)
float snowLine = 0.05 + 0.00042 * (1800.0 + vW.z * 30.0);
float snow = smoothstep(snowLine, snowLine + 0.16, vW.y + (detail.r - 0.58) * 0.12) * (1.0 - smoothstep(0.72, 0.93, slope) * 0.8) * uSnow;
base = mix(base, vec3(0.9, 0.92, 0.95), snow);
// Detail
base *= 0.62 + detail.r * 0.68;
// gravierte Hexfugen (nur an Land deutlich)
float e = hexEdge(vW.xz);
float w = fwidth(e) * 1.2 + 0.012;
float groove = (1.0 - smoothstep(0.0, w, e)) * uGrid * (vW.y > 0.0 ? 1.0 : 0.35);
float lip = (smoothstep(w, w * 2.2, e) - smoothstep(w * 2.2, w * 3.5, e)) * uGrid * 0.5;
base *= 1.0 - groove * 0.32;
base += lip * 0.03;
// Territorien: Füllung und leuchtende Kontur entlang der Hexkanten (nur an Land)
vec3 tc = hexCube(vW.xz);
vec4 own = terrAt(tc.xz);
if (own.a > 0.01 && vW.y > -0.03) {
  vec2 o = vW.xz - hexMid(tc);
  float d0 = o.x, d1 = 0.5 * o.x + 0.8660254 * o.y, d2 = -0.5 * o.x + 0.8660254 * o.y;
  vec2 dir = abs(d0) >= abs(d1) && abs(d0) >= abs(d2) ? vec2(sign(d0), 0.0) : abs(d1) >= abs(d2) ? vec2(0.0, sign(d1)) : vec2(-sign(d2), sign(d2));
  vec4 nb = terrAt(tc.xz + dir);
  float strong = step(0.8, own.a);
  float contested = 1.0 - step(0.4, own.a);
  base = mix(base, own.rgb, uTerrFill * strong);
  if (distance(nb, own) > 0.02) {
    float bw = min(0.1 + fwidth(e) * 1.5, 0.15); // begrenzt: bei flachem Blickwinkel wird fwidth groß
    float k = uTerrLine * (strong > 0.5 ? 1.0 : contested > 0.5 ? 0.75 : 0.45);
    float line = 1.0 - smoothstep(bw * 0.5, bw, e);
    float glow = (1.0 - smoothstep(bw, bw * 2.8, e)) * (contested > 0.5 ? 0.2 : 0.4);
    base = mix(base, own.rgb * 1.2 + 0.06, clamp((line + glow) * k, 0.0, 1.0));
  }
}
// ziehende Wolkenschatten
base *= 1.0 - cloudShade(vW.xz, uTime) * uClouds;
diffuseColor.rgb = base;`
      )
  }
  const mesh = new T.Mesh(geo, mat)
  mesh.name = 'terrain'
  mesh.receiveShadow = true
  mesh.castShadow = quality === 'high'

  // ---------------------------------------------------------------- Wasser
  const wstep = step * 2
  const wnx = Math.ceil((2 * R) / wstep) + 1,
    wnz = Math.ceil((R * Math.sqrt(3)) / wstep) + 1
  const wpos: number[] = [],
    wdepth: number[] = [],
    wuv: number[] = [],
    widx: number[] = []
  const sample = (x: number, z: number) => {
    const i = Math.max(0, Math.min(nx - 2, (x - x0) / step)),
      j = Math.max(0, Math.min(nz - 2, (z - z0) / step))
    const i0 = Math.floor(i),
      j0 = Math.floor(j),
      fi = i - i0,
      fj = j - j0
    const a = H[at(i0, j0)],
      b = H[at(i0 + 1, j0)],
      cc = H[at(i0, j0 + 1)],
      d = H[at(i0 + 1, j0 + 1)]
    return a * (1 - fi) * (1 - fj) + b * fi * (1 - fj) + cc * (1 - fi) * fj + d * fi * fj
  }
  for (let j = 0; j < wnz; j++)
    for (let i = 0; i < wnx; i++) {
      const x = x0 + i * wstep,
        z = z0 + j * wstep
      wpos.push(x, 0, z)
      wdepth.push(Math.max(0, -sample(x, z)))
      wuv.push(x / 7, z / 7)
    }
  for (let j = 0; j < wnz - 1; j++)
    for (let i = 0; i < wnx - 1; i++) {
      const a = j * wnx + i,
        b = a + 1,
        cc = a + wnx,
        d = cc + 1
      const cx = x0 + (i + 0.5) * wstep,
        cz = z0 + (j + 0.5) * wstep
      if (!insideBoard(cx, cz, R + wstep * 1.5)) continue
      // Nur dort, wo Wasser sein kann (mindestens eine Ecke unter dem Meeresspiegel)
      if (Math.max(wdepth[a], wdepth[b], wdepth[cc], wdepth[d]) <= 0) continue
      widx.push(a, cc, b, b, cc, d)
    }
  const wgeo = new T.BufferGeometry()
  wgeo.setAttribute('position', new T.Float32BufferAttribute(wpos, 3))
  wgeo.setAttribute('uv', new T.Float32BufferAttribute(wuv, 2))
  wgeo.setAttribute('aDepth', new T.Float32BufferAttribute(wdepth, 1))
  wgeo.setIndex(widx)
  wgeo.computeVertexNormals()
  const wn = waterNormal()
  const wUniforms = { uTime: time, uClouds: clouds, uNormal2: { value: wn } }
  const wmat = new T.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.38,
    metalness: 0.0,
    envMapIntensity: 0.22,
    transparent: true,
    normalMap: wn,
    normalScale: new T.Vector2(0.14, 0.14),
    depthWrite: false,
  })
  wmat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, wUniforms)
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aDepth;\nvarying float vDepth;\nvarying vec2 vWxz;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvDepth = aDepth;\nvWxz = (modelMatrix * vec4(transformed, 1.0)).xz;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;\nuniform float uClouds;\nuniform sampler2D uNormal2;\nvarying float vDepth;\nvarying vec2 vWxz;\n${BOARD_GLSL}\n${CLOUD_GLSL}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
if (!inBoard(vWxz)) discard;
float dd = clamp(vDepth / 0.3, 0.0, 1.0);
// türkis an den Küsten, nach außen tiefes Blau
vec3 shallow = vec3(0.16, 0.62, 0.62);
vec3 mid = vec3(0.05, 0.36, 0.5);
vec3 deep = vec3(0.02, 0.13, 0.3);
vec3 wc = mix(shallow, mid, smoothstep(0.0, 0.3, dd));
wc = mix(wc, deep, smoothstep(0.3, 1.0, dd));
wc *= 0.9 + (texture2D(uNormal2, vWxz / 11.0).g - 0.5) * 0.25;
float n = texture2D(uNormal2, vWxz / 3.0 + vec2(uTime * 0.004, -uTime * 0.003)).r;
// weicher Schaumsaum direkt an der Küste
float foam = (1.0 - smoothstep(0.0, 0.012 + n * 0.014, vDepth)) * 0.55;
wc *= 1.0 - cloudShade(vWxz, uTime) * uClouds * 0.8;
diffuseColor.rgb = mix(wc, vec3(0.95, 0.97, 0.96), foam);
diffuseColor.a = mix(0.72, 0.96, smoothstep(0.0, 0.12, vDepth)) + foam * 0.15;`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `vec3 mapN = texture2D(normalMap, vNormalMapUv + vec2(uTime * 0.006, uTime * 0.002)).xyz * 2.0 - 1.0;
vec3 mapN2 = texture2D(uNormal2, vNormalMapUv * 1.7 + vec2(-uTime * 0.004, uTime * 0.005)).xyz * 2.0 - 1.0;
mapN = normalize(vec3((mapN.xy + mapN2.xy) * normalScale, mapN.z * mapN2.z));
normal = normalize(tbn * mapN);`
      )
  }
  const water = new T.Mesh(wgeo, wmat)
  water.name = 'water'
  water.position.y = 0
  water.receiveShadow = quality !== 'low'
  water.renderOrder = 2

  const heightAt = (x: number, z: number) => sample(x, z)

  // ---------------------------------------------------------------- Schnittkante (Erde und Fels) entlang des Rahmens
  // Wo das Gelände höher als die Rahmenoberkante (y = 0.2) liegt, schließt eine senkrechte Wand den Schnitt.
  {
    const corners = Array.from({ length: 7 }, (_, k) => [Math.cos((k * Math.PI) / 3) * EDGE, Math.sin((k * Math.PI) / 3) * EDGE])
    const sp: number[] = [],
      sc: number[] = [],
      si: number[] = []
    const soilTop = new T.Color('#6b5a43'),
      soilLow = new T.Color('#3e3326'),
      rockC = new T.Color('#8a8478')
    let n = 0
    for (let k = 0; k < 6; k++) {
      const [ax, az] = corners[k],
        [bx, bz] = corners[k + 1]
      const len = Math.hypot(bx - ax, bz - az)
      const cnt = Math.ceil(len / (step * 0.8))
      for (let t = 0; t <= cnt; t++) {
        const f = t / cnt
        const x = ax + (bx - ax) * f,
          z = az + (bz - az) * f
        // leicht nach innen versetzt abtasten, damit die Wand bündig mit dem geschnittenen Gelände ist
        const h = Math.max(0.19, heightAt(x * 0.999, z * 0.999))
        const top = h > 0.9 ? rockC : soilTop
        sp.push(x, 0.18, z, x, h, z)
        sc.push(soilLow.r, soilLow.g, soilLow.b, top.r, top.g, top.b)
        if (t < cnt) si.push(n, n + 2, n + 1, n + 1, n + 2, n + 3)
        n += 2
      }
    }
    const sg = new T.BufferGeometry()
    sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3))
    sg.setAttribute('color', new T.Float32BufferAttribute(sc, 3))
    sg.setIndex(si)
    sg.computeVertexNormals()
    const skirt = new T.Mesh(sg, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: T.DoubleSide }))
    skirt.name = 'board-edge'
    mesh.add(skirt)
  }
  const isLand = (x: number, z: number) => {
    const i = Math.round((x - x0) / step),
      j = Math.round((z - z0) / step)
    if (i < 0 || j < 0 || i >= nx || j >= nz) return false
    return land[at(i, j)] === 1
  }
  return {
    mesh,
    water,
    heightAt,
    isLand,
    setGrid: (s) => (uniforms.uGrid.value = s),
    setTerritory: (cells, fill, line) => {
      terrData.fill(0)
      const R0 = mapRadius
      const c = new T.Color()
      for (const x of cells) {
        const i = x.q + R0,
          j = x.r + R0
        if (i < 0 || j < 0 || i >= TN || j >= TN) continue
        c.set(x.color).convertSRGBToLinear()
        const o = (j * TN + i) * 4
        terrData[o] = Math.round(c.r * 255)
        terrData[o + 1] = Math.round(c.g * 255)
        terrData[o + 2] = Math.round(c.b * 255)
        terrData[o + 3] = x.level === 2 ? 255 : x.level === 1 ? 150 : 70
      }
      terrTex.needsUpdate = true
      uniforms.uTerrFill.value = fill
      uniforms.uTerrLine.value = line
    },
    tick: (t) => (time.value = t / 1000),
  }
}
