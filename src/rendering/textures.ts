/**
 * Prozedurale Texturen für das Diorama. Alles entsteht zur Laufzeit auf Canvas-Flächen;
 * es gibt keine Bilddateien. Normal Maps werden aus Höhenfeldern per Sobel-Filter abgeleitet.
 *
 * Alle Texturen sind kachelbar (Rauschen mit Periodenumbruch) und werden einmal je Sitzung erzeugt.
 */
import * as T from 'three'

/** Deterministischer Zufall (Mulberry32) – Texturen sehen bei jedem Start gleich aus. */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Kachelbares Wertrauschen (Periode `period` Zellen) mit mehreren Oktaven, Werte 0…1. */
export function tileableNoise(size: number, period: number, octaves: number, seed: number) {
  const out = new Float32Array(size * size)
  let amp = 1,
    sum = 0,
    p = period
  for (let o = 0; o < octaves; o++) {
    const r = rng(seed + o * 101)
    const grid = new Float32Array(p * p).map(() => r())
    const cell = size / p
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const gx = x / cell,
          gy = y / cell
        const x0 = Math.floor(gx) % p,
          y0 = Math.floor(gy) % p
        const x1 = (x0 + 1) % p,
          y1 = (y0 + 1) % p
        const fx = gx - Math.floor(gx),
          fy = gy - Math.floor(gy)
        const sx = fx * fx * (3 - 2 * fx),
          sy = fy * fy * (3 - 2 * fy)
        const a = grid[y0 * p + x0] + (grid[y0 * p + x1] - grid[y0 * p + x0]) * sx
        const b = grid[y1 * p + x0] + (grid[y1 * p + x1] - grid[y1 * p + x0]) * sx
        out[y * size + x] += (a + (b - a) * sy) * amp
      }
    sum += amp
    amp *= 0.5
    p *= 2
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum
  return out
}

function canvas(w: number, h = w) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return { c, g: c.getContext('2d')! }
}
function finish(c: HTMLCanvasElement, color = true, repeat = true) {
  const t = new T.CanvasTexture(c)
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping
  if (color) t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  t.generateMipmaps = true
  t.minFilter = T.LinearMipmapLinearFilter
  return t
}

/** Normal Map aus einem Höhenfeld (kachelbar). */
export function normalFromHeight(hf: Float32Array, size: number, strength: number) {
  const { c, g } = canvas(size)
  const img = g.createImageData(size, size)
  const at = (x: number, y: number) => hf[((y + size) % size) * size + ((x + size) % size)]
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1)) * strength
      const dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1)) * strength
      const l = Math.hypot(dx, dy, 1)
      const i = (y * size + x) * 4
      img.data[i] = ((-dx / l) * 0.5 + 0.5) * 255
      img.data[i + 1] = ((dy / l) * 0.5 + 0.5) * 255
      img.data[i + 2] = (1 / l) * 255
      img.data[i + 3] = 255
    }
  g.putImageData(img, 0, 0)
  return finish(c, false)
}

const cache = new Map<string, T.Texture>()
const once = <X extends T.Texture>(key: string, make: () => X) => (cache.get(key) as X) ?? (cache.set(key, make()), cache.get(key) as X)

/**
 * Detailtextur des Geländes (Graustufen um 0,5) und passende Normal Map.
 * Wird im Weltmaßstab gekachelt und moduliert die Vertexfarben: Grasbüschel, Erde, Geröll.
 */
export const terrainDetail = () =>
  once('detail', () => {
    const size = 256
    const n = tileableNoise(size, 8, 5, 11)
    const { c, g } = canvas(size)
    const img = g.createImageData(size, size)
    for (let i = 0; i < n.length; i++) {
      const v = 150 + (n[i] - 0.5) * 140
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v
      img.data[i * 4 + 3] = 255
    }
    g.putImageData(img, 0, 0)
    return finish(c, false)
  })
export const terrainNormal = () => once('detailN', () => normalFromHeight(tileableNoise(256, 8, 5, 11), 256, 2.2))

