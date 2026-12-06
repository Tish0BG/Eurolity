/**
 * Siedlungen in fünf regionalen Bauweisen, je drei Stufen mit eigener Zusammensetzung:
 *
 * - Stufe 1 (Siedlung): Platz, Rathaus mit Fahne, eine Kirche oder Kapelle, wenige Häuser
 * - Stufe 2 (Stadt): Marktplatz, Rathaus mit Turm, größere Kirche, zweigeschossige Häuser, Bäume
 * - Stufe 3 (Metropole): Monumentalbau (Kuppel oder Kathedrale), Wohnblöcke, moderne Hochhäuser
 *
 * Die Zuordnung der Hauptstädte zu einer Bauweise ist eine rein gestalterische Vereinfachung
 * (Klima und Baustoffe der Region) und keine Aussage über einzelne Städte.
 * Die Spielerfarbe erscheint an Fahnen, Markisen und dem Wappenschild am Rathaus; die Dächer behalten
 * ihre regionale Farbe.
 */
import * as THREE from 'three'
import { Workshop, toy, spire, pale, stone, ochre, tile, slate, verdigris, brick, glass, iron, gold } from './miniatures'

export type Family = 'mitte' | 'mittelmeer' | 'norden' | 'osten' | 'westen'

/** Gestalterische Zuordnung (siehe Kopfkommentar). */
export const cityFamily: Record<string, Family> = {
  Berlin: 'mitte',
  Wien: 'mitte',
  Prag: 'mitte',
  Bern: 'mitte',
  Budapest: 'mitte',
  Ljubljana: 'mitte',
  Zagreb: 'mitte',
  Warschau: 'mitte',
  Rom: 'mittelmeer',
  Madrid: 'mittelmeer',
  Lissabon: 'mittelmeer',
  Athen: 'mittelmeer',
  Oslo: 'norden',
  Stockholm: 'norden',
  Helsinki: 'norden',
  Kopenhagen: 'norden',
  Tallinn: 'norden',
  Riga: 'osten',
  Vilnius: 'osten',
  Minsk: 'osten',
  Kyjiw: 'osten',
  Moskau: 'osten',
  'Chișinău': 'osten',
  Bukarest: 'osten',
  Belgrad: 'osten',
  Sofia: 'osten',
  London: 'westen',
  Dublin: 'westen',
  Paris: 'westen',
  'Brüssel': 'westen',
  Amsterdam: 'westen',
}

interface Style {
  walls: string[]
  roofs: string[]
  rise: number // Dachneigung
  church: 'spire' | 'campanile' | 'nordic' | 'onion' | 'gothic'
  dome: string
  ground: string
}
const STYLE: Record<Family, Style> = {
  mitte: { walls: [pale, '#efe2c4', ochre, '#e9d6b0', '#f2ece0'], roofs: [tile, '#9c4632', '#b25a40'], rise: 0.11, church: 'spire', dome: verdigris, ground: '#cbbfa6' },
  mittelmeer: { walls: ['#f4efe4', '#ecd9b3', '#e7c79a', '#f2e6cf'], roofs: ['#c7663f', '#b8583a', '#d07a4c'], rise: 0.05, church: 'campanile', dome: '#c7663f', ground: '#dccaa4' },
  norden: { walls: ['#9e3b2f', '#e6c56b', '#f1ece2', '#8a3a2c', '#d8c28c'], roofs: ['#3d3f42', '#4a4b4e', '#5b4636'], rise: 0.13, church: 'nordic', dome: verdigris, ground: '#bdb6a3' },
  osten: { walls: ['#e9d9b5', '#d9e2d2', '#f0e1c8', '#e7cfb9', '#dce1e6'], roofs: ['#4f7a6a', '#6a6f75', '#8b4a3a'], rise: 0.1, church: 'onion', dome: gold, ground: '#c8bea7' },
  westen: { walls: [brick, '#a65a40', '#c9b79a', '#8f4b37', '#e3d7c0'], roofs: [slate, '#4b5560', '#5d6670'], rise: 0.12, church: 'gothic', dome: slate, ground: '#bcb4a3' },
}

