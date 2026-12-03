/**
 * Spielfiguren von EUROLITY: Siedlungsstufen, Industrieanlage, Institut und
 * ein eigenes Modell für jede Sehenswürdigkeit. Alle Modelle entstehen prozedural
 * aus einfachen Grundkörpern (keine fremden Modelle, keine Bilddateien).
 * Die Modelle sind stilisierte Miniaturen und keine maßstäblichen Nachbildungen.
 */
import * as THREE from 'three'
import {
  Workshop,
  toy,
  spire,
  column,
  towerClock,
  sculptors,
  stone,
  pale,
  gold,
  ochre,
  tile,
  slate,
  verdigris,
  brick,
  glass,
  iron,
  blue,
} from './miniatures'
import { landmarkById } from '../data/landmarks'

type P = Workshop
const white = '#eeeae0',
  concrete = '#b9b6ad',
  steel = '#8d989c',
  sand = '#d9c08f',
  red = '#a8493a',
  dark = '#3c4247',
  green = '#567a4f'

// ------------------------------------------------------------------ Bausteine
function portico(p: P, x: number, z: number, w: number, h: number, n: number, roof = pale, yaw = 0) {
  const d = w * 0.28
  const dx = Math.cos(yaw),
    dz = -Math.sin(yaw)
  p.block(x, 0, z, w, h * 0.08, d, pale, yaw)
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1) - 0.5) * (w - w / n)
    column(p, x + dx * t, z + dz * t, h * 0.08, Math.min(0.03, w / n / 4), h * 0.72)
  }
  p.block(x, h * 0.8, z, w, h * 0.08, d, pale, yaw)
  p.gable(x, h * 0.88, z, w, h * 0.22, d, roof, yaw)
}
function wing(p: P, x: number, z: number, w: number, h: number, d: number, wall = stone, roof = slate, rows = 2) {
  p.block(x, 0, z, w, h, d, wall)
  p.block(x, h, z, w + 0.02, h * 0.12, d + 0.02, roof)
  for (let r = 0; r < rows; r++) p.windowRow(x, h * (0.18 + r * 0.38), z + d / 2 + 0.002, w * 0.9, Math.max(2, Math.round(w / 0.09)), 0.035, h * 0.2)
}
function tower(p: P, x: number, z: number, w: number, h: number, wall = stone, roof = slate, spireH = 0.25) {
  p.block(x, 0, z, w, h, w, wall)
  p.windowRow(x, h * 0.7, z + w / 2 + 0.002, w * 0.6, 2, w * 0.15, h * 0.08)
  if (spireH > 0) p.drum(x, h, z, w * 0.72, 0.004, spireH, roof, 4)
}
function battlement(p: P, x: number, z: number, w: number, d: number, h: number, wall = stone) {
  p.block(x, 0, z, w, h, d, wall)
  const n = Math.max(3, Math.round(w / 0.08))
  for (let i = 0; i < n; i += 2) p.block(x - w / 2 + (i + 0.5) * (w / n), h, z + d / 2 - 0.02, w / n, h * 0.18, 0.04, wall)
}
function dome(p: P, x: number, bottom: number, z: number, r: number, c = verdigris, drum = pale) {
  p.drum(x, bottom, z, r, r, r * 0.6, drum, 14)
  p.dome(x, bottom + r * 0.6, z, r, r * 0.9, c)
  p.drum(x, bottom + r * 1.5, z, r * 0.15, r * 0.1, r * 0.4, c, 8)
}
function bridge(p: P, span: number, arches: number, deck = stone, h = 0.18) {
  p.block(0, h, 0, span, 0.05, 0.22, deck)
  const w = span / arches
  for (let i = 0; i < arches; i++) p.arch(-span / 2 + (i + 0.5) * w, 0, 0, w, h, 0.2, deck)
  p.block(0, 0, 0, span * 1.05, 0.012, 0.6, blue)
}

