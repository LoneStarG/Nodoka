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
}

export interface Daten {
  version: 1
  lebensmittel: Lebensmittel[]
  eintraege: Eintrag[]
  /** Gewicht in kg je Tag (JJJJ-MM-TT) */
  gewichte: Record<string, number>
  einstellungen: Einstellungen
}