/** Kleiner deterministischer Zufall je Modell. */
function rand(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function house(p: Workshop, st: Style, x: number, z: number, yaw: number, floors: number, r: () => number, w = 0.1, d = 0.09) {
  const wall = st.walls[Math.floor(r() * st.walls.length)]
  const roof = st.roofs[Math.floor(r() * st.roofs.length)]
  const h = 0.07 * floors + 0.02
  p.block(x, 0, z, w, h, d, wall, yaw)
  if (st.rise < 0.07 && r() < 0.5) {
    // flaches Dach mit Brüstung (Mittelmeer)
    p.block(x, h, z, w * 1.02, 0.012, d * 1.02, wall, yaw)
  } else p.gable(x, h, z, w * 1.12, st.rise * (0.6 + w * 3), d * 1.08, roof, yaw)
  // Fenster und Tür auf der Vorderseite (in Blickrichtung yaw)
  const fx = Math.sin(yaw) * (d / 2 + 0.001),
    fz = Math.cos(yaw) * (d / 2 + 0.001)
  for (let f = 0; f < floors; f++) {
    for (const o of [-0.026, 0.026]) {
      const ox = Math.cos(yaw) * o,
        oz = -Math.sin(yaw) * o
      p.block(x + fx + ox, 0.03 + f * 0.07, z + fz + oz, 0.016, 0.022, 0.004, glass, yaw)
    }
  }
  // Fensterbänke im unteren Geschoss und eine Haustür in der Mitte
  for (const o of [-0.026, 0.026]) {
    const ox = Math.cos(yaw) * o,
      oz = -Math.sin(yaw) * o
    p.block(x + fx * 1.02 + ox, 0.026, z + fz * 1.02 + oz, 0.02, 0.004, 0.006, '#f4f1ea', yaw)
  }
  if (floors === 1 || r() < 0.6) p.block(x + fx, 0, z + fz, 0.016, 0.03, 0.005, '#5a3b25', yaw)
  // Schornstein (außer bei flachen Dächern im Süden)
  if (st.rise >= 0.07 && r() < 0.75) p.block(x + Math.cos(yaw) * w * 0.3, h + 0.02, z - Math.sin(yaw) * w * 0.3, 0.014, 0.06, 0.014, st === STYLE.osten ? '#8b6b55' : brick, yaw)
}

/** Kleiner Garten mit niedrigem Zaun hinter einem Haus (Siedlungsstufe 1) */
function garden(p: Workshop, x: number, z: number, yaw: number, r: () => number) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  const gx = x - s * 0.08,
    gz = z - c * 0.08
  p.block(gx, 0, gz, 0.09, 0.004, 0.06, r() < 0.5 ? '#6f8f4a' : '#8a9a52', yaw)
  for (const [dx, dz, w, d] of [
    [0, 0.03, 0.09, 0.004],
    [0, -0.03, 0.09, 0.004],
    [0.045, 0, 0.004, 0.06],
    [-0.045, 0, 0.004, 0.06],
  ])
    p.block(gx + dx * c + dz * s, 0, gz - dx * s + dz * c, w, 0.014, d, '#e8dcc0', yaw)
}

