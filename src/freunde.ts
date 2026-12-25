// Freunde, Posteingang und Freigaben über Supabase (siehe supabase/freunde.sql).
//
// Alles läuft über Funktionen auf dem Server, die jedes Mal prüfen, ob ihr
// befreundet seid und was freigegeben ist. Freigegebene Daten werden nicht
// kopiert, sondern beim Ansehen frisch gelesen.
import { useEffect, useSyncExternalStore } from 'react'
import type { NId, Status } from './naehrstoffe'
import { angemeldeterClient, useSync } from './sync'
import type { Einheit, GruppenTeil, SportEinheit, Zutat } from './types'

export interface MeinProfil {
  benutzername: string | null
  freundescode: string
}

/** Alles, was man einem Freund einzeln freigeben kann (wie freigabe_arten() in supabase/freunde.sql) */
export type FreigabeArt =
  | 'gewicht'
  | 'verlauf'
  | 'koerper'
  | 'ziele'
  | 'kalorien'
  | 'naehrwerte'
  | 'wochendepot'
  | 'tagebuch'
  | 'rezepte'
  | 'favoriten'
  | 'sport'
  | 'schritte'
  | 'gesundheit'

/** Fehlt eine Art (ältere Datenbank), ist sie aus */
export type Freigabe = Partial<Record<FreigabeArt, boolean>>

/** info ergänzt den Satz „… sieht dann:“ */
export const FREIGABE_GRUPPEN: { name: string; arten: { id: FreigabeArt; name: string; info: string }[] }[] = [
  {
    name: 'Körper und Ziele',
    arten: [
      { id: 'gewicht', name: 'Aktuelles Gewicht', info: 'dein letztes eingetragenes Gewicht in kg' },
      {
        id: 'verlauf',
        name: 'Abnahme-Verlauf',
        info: 'wie sich dein Gewicht verändert. Ohne „Aktuelles Gewicht“ nur die Veränderung, z.\u00a0B. −2,3\u00a0kg',
      },
      { id: 'koerper', name: 'Körperdaten', info: 'Geschlecht, Alter, Größe und Körperfett, falls angegeben' },
      { id: 'ziele', name: 'Ziele', info: 'dein Tagesziel, das geplante Tempo und dein Zielgewicht' },
    ],
  },
  {
    name: 'Essen',
    arten: [
      { id: 'kalorien', name: 'Kalorien-Statistik', info: 'kcal pro Tag und dein Tagesziel, aber nicht, was du gegessen hast' },
      { id: 'wochendepot', name: 'Wochendepot', info: 'wie viele kcal gerade in deinem Wochendepot sind' },
      { id: 'naehrwerte', name: 'Nährwerte', info: 'Eiweiß, Fett und Kohlenhydrate pro Tag' },
      { id: 'tagebuch', name: 'Tagebuch', info: 'was du in den letzten 31 Tagen gegessen hast, mit kcal und Tagesziel' },
      { id: 'rezepte', name: 'Rezepte', info: 'deine Rezepte mit Zutaten, zum Übernehmen' },
      { id: 'favoriten', name: 'Favoriten', info: 'deine Favoriten-Gruppen und Sport-Favoriten, zum Übernehmen' },
    ],
  },
  {
    name: 'Bewegung und Gesundheit',
    arten: [
      { id: 'sport', name: 'Sport', info: 'deine Sporteinheiten der letzten 31 Tage' },
      { id: 'schritte', name: 'Schritte', info: 'wie viele Schritte du pro Tag gegangen bist' },
      {
        id: 'gesundheit',
        name: 'Gesundheits-Auswertung',
        info: 'wie gut du mit Vitaminen und Mineralstoffen versorgt bist, in Prozent. Deine Angaben dazu (z.\u00a0B. Schwangerschaft oder Präparate) werden nicht mitgeschickt',
      },
    ],
  },
]

export const FREIGABEN = FREIGABE_GRUPPEN.flatMap((g) => g.arten)