/** Felder-Flickenteppich (Ackerparzellen mit Furchen und Feldrainen) für Ebenen. */
export const fieldTexture = () =>
  once('fields', () => {
    const size = 512
    const { c, g } = canvas(size)
    const r = rng(77)
    const crops = ['#a9b96a', '#c9b874', '#8fa85a', '#b6a35f', '#9cb46c', '#d3c27c', '#7f9a55', '#b9b06a', '#a39456']
    g.fillStyle = '#93a862'
    g.fillRect(0, 0, size, size)
    // Unregelmäßige Parzellen: rekursive Teilung, kachelbar durch Zeichnen mit Umbruch
    const rects: [number, number, number, number][] = []
    const split = (x: number, y: number, w: number, h: number, d: number) => {
      if (d > 4 || (w < 70 && h < 70) || (d > 2 && r() < 0.25)) return void rects.push([x, y, w, h])
      if (w > h) {
        const k = w * (0.3 + r() * 0.4)
        split(x, y, k, h, d + 1)
        split(x + k, y, w - k, h, d + 1)
      } else {
        const k = h * (0.3 + r() * 0.4)
        split(x, y, w, k, d + 1)
        split(x, y + k, w, h - k, d + 1)
      }
    }
    split(0, 0, size, size, 0)
    for (const [x, y, w, h] of rects) {
      const col = crops[Math.floor(r() * crops.length)]
      g.fillStyle = col
      g.fillRect(x + 1.5, y + 1.5, w - 3, h - 3)
      // Furchen
      g.save()
      g.beginPath()
      g.rect(x + 1.5, y + 1.5, w - 3, h - 3)
      g.clip()
      g.strokeStyle = 'rgba(60,50,30,0.13)'
      g.lineWidth = 1
      const vertical = r() < 0.5
      for (let k = 0; k < (vertical ? w : h); k += 4) {
        g.beginPath()
        if (vertical) {
          g.moveTo(x + k, y)
          g.lineTo(x + k, y + h)
        } else {
          g.moveTo(x, y + k)
          g.lineTo(x + w, y + k)
        }
        g.stroke()
      }
      g.restore()
      // Feldrain mit Hecke
      g.strokeStyle = 'rgba(70,95,50,0.55)'
      g.lineWidth = 2
      g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1)
    }
    // leichte Fleckigkeit
    const n = tileableNoise(128, 4, 3, 5)
    for (let i = 0; i < 2200; i++) {
      const x = r() * size,
        y = r() * size
      g.fillStyle = `rgba(50,60,30,${0.04 + n[(Math.floor(y / 4) % 128) * 128 + (Math.floor(x / 4) % 128)] * 0.06})`
      g.fillRect(x, y, 3, 3)
    }
    return finish(c)
  })

/** Asphalt mit Mittelmarkierung (v entlang der Straße). */
export const asphaltTexture = (lanes: 'single' | 'double' = 'single') =>
  once('asphalt-' + lanes, () => {
    const { c, g } = canvas(64, 128)
    const n = tileableNoise(64, 8, 3, 21)
    const img = g.createImageData(64, 128)
    for (let y = 0; y < 128; y++)
      for (let x = 0; x < 64; x++) {
        const v = 62 + (n[(y % 64) * 64 + x] - 0.5) * 26
        const i = (y * 64 + x) * 4
        img.data[i] = v
        img.data[i + 1] = v + 2
        img.data[i + 2] = v + 6
        img.data[i + 3] = 255
      }
    g.putImageData(img, 0, 0)
    // Bankett-Linien
    g.fillStyle = 'rgba(240,236,224,0.85)'
    g.fillRect(4, 0, 2, 128)
    g.fillRect(58, 0, 2, 128)
    if (lanes === 'single') g.fillRect(31, 10, 2, 50)
    else {
      g.fillRect(29, 0, 2, 128)
      g.fillRect(33, 0, 2, 128)
    }
    return finish(c)
  })