// ------------------------------------------------------------------ Sehenswürdigkeiten
const models: Record<string, (p: P) => void> = {
  'tower-bridge': (p) => {
    p.block(0, 0, 0, 1.4, 0.01, 0.5, blue)
    for (const x of [-0.3, 0.3]) {
      p.block(x, 0, 0, 0.18, 0.7, 0.2, sand)
      for (const dx of [-0.07, 0.07]) p.drum(x + dx, 0.7, 0, 0.03, 0.003, 0.12, slate, 6)
    }
    p.block(0, 0.55, 0, 0.42, 0.05, 0.14, blue)
    p.block(0, 0.18, 0, 1.3, 0.04, 0.2, steel)
    p.wire([-0.39, 0.62, 0], [-0.68, 0.2, 0], 0.014, blue)
    p.wire([0.39, 0.62, 0], [0.68, 0.2, 0], 0.014, blue)
  },
  westminster: sculptors.London!,
  louvre: (p) => {
    wing(p, 0, -0.35, 1.3, 0.22, 0.18, sand, slate)
    wing(p, -0.58, 0.05, 0.16, 0.22, 0.65, sand, slate)
    wing(p, 0.58, 0.05, 0.16, 0.22, 0.65, sand, slate)
    p.drum(0, 0, 0.12, 0.26, 0.002, 0.3, glass, 4)
  },
  eiffelturm: sculptors.Paris!,
  'brandenburger-tor': sculptors.Berlin!,
  fernsehturm: (p) => {
    p.drum(0, 0, 0, 0.09, 0.05, 1.1, concrete, 12)
    p.dome(0, 1.08, 0, 0.14, 0.14, steel)
    p.dome(0, 1.08, 0, 0.14, -0.14, steel)
    p.drum(0, 1.2, 0, 0.04, 0.02, 0.3, red, 8)
    p.block(0, 0, 0, 0.5, 0.06, 0.5, concrete)
  },
  kolosseum: sculptors.Rom!,
  pantheon: (p) => {
    p.drum(0, 0, -0.1, 0.4, 0.4, 0.3, sand, 18)
    p.dome(0, 0.3, -0.1, 0.4, 0.22, concrete)
    portico(p, 0, 0.32, 0.5, 0.36, 6, sand)
  },
  atomium: (p) => {
    const c: [number, number, number][] = [
      [0, 1.05, 0],
      [0, 0.15, 0],
      [0, 0.6, 0],
      [0.32, 0.82, 0.32],
      [-0.32, 0.82, -0.32],
      [0.32, 0.82, -0.32],
      [-0.32, 0.82, 0.32],
      [0.32, 0.38, 0.32],
      [-0.32, 0.38, -0.32],
    ]
    for (let i = 3; i < c.length; i++) p.wire(c[2], c[i], 0.022, steel)
    p.wire(c[0], c[1], 0.022, steel)
    for (const [x, y, z] of c) {
      p.dome(x, y, z, 0.1, 0.1, '#c9d0d3')
      p.dome(x, y, z, 0.1, -0.1, '#c9d0d3')
    }
    p.wire([0, 0, 0], [0, 0.15, 0], 0.03, steel)
  },
  'rathaus-bruessel': sculptors.Brüssel!,
  stephansdom: sculptors.Wien!,
  schoenbrunn: (p) => {
    wing(p, 0, 0, 1.4, 0.24, 0.3, '#e6c35c', slate, 2)
    p.block(0, 0, 0.18, 0.36, 0.3, 0.1, '#e6c35c')
    p.gable(0, 0.3, 0.18, 0.36, 0.06, 0.1, '#e6c35c')
    for (const x of [-0.62, 0.62]) p.block(x, 0, 0.24, 0.16, 0.2, 0.2, '#e6c35c')
    p.block(0, 0, 0.55, 1.2, 0.01, 0.45, green)
  },
  karlsbruecke: (p) => {
    bridge(p, 1.4, 5, '#9c8f7a', 0.16)
    tower(p, -0.68, 0, 0.18, 0.5, '#8a7e6c', dark, 0.18)
  },
  'prager-burg': (p) => {
    wing(p, 0, 0.2, 1.3, 0.2, 0.3, pale, tile)
    p.block(0.1, 0, -0.2, 0.5, 0.36, 0.2, '#a99b84')
    spire(p, 0.25, -0.2, 0.36, 0.06, 0.5, '#a99b84', verdigris)
    spire(p, -0.05, -0.2, 0.36, 0.05, 0.4, '#a99b84', verdigris)
  },
  'parlament-budapest': sculptors.Budapest!,
  kettenbruecke: (p) => {
    p.block(0, 0, 0, 1.4, 0.01, 0.5, blue)
    p.block(0, 0.14, 0, 1.4, 0.04, 0.2, stone)
    for (const x of [-0.32, 0.32]) p.arch(x, 0.18, 0, 0.18, 0.42, 0.22, sand, Math.PI / 2 - Math.PI / 2)
    for (const s of [-1, 1]) {
      p.wire([-0.32, 0.6, s * 0.08], [0, 0.2, s * 0.08], 0.012, iron)
      p.wire([0.32, 0.6, s * 0.08], [0, 0.2, s * 0.08], 0.012, iron)
      p.wire([-0.32, 0.6, s * 0.08], [-0.7, 0.18, s * 0.08], 0.012, iron)
      p.wire([0.32, 0.6, s * 0.08], [0.7, 0.18, s * 0.08], 0.012, iron)
    }
  },
  newski: sculptors.Sofia!,
  'nationaltheater-sofia': (p) => {
    wing(p, 0, -0.05, 0.9, 0.3, 0.5, '#d8a9a0', slate)
    portico(p, 0, 0.3, 0.6, 0.42, 6, '#d8a9a0')
    p.gable(0, 0.34, -0.05, 0.9, 0.12, 0.5, slate)
  },
  parthenon: sculptors.Athen!,
  'herodes-atticus': (p) => {
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (i / 8)
      p.block(Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.3, 0.16, 0.12, 0.14, sand, a)
    }
    p.block(0, 0, 0.12, 1.1, 0.5, 0.12, sand)
    for (let i = 0; i < 5; i++) p.arch(-0.4 + i * 0.2, 0.08, 0.19, 0.16, 0.34, 0.03, ochre)
  },
  basilius: sculptors.Moskau!,
  bolschoi: (p) => {
    wing(p, 0, -0.1, 0.9, 0.36, 0.6, pale, verdigris)
    portico(p, 0, 0.3, 0.6, 0.5, 8, pale)
    p.block(0, 0.6, 0.32, 0.1, 0.1, 0.05, iron)
  },
  'rathaus-tallinn': (p) => {
    p.block(0, 0, 0, 0.8, 0.3, 0.35, '#c9c1ad')
    p.gable(0, 0.3, 0, 0.8, 0.22, 0.35, dark, 0)
    p.block(0.25, 0, 0, 0.14, 0.62, 0.14, '#c9c1ad')
    p.drum(0.25, 0.62, 0, 0.08, 0.004, 0.36, verdigris, 8)
    for (let i = 0; i < 5; i++) p.arch(-0.32 + i * 0.15, 0, 0.18, 0.13, 0.14, 0.02, '#a49c88')
  },
  'stadtmauer-tallinn': sculptors.Tallinn!,
  schwarzhaeupterhaus: (p) => {
    p.block(0, 0, 0, 0.5, 0.45, 0.4, red)
    const steps: [number, number][] = [
      [-0.25, 0],
      [0.25, 0],
      [0.25, 0.08],
      [0.18, 0.08],
      [0.18, 0.18],
      [0.1, 0.18],
      [0.1, 0.28],
      [-0.1, 0.28],
      [-0.1, 0.18],
      [-0.18, 0.18],
      [-0.18, 0.08],
      [-0.25, 0.08],
    ]
    p.profile(0, 0.45, 0.17, steps, 0.06, red)
    p.windowRow(0, 0.1, 0.205, 0.4, 4, 0.05, 0.1)
    p.windowRow(0, 0.28, 0.205, 0.4, 4, 0.05, 0.1)
    p.block(0, 0.45, -0.03, 0.5, 0.2, 0.34, dark)
  },
  'rigaer-dom': (p) => {
    p.block(0, 0, -0.1, 0.45, 0.32, 0.8, brick)
    p.gable(0, 0.32, -0.1, 0.45, 0.2, 0.8, verdigris, Math.PI / 2 - Math.PI / 2)
    p.block(0, 0, 0.35, 0.22, 0.6, 0.22, brick)
    p.drum(0, 0.6, 0.35, 0.12, 0.08, 0.12, verdigris, 8)
    p.drum(0, 0.72, 0.35, 0.06, 0.003, 0.35, verdigris, 8)
  },
  gediminas: (p) => {
    p.drum(0, 0, 0, 0.6, 0.45, 0.25, green, 10)
    p.drum(0, 0.25, 0, 0.18, 0.17, 0.55, brick, 8)
    p.windowRow(0, 0.6, 0.17, 0.2, 2, 0.04, 0.08)
    p.wire([0, 0.8, 0], [0, 1.05, 0], 0.006, iron)
    p.block(0.06, 0.96, 0, 0.12, 0.07, 0.005, '#f0c419')
  },
  'kathedrale-vilnius': (p) => {
    wing(p, 0, -0.05, 0.9, 0.36, 0.5, white, white)
    portico(p, 0, 0.28, 0.7, 0.5, 6, white)
    p.block(0.65, 0, 0.1, 0.18, 0.7, 0.18, white)
    p.drum(0.65, 0.7, 0.1, 0.07, 0.05, 0.1, white, 8)
  },
  sophienkathedrale: sculptors.Kyjiw!,
  hoehlenkloster: (p) => {
    for (const [x, h] of [
      [0, 0.25],
      [0, 0.45],
      [0, 0.62],
      [0, 0.78],
    ] as [number, number][])
      p.drum(x, h - 0.2 < 0 ? 0 : h - 0.2, 0, 0.22 - h * 0.15, 0.2 - h * 0.15, 0.2, white, 8)
    p.onion(0, 0.8, 0, 0.08, 0.2, gold)
    p.block(-0.4, 0, 0.1, 0.4, 0.3, 0.35, white)
    p.onion(-0.4, 0.3, 0.1, 0.1, 0.2, gold)
  },
  'nationalbibliothek-minsk': (p) => {
    p.block(0, 0, 0, 0.9, 0.18, 0.9, concrete)
    p.drum(0, 0.18, 0, 0.35, 0.42, 0.22, glass, 8)
    p.drum(0, 0.4, 0, 0.42, 0.42, 0.22, glass, 8)
    p.drum(0, 0.62, 0, 0.42, 0.33, 0.22, glass, 8)
  },
  'siegesplatz-minsk': (p) => {
    p.drum(0, 0, 0, 0.5, 0.5, 0.05, concrete, 24)
    p.drum(0, 0.05, 0, 0.12, 0.07, 1.2, '#c9bfa6', 4)
    p.wire([0, 1.25, 0], [0, 1.4, 0], 0.03, gold)
    p.block(0, 0.05, 0.15, 0.3, 0.06, 0.06, gold)
  },
  'kathedrale-chisinau': (p) => {
    p.block(0, 0, 0, 0.6, 0.32, 0.6, white)
    for (const yaw of [0, Math.PI / 2]) portico(p, 0, 0, 0.36, 0.4, 6, white, yaw)
    dome(p, 0, 0.32, 0, 0.17, '#6c8fb5', white)
    p.block(0, 0, 0.6, 0.16, 0.5, 0.16, white)
    p.drum(0, 0.5, 0.6, 0.06, 0.003, 0.18, '#6c8fb5', 8)
  },
  'triumphbogen-chisinau': (p) => {
    p.block(0, 0, 0, 0.6, 0.04, 0.6, stone)
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) column(p, sx * 0.18, sz * 0.18, 0.04, 0.03, 0.55)
    p.block(0, 0.59, 0, 0.5, 0.12, 0.5, white)
    p.block(0, 0.71, 0, 0.3, 0.06, 0.3, white)
    p.dome(0, 0.77, 0, 0.12, 0.08, verdigris)
  },
  kulturpalast: (p) => {
    p.block(0, 0, 0, 0.9, 0.25, 0.6, sand)
    p.block(0, 0.25, 0, 0.55, 0.3, 0.42, sand)
    p.block(0, 0.55, 0, 0.32, 0.4, 0.28, sand)
    p.block(0, 0.95, 0, 0.22, 0.14, 0.2, sand)
    p.drum(0, 1.09, 0, 0.09, 0.005, 0.32, sand, 4)
    for (const y of [0.4, 0.75]) p.windowRow(0, y, 0.21 - (y > 0.5 ? 0.07 : 0), 0.3, 4, 0.03, 0.08)
  },
  sigismundsaeule: (p) => {
    p.block(0, 0, 0, 0.45, 0.25, 0.45, '#b7a98f')
    p.drum(0, 0.25, 0, 0.06, 0.05, 0.85, '#9b8c7c', 12)
    p.block(0, 1.1, 0, 0.12, 0.06, 0.12, pale)
    p.drum(0, 1.16, 0, 0.04, 0.03, 0.17, iron, 8)
    p.wire([0, 1.3, 0], [0.12, 1.42, 0], 0.012, gold)
  },
  zytglogge: (p) => {
    p.block(0, 0, 0, 0.36, 0.75, 0.36, '#c7a682')
    p.arch(0, 0, 0.18, 0.32, 0.24, 0.04, '#b3916d')
    p.drum(0, 0.75, 0, 0.3, 0.003, 0.35, tile, 4)
    towerClock(p, 0, 0.5, 0.18, true)
    p.drum(0, 1.03, 0, 0.04, 0.03, 0.1, gold, 6)
  },
  bundeshaus: (p) => {
    wing(p, 0, 0, 1.3, 0.3, 0.4, '#b9a88c', verdigris)
    dome(p, 0, 0.36, 0, 0.2, verdigris, '#b9a88c')
    p.block(0, 0, 0.24, 0.4, 0.34, 0.1, '#b9a88c')
  },
  rijksmuseum: (p) => {
    wing(p, 0, 0, 1.3, 0.32, 0.42, brick, slate, 2)
    for (const x of [-0.15, 0.15]) {
      p.block(x, 0, 0.1, 0.15, 0.62, 0.15, brick)
      p.drum(x, 0.62, 0.1, 0.1, 0.003, 0.3, slate, 4)
    }
    p.gable(0, 0.36, 0, 1.3, 0.12, 0.42, slate)
  },
  'paleis-amsterdam': (p) => {
    wing(p, 0, 0, 1.2, 0.46, 0.5, '#d9cdb2', slate, 3)
    p.block(0, 0.46, 0.18, 0.32, 0.12, 0.1, '#d9cdb2')
    p.gable(0, 0.58, 0.18, 0.32, 0.1, 0.1, '#d9cdb2')
    p.drum(0, 0.5, -0.05, 0.08, 0.08, 0.2, '#d9cdb2', 8)
    p.dome(0, 0.7, -0.05, 0.08, 0.1, verdigris)
  },
  rundetaarn: (p) => {
    p.drum(0, 0, 0, 0.32, 0.32, 0.9, brick, 18)
    p.drum(0, 0.9, 0, 0.34, 0.34, 0.04, pale, 18)
    p.dome(0, 0.94, 0.08, 0.1, 0.1, steel)
    for (let i = 0; i < 3; i++) p.windowRow(0, 0.2 + i * 0.25, 0.32, 0.12, 1, 0.06, 0.1)
  },
  christiansborg: (p) => {
    wing(p, 0, 0, 1.2, 0.36, 0.45, '#cfc5b0', verdigris, 2)
    p.block(0, 0, 0.18, 0.2, 0.85, 0.2, '#cfc5b0')
    p.drum(0, 0.85, 0.18, 0.12, 0.003, 0.35, verdigris, 4)
    p.drum(0, 1.15, 0.18, 0.04, 0.03, 0.06, gold, 6)
  },
  akershus: (p) => {
    battlement(p, 0, 0.25, 1.2, 0.2, 0.2, '#8f8b84')
    p.block(0, 0, -0.1, 0.6, 0.4, 0.3, '#d6d0c3')
    p.gable(0, 0.4, -0.1, 0.6, 0.15, 0.3, verdigris)
    tower(p, -0.35, -0.1, 0.2, 0.55, '#d6d0c3', verdigris, 0.28)
    tower(p, 0.35, -0.1, 0.16, 0.5, '#d6d0c3', verdigris, 0.22)
  },
  'oper-oslo': (p) => {
    p.profile(0, 0, 0, [
      [-0.7, 0],
      [0.7, 0],
      [0.7, 0.28],
      [-0.2, 0.28],
      [-0.7, 0.04],
    ], 0.9, white)
    p.block(0.25, 0.28, -0.05, 0.35, 0.3, 0.35, '#d7d2c4')
    p.block(0.25, 0.08, 0.46, 0.8, 0.18, 0.02, glass)
    p.block(0, 0, 0, 1.6, 0.01, 1.2, blue)
  },
  stadshuset: (p) => {
    wing(p, -0.15, 0, 0.9, 0.36, 0.6, brick, verdigris, 2)
    p.block(0.4, 0, 0.1, 0.24, 1.0, 0.24, brick)
    p.drum(0.4, 1.0, 0.1, 0.1, 0.06, 0.12, verdigris, 8)
    for (let i = 0; i < 3; i++) p.drum(0.4 + (i - 1) * 0.05, 1.12, 0.1, 0.02, 0.01, 0.08, gold, 6)
  },
  'schloss-stockholm': (p) => {
    wing(p, 0, 0, 1.2, 0.42, 1.0, '#c9b68c', slate, 3)
    p.block(0, 0, 0, 0.7, 0.42, 0.55, green)
  },
  'dom-helsinki': sculptors.Helsinki!,
  suomenlinna: (p) => {
    p.block(0, 0, 0, 1.6, 0.01, 1.2, blue)
    p.profile(0, 0, 0, [
      [-0.6, 0],
      [0.6, 0],
      [0.5, 0.12],
      [-0.5, 0.12],
    ], 0.7, '#8a8577')
    p.block(-0.15, 0.12, -0.05, 0.4, 0.22, 0.3, pale)
    p.gable(-0.15, 0.34, -0.05, 0.4, 0.12, 0.3, tile)
    tower(p, 0.3, 0, 0.12, 0.38, pale, verdigris, 0.16)
  },
  'old-library': (p) => {
    wing(p, 0, 0, 1.3, 0.34, 0.38, '#bdb5a5', slate, 2)
    for (let i = 0; i < 8; i++) p.arch(-0.56 + i * 0.16, 0, 0.2, 0.14, 0.16, 0.02, '#a89f8f')
  },
  'custom-house': (p) => {
    wing(p, 0, 0, 1.3, 0.32, 0.4, white, verdigris, 2)
    portico(p, 0, 0.25, 0.38, 0.38, 4, white)
    p.drum(0, 0.36, 0, 0.1, 0.1, 0.18, white, 12)
    dome(p, 0, 0.54, 0, 0.1, verdigris, white)
    p.block(0, 0, 0.55, 1.5, 0.01, 0.3, blue)
  },
  'torre-belem': (p) => {
    p.block(0, 0, 0, 1.4, 0.01, 1.0, blue)
    p.block(0, 0, 0.2, 0.5, 0.2, 0.4, '#e2d6b8')
    p.block(0, 0, -0.15, 0.3, 0.7, 0.3, '#e2d6b8')
    for (const sx of [-1, 1]) p.drum(sx * 0.13, 0.7, -0.02, 0.04, 0.003, 0.08, '#e2d6b8', 8)
    p.block(0, 0.7, -0.15, 0.32, 0.06, 0.32, '#e2d6b8')
    p.windowRow(0, 0.45, 0.002, 0.2, 2, 0.04, 0.08)
  },
  jeronimos: (p) => {
    wing(p, 0.1, 0, 1.2, 0.32, 0.3, '#e2d6b8', slate, 2)
    p.block(-0.45, 0, 0.12, 0.2, 0.55, 0.2, '#e2d6b8')
    p.dome(-0.45, 0.55, 0.12, 0.1, 0.12, '#e2d6b8')
    for (let i = 0; i < 6; i++) p.arch(-0.25 + i * 0.13, 0, 0.16, 0.11, 0.18, 0.02, '#cdbf9e')
  },
  'palacio-real': (p) => {
    wing(p, 0, 0, 1.2, 0.4, 1.0, white, slate, 3)
    p.block(0, 0, 0, 0.6, 0.4, 0.5, sand)
    for (const x of [-0.6, 0.6]) p.block(x, 0, 0.45, 0.14, 0.5, 0.14, white)
  },
  prado: (p) => {
    wing(p, 0, 0, 1.4, 0.3, 0.35, '#cf9f7e', slate, 2)
    portico(p, 0, 0.25, 0.45, 0.32, 6, '#e4d8c1')
  },
  athenaeum: (p) => {
    p.drum(0, 0, -0.08, 0.35, 0.35, 0.42, white, 18)
    p.dome(0, 0.42, -0.08, 0.36, 0.3, '#56708b')
    p.drum(0, 0.72, -0.08, 0.05, 0.03, 0.08, gold, 6)
    portico(p, 0, 0.28, 0.6, 0.42, 6, white)
  },
  arcul: (p) => {
    p.block(0, 0, 0, 0.8, 0.02, 0.5, stone)
    p.arch(0, 0.02, 0, 0.7, 0.8, 0.35, '#d6ccb6')
    p.block(0, 0.82, 0, 0.72, 0.1, 0.37, '#d6ccb6')
  },
  kalemegdan: sculptors.Belgrad!,
  skupstina: (p) => {
    wing(p, 0, 0, 1.2, 0.3, 0.45, '#d9c6a0', verdigris, 2)
    portico(p, 0, 0.3, 0.4, 0.38, 6, '#d9c6a0')
    dome(p, 0, 0.42, 0, 0.2, verdigris, '#d9c6a0')
  },
  'kathedrale-zagreb': (p) => {
    p.block(0, 0, -0.15, 0.5, 0.36, 0.7, '#cbbf9f')
    p.gable(0, 0.36, -0.15, 0.5, 0.25, 0.7, tile, 0)
    for (const x of [-0.13, 0.13]) {
      p.block(x, 0, 0.3, 0.16, 0.8, 0.16, '#cbbf9f')
      p.drum(x, 0.8, 0.3, 0.1, 0.003, 0.45, '#cbbf9f', 8)
    }
  },
  markuskirche: (p) => {
    p.block(0, 0, 0, 0.5, 0.3, 0.7, pale)
    p.gable(0, 0.3, 0, 0.5, 0.28, 0.7, '#3b6fa8', Math.PI / 2 - Math.PI / 2)
    p.block(0, 0.3, 0, 0.36, 0.012, 0.3, red)
    p.block(0.08, 0.38, 0.2, 0.15, 0.08, 0.012, '#c8433a')
    p.block(0.22, 0, -0.3, 0.14, 0.62, 0.14, pale)
    p.drum(0.22, 0.62, -0.3, 0.1, 0.003, 0.25, '#7a3a30', 4)
  },
  'drei-bruecken': (p) => {
    p.block(0, 0, 0, 1.2, 0.01, 0.4, '#5c8a8f')
    for (const yaw of [-0.45, 0, 0.45]) p.block(0, 0.1, 0, 0.18, 0.04, 0.9, white, yaw)
    for (const yaw of [-0.45, 0, 0.45])
      for (const s of [-1, 1]) for (let i = -3; i <= 3; i++) p.drum(Math.sin(yaw) * i * 0.12 + s * Math.cos(yaw) * 0.08, 0.14, Math.cos(yaw) * i * 0.12 - s * Math.sin(yaw) * 0.08, 0.012, 0.012, 0.07, white, 6)
  },
  'rotes-rathaus': (p) => {
    wing(p, 0, 0, 1.2, 0.34, 0.6, '#b0573f', slate, 2)
    p.block(0, 0, 0.1, 0.24, 0.85, 0.24, '#b0573f')
    p.block(0, 0.85, 0.1, 0.27, 0.05, 0.27, pale)
    p.drum(0, 0.9, 0.1, 0.1, 0.08, 0.16, verdigris, 8)
    p.wire([0, 1.06, 0.1], [0, 1.2, 0.1], 0.006, iron)
    towerClock(p, 0, 0.7, 0.225, true)
  },
  'sainte-chapelle': (p) => {
    p.block(0, 0, 0, 0.36, 0.6, 0.9, '#d9c9a3')
    p.gable(0, 0.6, 0, 0.36, 0.3, 0.9, slate, Math.PI / 2 - Math.PI / 2)
    for (let i = 0; i < 4; i++) p.block(0.181, 0.12, -0.33 + i * 0.22, 0.01, 0.42, 0.12, '#4b5f9c')
    for (let i = 0; i < 4; i++) p.block(-0.181, 0.12, -0.33 + i * 0.22, 0.01, 0.42, 0.12, '#4b5f9c')
    spire(p, 0, 0.05, 0.75, 0.05, 0.55, '#d9c9a3', gold)
    for (const x of [-0.17, 0.17]) p.drum(x, 0.6, 0.45, 0.03, 0.003, 0.25, '#d9c9a3', 6)
  },
  riesenrad: (p) => {
    p.block(0, 0, 0, 0.9, 0.04, 0.4, concrete)
    const c: [number, number, number] = [0, 0.62, 0]
    const r = 0.5
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2,
        b = ((i + 1) / 16) * Math.PI * 2
      p.wire([Math.cos(a) * r, c[1] + Math.sin(a) * r, 0], [Math.cos(b) * r, c[1] + Math.sin(b) * r, 0], 0.012, red)
      if (i % 2 === 0) {
        p.wire(c, [Math.cos(a) * r, c[1] + Math.sin(a) * r, 0], 0.005, iron)
        p.block(Math.cos(a) * r, c[1] + Math.sin(a) * r - 0.07, 0, 0.09, 0.06, 0.07, red)
      }
    }
    p.wire([-0.25, 0.04, 0], c, 0.018, iron)
    p.wire([0.25, 0.04, 0], c, 0.018, iron)
  },
  'burg-ljubljana': (p) => {
    p.drum(0, 0, 0, 0.7, 0.4, 0.35, green, 10)
    battlement(p, 0, 0.05, 0.6, 0.35, 0.2, pale)
    p.block(0.2, 0.35, 0, 0.14, 0.4, 0.14, pale)
    p.block(0.2, 0.75, 0, 0.16, 0.05, 0.16, pale)
    p.wire([0.2, 0.8, 0], [0.2, 0.95, 0], 0.005, iron)
    p.block(0.25, 0.9, 0, 0.1, 0.05, 0.005, '#3b6fa8')
  },
}

