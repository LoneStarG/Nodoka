import type { Profil, Radtyp, SportArt } from './energie'

export type Mahlzeit = 'frueh' | 'mittag' | 'abend' | 'snack'

export const MAHLZEITEN: { id: Mahlzeit; name: string }[] = [
  { id: 'frueh', name: 'Frühstück' },
  { id: 'mittag', name: 'Mittagessen' },
  { id: 'abend', name: 'Abendessen' },
  { id: 'snack', name: 'Snacks' },
]

/** Eigene Einheit, z. B. „Scheibe" = 12 g */
export interface Einheit {
  name: string
  gramm: number
}

export interface Zutat {
  name: string
  gramm: number
  kcal100: number
  e100?: number
  f100?: number
  kh100?: number
}

export interface Lebensmittel {
  id: string
  name: string
  marke?: string
  barcode?: string
  /** Grundeinheit: Gramm oder Milliliter */
  basis: 'g' | 'ml'
  kcal100: number
  e100?: number
  f100?: number
  kh100?: number
  einheiten: Einheit[]
  quelle: 'scan' | 'eigen' | 'liste' | 'rezept' | 'schnell'
  /** Nur pro Portion bekannt (Schnelleintrag) – keine Gramm-Eingabe */
  nurPortion?: boolean
  /** kcal wurden pro Portion (erste Einheit) angegeben – Bearbeiten zeigt es so an */
  proPortion?: boolean
  rezept?: { portionen: number; zutaten: Zutat[] }
  genutzt: number
  zuletzt: number
  letzteMenge?: { einheit: string; anzahl: number }
}

export interface Eintrag {
  id: string
  /** JJJJ-MM-TT */
  datum: string
  mahlzeit: Mahlzeit
  name: string
  /** Anzeige, z. B. „3 Scheiben (36 g)" */
  menge: string
  kcal: number
  e?: number
  f?: number
  kh?: number
  lmId?: string
  einheit?: string
  anzahl?: number
  zeit: number
}

export interface Einstellungen {
  ziel: number
  /** Angaben aus dem Bedarfsrechner (fehlt in älteren Daten) */
  profil?: Profil
}

/** Sport an einem Tag. kcal (zusätzlicher Verbrauch) erhöht das Tagesziel. */
export interface SportEintrag {
  id: string
  /** JJJJ-MM-TT */
  datum: string
  art: SportArt
  name: string
  minuten: number
  km?: number
  hm?: number
  watt?: number
  stufe?: number
  rad?: Radtyp
  puls?: number
  uhrKcal?: number
  /** Gewicht, mit dem gerechnet wurde */
  kg: number
  /** Zusätzlich zum Alltag verbraucht (erhöht das Tagesziel) */
  kcal: number
  /** Gesamtverbrauch in der Zeit inkl. Ruheumsatz */
  kcalGesamt: number
  /** Anzeige, z. B. „6 km in 35 min · 10,3 km/h" */
  details: string
  zeit: number
}

export interface Daten {
  version: 1
  lebensmittel: Lebensmittel[]
  eintraege: Eintrag[]
  /** Gewicht in kg je Tag (JJJJ-MM-TT) */
  gewichte: Record<string, number>
  einstellungen: Einstellungen
  /** Sport-Einträge (fehlt in Sicherungen vor Dezember 2026) */
  sport: SportEintrag[]
}
