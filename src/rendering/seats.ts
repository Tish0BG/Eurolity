/**
 * Sitzordnung der anderen Delegationen am Tisch (rein geometrisch, ohne Three.js – testbar).
 * Die Plätze liegen an den drei oberen Kanten des Brettsechsecks (Nordwest, Nord, Nordost),
 * immer mittig auf einer Kante oder paarweise auf ihr verteilt – nie an einer Ecke, wo der
 * Rahmen am weitesten nach außen ragt. Blickrichtung: zur Brettmitte (senkrecht zur Kante).
 *
 * Koordinaten: x nach Osten, z nach Süden (Kamera der eigenen Delegation steht im Süden).
 */
export interface SeatPose {
  x: number
  z: number
  /** Drehung um die Hochachse; 0 = Blick nach Süden (+z) */
  yaw: number
  scale: number
}

/** Halbe Tiefe des Aufstellers zur Brettseite hin (lokal, vor Skalierung): Fuß, Leuchtring, Schatten */
export const SEAT_INWARD = 3.2
/** Halbe Breite des Aufstellers (lokal, vor Skalierung) */
export const SEAT_HALF_WIDTH = 4.4

/** Belegung der Kanten NW, N, NO je nach Zahl der Gegner */
const LAYOUT: Record<number, [number[], number[], number[]]> = {
  1: [[], [0.5], []],
  2: [[0.5], [], [0.5]],
  3: [[0.5], [0.5], [0.5]],
  4: [[0.5], [0.3, 0.7], [0.5]],
  5: [[0.32, 0.72], [0.5], [0.28, 0.68]],
}

/**
 * @param n Zahl der anderen Delegationen (1–5)
 * @param frameOuter Außenradius des Rahmens (Ecke)
 * @param gap Abstand zwischen Rahmenkante und Aufsteller
 */
export function seatLayout(n: number, frameOuter: number, gap = 1.2): SeatPose[] {
  const scale = n <= 3 ? 1.35 : n === 4 ? 1.22 : 1.08
  const ecke = (deg: number) => {
    const a = (deg * Math.PI) / 180
    // Ecken auf der x-Achse; „oben“ (Norden) ist -z
    return { x: Math.cos(a) * frameOuter, z: -Math.sin(a) * frameOuter }
  }
  const corners = [ecke(180), ecke(120), ecke(60), ecke(0)]
  const apo = (frameOuter * Math.sqrt(3)) / 2
  const dist = apo + gap + SEAT_INWARD * scale
  const out: SeatPose[] = []
  const spec = LAYOUT[Math.max(1, Math.min(5, n))]
  spec.forEach((fracs, e) => {
    const a = corners[e],
      b = corners[e + 1]
    const mx = (a.x + b.x) / 2,
      mz = (a.z + b.z) / 2
    const len = Math.hypot(mx, mz)
    const nx = mx / len,
      nz = mz / len
    for (const f of fracs) {
      // Punkt auf der Kante, dann senkrecht nach außen
      const px = a.x + (b.x - a.x) * f,
        pz = a.z + (b.z - a.z) * f
      const k = dist - apo
      out.push({ x: px + nx * k, z: pz + nz * k, yaw: Math.atan2(-nx, -nz), scale })
    }
  })
  return out.slice(0, n)
}