export function hasLandmarkModel(id: string) {
  return !!models[id]
}
/** Miniatur einer Sehenswürdigkeit. Größe nach Kategorie (klein/bedeutend/Wahrzeichen). */
export function landmarkModel(id: string): THREE.Group {
  const build = models[id]
  if (!build) throw new Error('Kein Modell für ' + id)
  const g = toy('Sehenswürdigkeit ' + id, build)
  const l = landmarkById(id)
  const k = l?.size === 'wahrzeichen' ? 1.25 : l?.size === 'bedeutend' ? 1.05 : 0.88
  g.scale.setScalar(k)
  return g
}

// ------------------------------------------------------------------ Siedlungen
/** Siedlungsmodell in Spielerfarbe: Stufe 1 Siedlung, 2 Stadt, 3 Metropole. */
export function settlementModel(level: number, color: string, damaged = false): THREE.Group {
  return toy(`Siedlung ${level} ${color} ${damaged}`, (p) => {
    p.drum(0, 0, 0, 0.5, 0.5, 0.06, color, 6)
    p.drum(0, 0.06, 0, 0.46, 0.46, 0.02, pale, 6)
    const roof = damaged ? dark : color
    p.cottage(-0.14, 0.08, 0.2, 0.18, 0.2, stone, roof)
    p.cottage(0.15, 0.12, 0.18, 0.15, 0.18, pale, roof)
    if (level >= 2) {
      p.block(0.05, 0.08, -0.15, 0.26, 0.34, 0.2, stone)
      p.gable(0.05, 0.42, -0.15, 0.27, 0.1, 0.21, roof)
      spire(p, -0.2, -0.15, 0.08, 0.06, 0.48, stone, roof)
    }
    if (level >= 3) {
      p.block(0.25, 0.08, -0.05, 0.16, 0.6, 0.16, pale)
      p.dome(0.25, 0.68, -0.05, 0.08, 0.09, roof)
      p.block(-0.05, 0.08, 0.25, 0.3, 0.24, 0.14, stone)
      p.windowRow(-0.05, 0.16, 0.321, 0.26, 4, 0.03, 0.05)
    }
    p.wire([0.34, 0.08, 0.2], [0.34, 0.48, 0.2], 0.01, iron)
    p.block(0.4, 0.38, 0.2, 0.12, 0.09, 0.01, color)
    if (damaged) for (let i = 0; i < 4; i++) p.block(-0.2 + i * 0.12, 0.08, 0.33, 0.06, 0.04, 0.05, dark, i)
  })
}
export function factoryModel(color: string): THREE.Group {
  return toy('Industrieanlage ' + color, (p) => {
    p.block(0, 0, 0, 0.7, 0.04, 0.5, concrete)
    p.block(0, 0.04, 0, 0.6, 0.22, 0.36, brick)
    for (let i = 0; i < 3; i++) p.gable(-0.2 + i * 0.2, 0.26, 0, 0.2, 0.1, 0.36, color, 0)
    p.drum(0.22, 0.04, -0.12, 0.05, 0.04, 0.55, brick, 10)
    p.drum(0.22, 0.59, -0.12, 0.05, 0.05, 0.03, dark, 10)
  })
}
export function instituteModel(color: string): THREE.Group {
  return toy('Institut ' + color, (p) => {
    p.block(0, 0, 0, 0.6, 0.04, 0.5, pale)
    p.block(0, 0.04, -0.04, 0.5, 0.22, 0.3, stone)
    portico(p, 0, 0.14, 0.3, 0.26, 4, color)
    p.drum(0, 0.26, -0.04, 0.09, 0.09, 0.05, pale, 12)
    p.dome(0, 0.31, -0.04, 0.09, 0.09, color)
  })
}
/** Fähnchen für Straßenbesitz. */
export function flagModel(color: string): THREE.Group {
  return toy('Fahne ' + color, (p) => {
    p.wire([0, 0, 0], [0, 0.6, 0], 0.012, iron)
    p.block(0.11, 0.42, 0, 0.22, 0.16, 0.01, color)
    p.drum(0, 0, 0, 0.05, 0.05, 0.02, dark)
  })
}
/** Alle Kennungen mit Modell (für Tests). */
export const modelIds = () => Object.keys(models)
