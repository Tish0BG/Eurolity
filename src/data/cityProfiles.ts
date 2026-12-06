/**
 * Spezialisierung der 31 Hauptstädte (Regelversion 3).
 * Jede Siedlung bringt 1 Kapital, 1 Industrie und 1 Wissen; dazu kommt ein Bonus in ihrer Spezialisierung.
 * Die Zuordnung ist eine spielerische Vereinfachung nach dem wirtschaftlichen und kulturellen Profil
 * der Stadt beziehungsweise ihres Landes. Sie ist keine Statistik.
 */
import type { Res } from '../core/balance'

export type Spec = Exclude<Res, 'D'>
export interface CityProfile {
  spec: Spec
  /** Bonus der Spezialisierung auf Stufe 1 (Stufe 2: +1) */
  bonus: 1 | 2
  /** Kurze Begründung für die Stadtkarte */
  reason: string
}

export const cityProfiles: Record<string, CityProfile> = {
  // Kapital: Finanzplätze, Häfen, Handel
  London: { spec: 'K', bonus: 2, reason: 'Internationaler Finanzplatz' },
  Amsterdam: { spec: 'K', bonus: 1, reason: 'Handels- und Hafenstadt' },
  Dublin: { spec: 'K', bonus: 1, reason: 'Finanz- und Dienstleistungszentrum' },
  Lissabon: { spec: 'K', bonus: 1, reason: 'Hafen am Atlantik' },
  Kopenhagen: { spec: 'K', bonus: 1, reason: 'Hafen und Handel an der Ostsee' },
  Riga: { spec: 'K', bonus: 1, reason: 'Hafen- und Handelsstadt' },
  Madrid: { spec: 'K', bonus: 1, reason: 'Wirtschaftszentrum Spaniens' },
  Athen: { spec: 'K', bonus: 1, reason: 'Schifffahrt und Handel' },
  Oslo: { spec: 'K', bonus: 1, reason: 'Schifffahrt und Energiehandel' },
  'Chișinău': { spec: 'K', bonus: 1, reason: 'Agrarhandel und Weinbau' },
  // Industrie
  Berlin: { spec: 'I', bonus: 2, reason: 'Hauptstadt eines großen Industrielandes' },
  Moskau: { spec: 'I', bonus: 2, reason: 'Großer Industrie- und Rohstoffstandort' },
  Prag: { spec: 'I', bonus: 1, reason: 'Maschinen- und Fahrzeugbau' },
  Warschau: { spec: 'I', bonus: 1, reason: 'Wachsender Industriestandort' },
  Budapest: { spec: 'I', bonus: 1, reason: 'Industrie an der Donau' },
  Bukarest: { spec: 'I', bonus: 1, reason: 'Industrie- und Verkehrszentrum' },
  Belgrad: { spec: 'I', bonus: 1, reason: 'Industrie an Donau und Save' },
  Minsk: { spec: 'I', bonus: 1, reason: 'Fahrzeug- und Maschinenbau' },
  Kyjiw: { spec: 'I', bonus: 1, reason: 'Industrie- und Verkehrsknoten' },
  Stockholm: { spec: 'I', bonus: 1, reason: 'Technik und Industrie' },
  Ljubljana: { spec: 'I', bonus: 1, reason: 'Holz und Industrie am Alpenrand' },
  // Wissen: Universitäten, Kultur, Institutionen
  Paris: { spec: 'W', bonus: 2, reason: 'Universitäten, Museen und Forschung' },
  Rom: { spec: 'W', bonus: 2, reason: 'Antike, Kunst und Kultur' },
  Wien: { spec: 'W', bonus: 1, reason: 'Musik, Kultur und Universitäten' },
  'Brüssel': { spec: 'W', bonus: 1, reason: 'Sitz europäischer Institutionen' },
  Bern: { spec: 'W', bonus: 1, reason: 'Bundesstadt und Verwaltung' },
  Helsinki: { spec: 'W', bonus: 1, reason: 'Bildung und Technik' },
  Tallinn: { spec: 'W', bonus: 1, reason: 'Digitale Verwaltung' },
  Vilnius: { spec: 'W', bonus: 1, reason: 'Universitätsstadt' },
  Sofia: { spec: 'W', bonus: 1, reason: 'Universitäts- und Verwaltungszentrum' },
  Zagreb: { spec: 'W', bonus: 1, reason: 'Universitäts- und Kulturstadt' },
}

export const profileOf = (city: string): CityProfile => cityProfiles[city] ?? { spec: 'K', bonus: 1, reason: '' }