/** Feldweg: helle Erde mit zwei Fahrspuren. */
export const dirtTexture = () =>
  once('dirt', () => {
    const { c, g } = canvas(64, 128)
    const n = tileableNoise(64, 8, 4, 31)
    const img = g.createImageData(64, 128)
    for (let y = 0; y < 128; y++)
      for (let x = 0; x < 64; x++) {
        const rut = Math.exp(-(((x - 20) / 5) ** 2)) + Math.exp(-(((x - 44) / 5) ** 2))
        const edge = Math.min(1, Math.min(x, 63 - x) / 8)
        const v = (n[(y % 64) * 64 + x] - 0.5) * 40 - rut * 22
        const i = (y * 64 + x) * 4
        img.data[i] = 186 + v
        img.data[i + 1] = 160 + v
        img.data[i + 2] = 118 + v
        img.data[i + 3] = 255 * edge
      }
    g.putImageData(img, 0, 0)
    return finish(c)
  })

/** Wasser: Wellen-Normal-Map (zwei Frequenzen). */
export const waterNormal = () =>
  once('waterN', () => {
    const size = 256
    const a = tileableNoise(size, 6, 4, 41),
      b = tileableNoise(size, 16, 2, 43)
    const hf = a.map((v, i) => v * 0.7 + b[i] * 0.3)
    return normalFromHeight(hf, size, 3.2)
  })

/** Holzmaserung für Spielbrett und Tisch. */
export const woodTexture = (base = '#6b4a2f', seed = 3) =>
  once('wood-' + base + seed, () => {
    const W = 512,
      H = 128
    const { c, g } = canvas(W, H)
    const n = tileableNoise(128, 4, 3, seed)
    const col = new T.Color(base)
    const img = g.createImageData(W, H)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const warp = n[(y % 128) * 128 + ((x >> 2) % 128)] * 6
        const ring = Math.sin((y + warp * 4) * 0.55 + Math.sin(x * 0.01) * 2) * 0.5 + 0.5
        const k = 0.82 + ring * 0.18 + (n[((y * 3) % 128) * 128 + (x % 128)] - 0.5) * 0.1
        const i = (y * W + x) * 4
        img.data[i] = Math.min(255, col.r * 255 * k)
        img.data[i + 1] = Math.min(255, col.g * 255 * k)
        img.data[i + 2] = Math.min(255, col.b * 255 * k)
        img.data[i + 3] = 255
      }
    g.putImageData(img, 0, 0)
    return finish(c)
  })

