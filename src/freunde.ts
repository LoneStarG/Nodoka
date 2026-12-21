// Freunde, Posteingang und Freigaben über Supabase (siehe supabase/freunde.sql).
//
// Alles läuft über Funktionen auf dem Server, die jedes Mal prüfen, ob ihr
// befreundet seid und was freigegeben ist. Freigegebene Daten werden nicht
// kopiert, sondern beim Ansehen frisch gelesen.
import { useEffect, useSyncExternalStore } from 'react'
import { angemeldeterClient, useSync } from './sync'

export interface MeinProfil {
  benutzername: string | null
  freundescode: string
}

export interface Freigabe {
  gewicht: boolean
  verlauf: boolean
  tagebuch: boolean
}

export const KEINE_FREIGABE: Freigabe = { gewicht: false, verlauf: false, tagebuch: false }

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
  inhalt: { name?: string; code?: string; neu?: (keyof Freigabe)[] }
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
  sport?: { datum: string; name: string; details: string; kcal: number }[]
  ziel?: number | null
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
  if (!sb) return { ok: false, fehler: 'Bitte melde dich zuerst unter „Mehr“ → „Konto“ an.' }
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
export const freigabeSetzen = (id: string, f: Freigabe) =>
  rufen<null>('freigabe_setzen', { freund_id: id, gewicht_an: f.gewicht, verlauf_an: f.verlauf, tagebuch_an: f.tagebuch })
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
// Zähler für ungelesene Mitteilungen (Badge am Reiter „Mehr“)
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

/** Freundescode lesbar: ABCD-EFGH */
export function codeAnzeige(code: string): string {
  return code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code
}
