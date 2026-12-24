// Verbindung, über die das Handy Schritte schickt (siehe supabase/2026-12-schritte.sql).
//
// Eine Web-App darf Apple Health und Health Connect nicht lesen. Das Handy schickt die
// Schritte deshalb selbst an den Server: auf dem iPhone ein Kurzbefehl, auf Android die
// App „HC Webhook“. Von dort kommen sie über den normalen Abgleich in die App.
import { angemeldeterClient, SERVER } from './sync'

export interface Verbindung {
  /** Geheimer Code, mit dem das Handy nur Schritte eintragen kann */
  code: string
  /** Letzte Übertragung; null = noch keine */
  zuletzt: string | null
  /** Ergebnis der letzten Übertragung */
  meldung: string | null
  ok: boolean | null
}

export const ADRESSE_IPHONE = `${SERVER.url}/rest/v1/rpc/schritte_melden`
export const ADRESSE_ANDROID = `${SERVER.url}/rest/v1/rpc/schritte_health_connect`
export const API_SCHLUESSEL = SERVER.schluessel

/** Name des Kurzbefehls; der Knopf „Jetzt übertragen“ startet ihn darüber */
export const KURZBEFEHL = 'Nodoka Schritte'

type Antwort<T> = { ok: true; wert: T } | { ok: false; fehler: string }

async function rufen<T>(fn: string): Promise<Antwort<T>> {
  try {
    const sb = await angemeldeterClient()
    if (!sb) return { ok: false, fehler: 'Bitte melde dich zuerst an.' }
    const { data, error } = await sb.rpc(fn)
    if (!error) return { ok: true, wert: data as T }
    if (error.code === 'PGRST202') return { ok: false, fehler: 'Die Übertragung ist auf dem Server noch nicht eingerichtet.' }
    if (/failed to fetch|network|load failed/i.test(error.message)) return { ok: false, fehler: 'Keine Verbindung zum Server.' }
    return { ok: false, fehler: error.message }
  } catch {
    return { ok: false, fehler: 'Keine Verbindung zum Server.' }
  }
}

export const verbindungHolen = () => rufen<Verbindung | null>('schritte_verbindung')
/** Legt die Verbindung an oder erneuert den Code */
export const verbinden = () => rufen<Verbindung>('schritte_verbinden')
export const trennen = () => rufen<null>('schritte_trennen')