/** Namen der eingeschalteten Freigaben */
export function freigabeNamen(f: Freigabe | null): string[] {
  return FREIGABEN.filter((x) => f?.[x.id]).map((x) => x.name)
}

export interface Freund {
  id: string
  benutzername: string | null
  status: 'freund' | 'eingehend' | 'ausgehend'
  seit: string
  /** Was ich diesem Freund zeige */
  ich_teile: Freigabe | null
  /** Was dieser Freund mir zeigt */
  ich_sehe: Freigabe | null
}

export type MitteilungArt = 'anfrage' | 'angenommen' | 'rezept' | 'freigabe'

export interface Mitteilung {
  id: string
  von: string | null
  von_name: string | null
  art: MitteilungArt
  inhalt: { name?: string; code?: string; neu?: string[] }
  gelesen: boolean
  erstellt: string
}

export interface FreundDaten {
  gewicht?: { datum: string; kg: number } | null
  /** [Datum, kg] – bei verlauf_relativ kg seit dem ersten Wert */
  verlauf?: [string, number][]
  verlauf_relativ?: boolean
  tagebuch?: {
    datum: string
    mahlzeit: string
    name: string
    menge: string
    kcal: number
    e?: number | null
    f?: number | null
    kh?: number | null
    zeit?: number | null
  }[]
  /** Eigene und umbenannte Mahlzeiten im Tagebuch; die Vorgaben fehlen */
  mahlzeiten?: { id: string; name: string; pos: number | null }[]
  sport?: { datum: string; name: string; details: string; kcal: number; minuten?: number | null; km?: number | null }[]
  /** [Datum, Schritte] */
  schritte?: [string, number][]
  /** Tagesziel in kcal */
  ziel?: number | null
  /** [erster Tag, kcal]: Tagesziel je Zeitabschnitt; fehlt, solange der Server die alte freunde.sql hat */
  ziel_verlauf?: [string, number | null][]
  /** plan: kcal pro Tag, negativ = Abnehmen */
  ziele?: { plan: number | null; zielgewicht: number | null }
  koerper?: { geschlecht: string | null; alter: number | null; groesse: number | null; kfa: number | null }
  /** [Datum, kcal] */
  kalorien?: [string, number | null][]
  /** kcal im Wochendepot; 0 = gerade keins (nichts übrig oder Woche nicht voll ausgefüllt) */
  wochendepot?: number
  /** [Datum, Eiweiß, Fett, Kohlenhydrate] in g */
  naehrwerte?: [string, number, number, number][]
  rezepte?: { name: string; portionen: number | null; einheiten: Einheit[] | null; zutaten: Zutat[] | null }[]
  favoriten?: { name: string; mahlzeit: string | null; teile: GruppenTeil[] | null }[]
  sport_favoriten?: (SportEinheit & { name: string })[]
  /** null = die App der anderen Person hat noch keine Auswertung geschickt */
  gesundheit?: (GesundheitsBericht & { stand: string }) | null
}

/** Gesundheits-Auswertung, wie Freunde sie sehen: nur Prozent vom Referenzwert */
export interface GesundheitsBericht {
  /** Gut erfasste Tage in den letzten 7 Tagen */
  tage: number
  werte: { id: NId; status: Status; prozent: number }[]
}

/** Ergebnis: Daten oder Fehlertext */
type Antwort<T> = { ok: true; wert: T } | { ok: false; fehler: string }

function text(e: unknown): string {
  const m = e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : String(e)
  if (/failed to fetch|network|load failed/i.test(m)) return 'Keine Verbindung zum Server.'
  if (/could not find the function|schema cache/i.test(m))
    return 'Die Freunde-Funktion ist auf dem Server noch nicht eingerichtet.'
  return m
}

async function rufen<T>(fn: string, args?: Record<string, unknown>): Promise<Antwort<T>> {
  const sb = await angemeldeterClient()
  if (!sb) return { ok: false, fehler: 'Bitte melde dich zuerst im Reiter „Konto“ an.' }
  try {
    const { data, error } = await sb.rpc(fn, args)
    if (error) return { ok: false, fehler: text(error) }
    return { ok: true, wert: data as T }
  } catch (e) {
    return { ok: false, fehler: text(e) }
  }
}