/** Gebürstetes Messing (Rauheit über Streifen). */
export const brassTexture = () =>
  once('brass', () => {
    const { c, g } = canvas(256, 32)
    const r = rng(9)
    g.fillStyle = '#b8924a'
    g.fillRect(0, 0, 256, 32)
    for (let i = 0; i < 400; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '255,235,180' : '90,60,20'},${0.04 + r() * 0.06})`
      g.fillRect(r() * 256, r() * 32, 30 + r() * 80, 1)
    }
    return finish(c)
  })

/** Weiches Schattenblatt (für Kontaktschatten unter Modellen). */
export const blobShadow = () =>
  once('blob', () => {
    const { c, g } = canvas(64)
    const grad = g.createRadialGradient(32, 32, 2, 32, 32, 31)
    grad.addColorStop(0, 'rgba(0,0,0,0.55)')
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 64, 64)
    return finish(c, true, false)
  })

/** Tischplatte aus Dielen: Maserung je Diele leicht versetzt, dunkle Fugen dazwischen. */
export const plankTexture = (base = '#94663f', seed = 21) =>
  once('planks-' + base + seed, () => {
    const W = 1024,
      H = 512,
      rows = 6
    const { c, g } = canvas(W, H)
    const n = tileableNoise(128, 4, 3, seed)
    const r = rng(seed)
    const col = new T.Color(base)
    const img = g.createImageData(W, H)
    const shade = Array.from({ length: rows }, () => 0.9 + r() * 0.16)
    const off = Array.from({ length: rows }, () => Math.floor(r() * W))
    for (let y = 0; y < H; y++) {
      const row = Math.floor((y / H) * rows)
      const yy = y - (row * H) / rows
      for (let x = 0; x < W; x++) {
        const xx = (x + off[row]) % W
        const warp = n[(yy % 128) * 128 + ((xx >> 3) % 128)] * 8
        const ring = Math.sin((yy + warp * 3) * 0.42 + Math.sin(xx * 0.006 + row) * 2.4) * 0.5 + 0.5
        let k = shade[row] * (0.84 + ring * 0.14 + (n[((y * 5) % 128) * 128 + (x % 128)] - 0.5) * 0.08)
        if (yy < 2 || yy > H / rows - 2) k *= 0.55 // Fuge
        if (xx % (W / 2) < 2) k *= 0.6 // Stoß
        const i = (y * W + x) * 4
        img.data[i] = Math.min(255, col.r * 255 * k)
        img.data[i + 1] = Math.min(255, col.g * 255 * k)
        img.data[i + 2] = Math.min(255, col.b * 255 * k)
        img.data[i + 3] = 255
      }
    }
    g.putImageData(img, 0, 0)
    return finish(c)
  })

/** Leinen: feines Kreuzgewebe auf warmem Papierton. */
export const linenTexture = (base = '#e7dcc3') =>
  once('linen-' + base, () => {
    const S = 256
    const { c, g } = canvas(S)
    const r = rng(5)
    g.fillStyle = base
    g.fillRect(0, 0, S, S)
    for (let i = 0; i < S; i += 2) {
      g.fillStyle = `rgba(90,70,40,${0.025 + r() * 0.04})`
      g.fillRect(0, i, S, 1)
      g.fillStyle = `rgba(255,250,235,${0.03 + r() * 0.05})`
      g.fillRect(i, 0, 1, S)
    }
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '120,95,60' : '255,248,230'},${0.04 + r() * 0.05})`
      g.fillRect(r() * S, r() * S, 1 + r() * 6, 1)
    }
    return finish(c)
  })

/** Feines Leder (Schreibtischunterlage): Grundfarbe mit Poren, leichten Falten und Fleckigkeit, kachelbar */
export const leatherTexture = (base = '#1f3550') =>
  once('leather-' + base, () => {
    const S = 512
    const { c, g } = canvas(S)
    const r = rng(17)
    g.fillStyle = base
    g.fillRect(0, 0, S, S)
    // großflächige Fleckigkeit aus kachelbarem Rauschen
    const n = tileableNoise(S, 4, 4, 23)
    const img = g.getImageData(0, 0, S, S)
    for (let i = 0; i < S * S; i++) {
      const k = (n[i] - 0.5) * 26
      img.data[i * 4] = Math.max(0, Math.min(255, img.data[i * 4] + k))
      img.data[i * 4 + 1] = Math.max(0, Math.min(255, img.data[i * 4 + 1] + k))
      img.data[i * 4 + 2] = Math.max(0, Math.min(255, img.data[i * 4 + 2] + k * 1.1))
    }
    g.putImageData(img, 0, 0)
    // Poren
    for (let i = 0; i < 9000; i++) {
      const x = r() * S,
        y = r() * S
      g.fillStyle = r() < 0.6 ? `rgba(0,0,0,${0.08 + r() * 0.12})` : `rgba(255,255,255,${0.03 + r() * 0.04})`
      g.fillRect(x, y, 1 + r(), 1 + r())
    }
    // feine Falten
    g.lineWidth = 1
    for (let i = 0; i < 70; i++) {
      const x = r() * S,
        y = r() * S,
        a = r() * Math.PI,
        l = 8 + r() * 30
      g.strokeStyle = `rgba(0,0,0,${0.05 + r() * 0.06})`
      g.beginPath()
      g.moveTo(x, y)
      g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (r() - 0.5) * 6, y + Math.sin(a) * l * 0.5 + (r() - 0.5) * 6, x + Math.cos(a) * l, y + Math.sin(a) * l)
      g.stroke()
    }
    return finish(c)
  })