function church(p: Workshop, st: Style, x: number, z: number, size: number) {
  const s = size
  switch (st.church) {
    case 'spire':
      p.block(x, 0, z, 0.12 * s, 0.13 * s, 0.22 * s, pale)
      p.gable(x, 0.13 * s, z, 0.13 * s, 0.07 * s, 0.23 * s, st.roofs[0])
      spire(p, x, z - 0.12 * s, 0, 0.045 * s, 0.38 * s, pale, verdigris)
      break
    case 'campanile':
      p.block(x, 0, z, 0.14 * s, 0.12 * s, 0.2 * s, '#efe4cf')
      p.gable(x, 0.12 * s, z, 0.15 * s, 0.035 * s, 0.21 * s, st.roofs[0])
      p.block(x + 0.1 * s, 0, z - 0.06 * s, 0.06 * s, 0.3 * s, 0.06 * s, '#e9d6b0')
      p.drum(x + 0.1 * s, 0.3 * s, z - 0.06 * s, 0.042 * s, 0.005, 0.05 * s, st.roofs[0], 4)
      if (s > 1) {
        p.drum(x, 0.12 * s, z + 0.02 * s, 0.055 * s, 0.055 * s, 0.03 * s, pale, 12)
        p.dome(x, 0.15 * s, z + 0.02 * s, 0.055 * s, 0.06 * s, st.dome)
      }
      break
    case 'nordic':
      p.block(x, 0, z, 0.11 * s, 0.1 * s, 0.2 * s, '#f4f1ea')
      p.gable(x, 0.1 * s, z, 0.12 * s, 0.09 * s, 0.21 * s, '#2f3236')
      p.block(x, 0, z - 0.12 * s, 0.06 * s, 0.2 * s, 0.06 * s, '#f4f1ea')
      p.drum(x, 0.2 * s, z - 0.12 * s, 0.045 * s, 0.004, 0.2 * s, '#2f3236', 4)
      break
    case 'onion':
      p.block(x, 0, z, 0.16 * s, 0.13 * s, 0.16 * s, '#f1ead8')
      p.drum(x, 0.13 * s, z, 0.05 * s, 0.05 * s, 0.06 * s, '#f1ead8', 10)
      p.onion(x, 0.19 * s, z, 0.05 * s, 0.11 * s, st.dome)
      for (const [dx, dz] of [
        [0.06, 0.06],
        [-0.06, 0.06],
        [0.06, -0.06],
        [-0.06, -0.06],
      ]) {
        p.drum(x + dx * s, 0.13 * s, z + dz * s, 0.022 * s, 0.022 * s, 0.04 * s, '#f1ead8', 8)
        p.onion(x + dx * s, 0.17 * s, z + dz * s, 0.024 * s, 0.05 * s, '#4f7a6a')
      }
      break
    case 'gothic':
      p.block(x, 0, z, 0.12 * s, 0.15 * s, 0.24 * s, '#bdb3a0')
      p.gable(x, 0.15 * s, z, 0.13 * s, 0.09 * s, 0.25 * s, slate)
      for (const dx of [-0.045, 0.045]) {
        p.block(x + dx * s, 0, z - 0.13 * s, 0.045 * s, 0.3 * s, 0.045 * s, '#bdb3a0')
        p.drum(x + dx * s, 0.3 * s, z - 0.13 * s, 0.03 * s, 0.003, 0.08 * s, slate, 4)
      }
      break
  }
}

function townHall(p: Workshop, st: Style, color: string, x: number, z: number, level: number) {
  const w = 0.16 + level * 0.03
  p.block(x, 0, z, w, 0.12 + level * 0.03, 0.1, st.walls[0])
  p.gable(x, 0.12 + level * 0.03, z, w * 1.06, st.rise * 0.7, 0.11, st.roofs[0])
  p.windowRow(x, 0.05, z + 0.051, w * 0.8, 4 + level, 0.018, 0.03)
  if (level >= 2) {
    // Turm mit Uhr
    p.block(x, 0, z - 0.02, 0.05, 0.3 + level * 0.04, 0.05, st.walls[0])
    p.drum(x, 0.3 + level * 0.04, z - 0.02, 0.035, 0.004, 0.08, st.roofs[0], 4)
    p.drum(x, 0.24, z + 0.006, 0.014, 0.014, 0.003, gold, 12)
  }
  // Fahne und Wappenschild in Spielerfarbe
  p.wire([x + w / 2 - 0.01, 0.1, z + 0.04], [x + w / 2 - 0.01, 0.34 + level * 0.05, z + 0.04], 0.004, iron)
  p.block(x + w / 2 + 0.035, 0.27 + level * 0.05, z + 0.04, 0.07, 0.045, 0.004, color)
  p.block(x, 0.07, z + 0.052, 0.03, 0.035, 0.004, color)
}

function tree(p: Workshop, x: number, z: number, s = 1) {
  p.drum(x, 0, z, 0.006 * s, 0.006 * s, 0.03 * s, '#5d4631', 5)
  p.dome(x, 0.025 * s, z, 0.028 * s, 0.05 * s, '#4f7039')
}

function tower(p: Workshop, x: number, z: number, h: number, color: string) {
  p.block(x, 0, z, 0.07, h, 0.07, '#9fb3bd')
  for (let y = 0.03; y < h - 0.02; y += 0.035) p.block(x, y, z, 0.072, 0.012, 0.072, glass)
  p.block(x, h, z, 0.05, 0.015, 0.05, color)
}