export const meinProfil = () => rufen<MeinProfil>('mein_profil')
export const benutzernameSetzen = (name: string) => rufen<MeinProfil>('benutzername_setzen', { name })
export const freundAnfragen = (suche: string) => rufen<'angefragt' | 'freunde'>('freund_anfragen', { suche })
export const freundAnnehmen = (id: string) => nachher(rufen<null>('freund_annehmen', { freund_id: id }))
export const freundEntfernen = (id: string) => nachher(rufen<null>('freund_entfernen', { freund_id: id }))
export const freundeListe = () => rufen<Freund[]>('freunde_liste')
/** Nur diese Arten umschalten, alle anderen bleiben */
export const freigabenSchalten = (id: string, teile: FreigabeArt[], an: boolean) =>
  rufen<null>('freigaben_schalten', { freund_id: id, teile, an })
export const berichtNoetig = () => rufen<boolean>('bericht_noetig')
export const berichtSetzen = (neu: GesundheitsBericht | null) => rufen<null>('bericht_setzen', { neu })
export const freundDaten = (id: string, tage: number) => rufen<FreundDaten>('freund_daten', { freund_id: id, tage })
export const rezeptSenden = (an: string, name: string, code: string) =>
  rufen<null>('rezept_senden', { an_id: an, name, code })
export const posteingang = () => rufen<Mitteilung[]>('posteingang')
export const gelesen = (ids: string[] | null) => nachher(rufen<null>('mitteilungen_gelesen', { ids }))

export async function mitteilungLoeschen(id: string): Promise<Antwort<null>> {
  const sb = await angemeldeterClient()
  if (!sb) return { ok: false, fehler: 'Nicht angemeldet.' }
  const { error } = await sb.from('mitteilungen').delete().eq('id', id)
  zaehlerHolen()
  return error ? { ok: false, fehler: text(error) } : { ok: true, wert: null }
}

/** Nach Aktionen, die Ungelesenes ändern, den Zähler neu holen */
async function nachher<T>(p: Promise<Antwort<T>>): Promise<Antwort<T>> {
  const r = await p
  zaehlerHolen()
  return r
}

// ---------------------------------------------------------------------------
// Zähler für ungelesene Mitteilungen (Badge am Reiter „Konto“)
// ---------------------------------------------------------------------------

let zaehler = 0
const hoerer = new Set<() => void>()
let holt = false

export async function zaehlerHolen() {
  if (holt) return
  holt = true
  try {
    const r = await rufen<number>('ungelesen')
    const neu = r.ok ? Number(r.wert) || 0 : 0
    if (neu !== zaehler) {
      zaehler = neu
      hoerer.forEach((h) => h())
    }
  } finally {
    holt = false
  }
}

let gestartet = false
function starten() {
  if (gestartet) return
  gestartet = true
  void zaehlerHolen()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void zaehlerHolen()
  })
  // Solange die App offen ist, jede Minute nachsehen (eine kleine Abfrage)
  setInterval(() => {
    if (document.visibilityState === 'visible') void zaehlerHolen()
  }, 60 * 1000)
}

/** Anzahl ungelesener Mitteilungen (0 ohne Konto) */
export function useUngelesen(): number {
  const konto = useSync().konto
  const n = useSyncExternalStore(
    (h) => {
      hoerer.add(h)
      return () => hoerer.delete(h)
    },
    () => zaehler,
  )
  useEffect(() => {
    if (!konto) return
    starten()
    void zaehlerHolen()
  }, [konto])
  return konto ? n : 0
}

/** Anzeigename; ohne Konto gibt es keinen mehr */
export function freundName(n: string | null | undefined): string {
  return n ?? 'Gelöschtes Konto'
}

/** Freundescode lesbar: ABCD-EFGH */
export function codeAnzeige(code: string): string {
  return code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code
}
