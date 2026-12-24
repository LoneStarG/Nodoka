import type { Profil, Radtyp, SportArt } from './energie'
import type { GesundheitsProfil, NId } from './naehrstoffe'
import type { EigenesZiel } from './ziel'
import type { ZielAbschnitt } from './zielzeit'

/** id einer Mahlzeit: eine der Vorgaben unten oder eine selbst angelegte */
export type Mahlzeit = string

/** Selbst angelegte Mahlzeit oder geänderte Vorgabe (siehe mahlzeiten.ts) */
export interface MahlzeitDef {
  id: Mahlzeit
  name: string
  /** Platz in der Reihenfolge */
  pos: number
  /** Gelöscht ab diesem Tag (JJJJ-MM-TT); frühere Tage zeigen die Mahlzeit weiter */
  weg?: string
}

/** Vorgaben */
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
  /** Lebensmittel, aus dem die Zutat stammt (für Mikronährstoffe; fehlt bei älteren Rezepten) */
  lmId?: string
  /** So wurde die Menge eingegeben, z. B. 2 × „Scheibe" (fehlt bei älteren Rezepten) */
  einheit?: string
  anzahl?: number
}

/**
 * Herkunft eines Nährstoffwerts: n = nachgetragen, e = Etikett/Hersteller,
 * o = Open-Food-Facts-Schätzung (siehe docs/naehrstoffe.md, Abschnitt 8)
 */
export type MikroHerkunft = 'n' | 'e' | 'o'

/** Vitamine, Mineralstoffe usw. pro 100 g/ml mit Herkunft */
export type Mikro = Partial<Record<NId, [wert: number, herkunft: MikroHerkunft]>>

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
  /** Vitamine, Mineralstoffe usw. (fehlt bei älteren Daten) */
  mikro?: Mikro
  /** Kategorien bei Open Food Facts, z. B. „en:rolled-oats" (für die Zuordnung zu BLS) */
  kategorien?: string[]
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
  /** Gegessene Menge in g/ml (fehlt bei älteren Einträgen) */
  gramm?: number
  lmId?: string
  einheit?: string
  anzahl?: number
  zeit: number
}

/** Ein Teil einer Favoriten-Gruppe: so wie er eingetragen würde (ohne Tag und Mahlzeit) */
export type GruppenTeil = Omit<Eintrag, 'id' | 'datum' | 'mahlzeit' | 'zeit'> & {
  /** Grundeinheit des Lebensmittels (für den Mengen-Text beim Ändern der Anzahl) */
  basis?: 'g' | 'ml'
}

/** Favorit: mehrere Lebensmittel, die oft zusammen gegessen werden (z. B. „Mein Frühstück") */
export interface Gruppe {
  id: string
  name: string
  /** Mahlzeit, aus der die Gruppe gespeichert wurde */
  mahlzeit?: Mahlzeit
  teile: GruppenTeil[]
  genutzt: number
  zuletzt: number
}

export interface Einstellungen {
  /** Tagesziel von heute; für einen bestimmten Tag gilt zielAm() aus zielzeit.ts */
  ziel: number
  /** Angaben aus dem Bedarfsrechner (fehlt in älteren Daten) */
  profil?: Profil
  /** Freiwillige Angaben für den Gesundheits-Tab */
  gesundheit?: GesundheitsProfil
  /** Selbst angelegte Ziele (fehlt in älteren Daten) */
  ziele?: EigenesZiel[]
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

/** Was bei einer Sporteinheit gemacht wurde, ohne Tag, Gewicht und kcal */
export type SportEinheit = Omit<SportEintrag, 'id' | 'datum' | 'zeit' | 'kg' | 'kcal' | 'kcalGesamt' | 'details'>

/** Favorit: wiederkehrende Sporteinheit. Die kcal werden beim Eintragen mit dem aktuellen Gewicht gerechnet. */
export interface SportFavorit extends SportEinheit {
  id: string
  /** Gewicht beim Speichern, falls im Tagebuch und Profil keins steht */
  kg?: number
  genutzt: number
  zuletzt: number
}

export interface Daten {
  version: 1
  lebensmittel: Lebensmittel[]
  eintraege: Eintrag[]
  /** Gewicht in kg je Tag (JJJJ-MM-TT) */
  gewichte: Record<string, number>
  /** Schritte je Tag (JJJJ-MM-TT), kommen über den Server vom Handy (fehlt in älteren Daten) */
  schritte: Record<string, number>
  einstellungen: Einstellungen
  /** Sport-Einträge (fehlt in Sicherungen vor Dezember 2026) */
  sport: SportEintrag[]
  /** Favoriten-Gruppen (fehlt in Sicherungen vor Dezember 2026) */
  gruppen: Gruppe[]
  /** Sport-Favoriten (fehlt in älteren Sicherungen) */
  sportFavoriten: SportFavorit[]
  /** Eigene und geänderte Mahlzeiten; leer = nur die Vorgaben (fehlt in älteren Sicherungen) */
  mahlzeiten: MahlzeitDef[]
  /** Tagesziel nach Zeitabschnitten; leer = einstellungen.ziel gilt für alle Tage (fehlt in älteren Daten) */
  zielAbschnitte: ZielAbschnitt[]
}