/** Siedlungsmodell in regionaler Bauweise; Durchmesser etwa 1 bei Maßstab 1. */
export function regionalSettlement(city: string, level: number, color: string, epoch = 1): THREE.Group {
  const fam = cityFamily[city] ?? 'mitte'
  const st = STYLE[fam]
  const modern = level >= 3 && epoch >= 3
  return toy(`Siedlung ${fam} ${level} ${color} ${modern}`, (p) => {
    const r = rand(fam.length * 97 + level * 13)
    // Untergrund und Platz
    p.drum(0, -0.01, 0, 0.5, 0.5, 0.022, st.ground, 24)
    p.drum(0, 0.012, 0.0, 0.12 + level * 0.025, 0.12 + level * 0.025, 0.006, '#d8cfbc', 20)
    p.drum(0, 0.018, 0, 0.012, 0.012, 0.03, gold, 8) // Brunnen
    // Rathaus hinter dem Platz, Kirche seitlich
    townHall(p, st, color, 0, -0.2 - level * 0.02, level)
    church(p, st, -0.25, -0.04, level === 1 ? 0.75 : level === 2 ? 1 : 1.25)
    // Häuserring
    const rings = level === 1 ? [{ n: 6, rad: 0.3, floors: 1 }] : level === 2 ? [{ n: 8, rad: 0.27, floors: 2 }, { n: 10, rad: 0.4, floors: 1 }] : [{ n: 9, rad: 0.27, floors: 3 }, { n: 12, rad: 0.41, floors: 2 }]
    for (const ring of rings)
      for (let i = 0; i < ring.n; i++) {
        const a = (i / ring.n) * Math.PI * 2 + ring.rad * 3
        const x = Math.cos(a) * ring.rad,
          z = Math.sin(a) * ring.rad
        // Platz für Rathaus und Kirche freihalten
        if (z < -0.12 && Math.abs(x) < 0.17) continue
        if (Math.hypot(x + 0.25, z + 0.04) < 0.14) continue
        const yaw = Math.atan2(-x, -z) // zum Platz gewandt
        house(p, st, x, z, yaw, ring.floors - (r() < 0.25 ? 1 : 0) || 1, r, 0.085 + r() * 0.03, 0.075 + r() * 0.02)
        if (level === 1 && r() < 0.6) garden(p, x, z, yaw, r)
      }
    // Pflaster: Ring aus hellen Steinen um den Platz
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2
      const rr = 0.12 + level * 0.025
      p.block(Math.cos(a) * rr, 0.012, Math.sin(a) * rr, 0.028, 0.004, 0.014, i % 2 ? '#bfb39c' : '#e2d8c4', -a)
    }
    // Bäume und Markisen in Spielerfarbe am Markt
    const trees = level === 1 ? 3 : level === 2 ? 5 : 4
    for (let i = 0; i < trees; i++) {
      const a = r() * Math.PI * 2
      const d = 0.15 + level * 0.03 + r() * 0.05
      tree(p, Math.cos(a) * d, Math.sin(a) * d, 0.9 + r() * 0.4)
    }
    if (level >= 2)
      for (let i = 0; i < 3; i++) {
        const a = 0.9 + i * 0.55
        p.block(Math.cos(a) * 0.13, 0.02, Math.sin(a) * 0.13, 0.04, 0.025, 0.03, color, -a)
      }
    if (level >= 3) {
      // Monumentalbau (Kuppel) und – ab Epoche 3 – moderne Hochhäuser
      p.block(0.24, 0, -0.08, 0.14, 0.14, 0.14, pale)
      p.drum(0.24, 0.14, -0.08, 0.06, 0.06, 0.04, pale, 14)
      p.dome(0.24, 0.18, -0.08, 0.06, 0.07, st.dome)
      p.wire([0.24, 0.25, -0.08], [0.24, 0.29, -0.08], 0.004, gold)
      if (modern) {
        tower(p, 0.34, 0.2, 0.42, color)
        tower(p, 0.4, 0.08, 0.32, color)
        tower(p, 0.3, 0.32, 0.26, color)
      } else {
        p.block(0.32, 0, 0.22, 0.1, 0.22, 0.08, stone)
        p.windowRow(0.32, 0.05, 0.261, 0.08, 3, 0.016, 0.03)
      }
    }
  })
}
