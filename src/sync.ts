// Konto und Abgleich mit Supabase.
//
// Die App arbeitet immer mit den Daten auf dem Gerät (store.ts) und bleibt so
// auch offline voll nutzbar. Ist ein Konto angemeldet, merkt sich diese Datei
// jede Änderung und lädt sie im Hintergrund hoch; Änderungen von anderen
// Geräten werden abgeholt. Pro Datensatz (ein Tagebuch-Eintrag, ein Lebensmittel,
// das Gewicht eines Tages …) gewinnt die neueste Änderung.
//
// Mit eingerichtetem Server geht die App nur mit Anmeldung (Start.tsx). Wer einmal
// angemeldet ist, bleibt es auch ohne Internet, siehe gespeichertesKonto().
//
// Ohne VITE_SUPABASE_URL / VITE_SUPABASE_KEY (Datei .env) läuft die App wie
// früher nur lokal.
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import { aenderungenBeobachten, holeDaten, lokalLeeren, serverAenderungen } from './store'
import type { Daten } from './types'

const SB_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? ''
const SB_KEY = (import.meta.env.VITE_SUPABASE_KEY as string | undefined)?.trim() ?? ''

/** Ist ein Server eingerichtet? Sonst gibt es keine Konto-Funktionen. */
export const backendAktiv = SB_URL !== '' && SB_KEY !== ''

const KONTO_SCHLUESSEL = 'kcal-tracker-konto'

let clientVersprechen: Promise<SupabaseClient> | null = null
function supabase(): Promise<SupabaseClient> {
  clientVersprechen ??= import('@supabase/supabase-js').then(
    (m) => {
      const sb = m.createClient(SB_URL, SB_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: KONTO_SCHLUESSEL },
      })
      anmeldungBeobachten(sb)
      return sb
    },
    (e) => {
      // nicht geladen (schlechte Verbindung): beim nächsten Aufruf neu versuchen
      clientVersprechen = null
      throw e
    },
  )
  return clientVersprechen
}

// ---------------------------------------------------------------------------
// Datensätze: Daten in einzelne Einträge „art|schlüssel“ zerlegen
// ---------------------------------------------------------------------------

/** Felder, die ein Objekt Tag → Wert sind (jeder Tag ein eigener Datensatz) */
const TAGESFELDER = new Set(['gewichte', 'schritte'])
/** Schlüssel für Felder, die als Ganzes ein Datensatz sind (z. B. einstellungen) */
const GANZ = '_'

type Roh = Record<string, unknown>

function schl(art: string, s: string) {
  return `${art}|${s}`
}
function trennen(k: string): [string, string] {
  const i = k.indexOf('|')
  return [k.slice(0, i), k.slice(i + 1)]
}

function hatId(x: unknown): x is { id: string } {
  return !!x && typeof x === 'object' && typeof (x as { id?: unknown }).id === 'string'
}

/** Alle Datensätze als Map „art|schlüssel“ → Inhalt */
function datensaetze(d: Daten): Map<string, unknown> {
  const m = new Map<string, unknown>()
  for (const [art, wert] of Object.entries(d as unknown as Roh)) {
    if (art === 'version' || wert === undefined) continue
    if (Array.isArray(wert)) {
      for (const x of wert) if (hatId(x)) m.set(schl(art, x.id), x)
    } else if (TAGESFELDER.has(art) && wert && typeof wert === 'object') {
      for (const [tag, v] of Object.entries(wert as Roh)) m.set(schl(art, tag), v)
    } else {
      m.set(schl(art, GANZ), wert)
    }
  }
  return m
}

/** Welche Datensätze haben sich geändert? (Die App ändert nie an Ort und Stelle.) */
function unterschiede(alt: Daten, neu: Daten): string[] {
  const a = alt as unknown as Roh
  const n = neu as unknown as Roh
  const raus: string[] = []
  for (const art of new Set([...Object.keys(a), ...Object.keys(n)])) {
    if (art === 'version' || a[art] === n[art]) continue
    const va = a[art]
    const vn = n[art]
    if (Array.isArray(va) || Array.isArray(vn)) {
      const vorher = new Map<string, unknown>()
      for (const x of Array.isArray(va) ? va : []) if (hatId(x)) vorher.set(x.id, x)
      for (const x of Array.isArray(vn) ? vn : []) {
        if (!hatId(x)) continue
        if (vorher.get(x.id) !== x) raus.push(schl(art, x.id))
        vorher.delete(x.id)
      }
      for (const id of vorher.keys()) raus.push(schl(art, id))
    } else if (TAGESFELDER.has(art)) {
      const ta = (va ?? {}) as Roh
      const tn = (vn ?? {}) as Roh
      for (const tag of new Set([...Object.keys(ta), ...Object.keys(tn)])) if (ta[tag] !== tn[tag]) raus.push(schl(art, tag))
    } else {
      raus.push(schl(art, GANZ))
    }
  }
  return raus
}

interface Zeile {
  art: string
  schluessel: string
  inhalt: unknown
  geaendert: number
  geloescht: boolean
  aktualisiert?: string
}

/** Zeilen vom Server in die Daten einbauen */
function einbauen(d: Daten, zeilen: Zeile[]): Daten {
  const neu: Roh = { ...(d as unknown as Roh) }
  const kopiert = new Set<string>()
  for (const z of zeilen) {
    const { art, schluessel: s } = z
    if (art === 'version') continue
    if (TAGESFELDER.has(art)) {
      if (!kopiert.has(art)) neu[art] = { ...((neu[art] as Roh) ?? {}) }
      kopiert.add(art)
      const obj = neu[art] as Roh
      if (z.geloescht) delete obj[s]
      else obj[s] = z.inhalt
    } else if (s === GANZ) {
      if (!z.geloescht && z.inhalt !== null && z.inhalt !== undefined) neu[art] = z.inhalt
    } else {
      if (!kopiert.has(art)) neu[art] = Array.isArray(neu[art]) ? [...(neu[art] as unknown[])] : []
      kopiert.add(art)
      const liste = neu[art] as unknown[]
      const i = liste.findIndex((x) => hatId(x) && x.id === s)
      if (z.geloescht) {
        if (i >= 0) liste.splice(i, 1)
      } else if (hatId(z.inhalt)) {
        if (i >= 0) liste[i] = z.inhalt
        else liste.push(z.inhalt)
      }
    }
  }
  return neu as unknown as Daten
}

// ---------------------------------------------------------------------------
// Zustand des Abgleichs (bleibt auf dem Gerät gespeichert)
// ---------------------------------------------------------------------------

const STAND_SCHLUESSEL = 'kcal-tracker-abgleich-v1'

interface Stand {
  /** Konto, zu dem die Daten auf diesem Gerät gehören */
  user: string | null
  /** Zeitpunkt (Server) der neuesten abgeholten Änderung */
  cursor: string | null
  /** Bekannter Änderungszeitpunkt je Datensatz */
  bekannt: Record<string, number>
  /** Noch nicht hochgeladene Änderungen: Datensatz → Änderungszeitpunkt */
  offen: Record<string, number>
  /** Letzter erfolgreicher Abgleich (Gerätezeit) */
  zuletzt: number | null
  /** Erstes Anmelden auf diesem Gerät: Daten des Geräts müssen noch ins Konto */
  uebernehmen?: boolean
  /** Felder in Daten, die die App beim letzten Speichern kannte (fehlt bei älteren Versionen) */
  felder?: string[]
}

/** Felder, die jede Version mit Konto kennt */
const FELDER_ALT = ['version', 'lebensmittel', 'eintraege', 'gewichte', 'einstellungen', 'sport']

/**
 * Eine ältere Version verwirft Datensätze in Feldern, die sie nicht kennt, merkt sie sich
 * aber als abgeholt. Kennt die App jetzt neue Felder, deshalb noch einmal von vorn abholen.
 */
function neueFelderNachholen(s: Stand): Stand {
  const felder = Object.keys(holeDaten())
  const alt = new Set(s.felder ?? FELDER_ALT)
  if (felder.every((f) => alt.has(f))) return { ...s, felder }
  const bekannt = Object.fromEntries(Object.entries(s.bekannt).filter(([k]) => alt.has(trennen(k)[0])))
  return { ...s, felder, bekannt, cursor: null }
}

function standLaden(): Stand {
  try {
    const s = JSON.parse(localStorage.getItem(STAND_SCHLUESSEL) ?? 'null') as Stand | null
    if (s && typeof s === 'object' && s.offen && s.bekannt) return neueFelderNachholen(s)
  } catch {
    // neu anfangen
  }
  return { user: null, cursor: null, bekannt: {}, offen: {}, zuletzt: null, felder: Object.keys(holeDaten()) }
}

let stand = standLaden()
function standSpeichern() {
  try {
    localStorage.setItem(STAND_SCHLUESSEL, JSON.stringify(stand))
  } catch (e) {
    console.error('Abgleich-Stand nicht gespeichert', e)
  }
}

// ---------------------------------------------------------------------------
// Anzeige-Zustand für die Oberfläche
// ---------------------------------------------------------------------------

export interface SyncInfo {
  /** Angemeldetes Konto (E-Mail) oder null */
  konto: string | null
  /** Noch nicht geprüft, ob jemand angemeldet ist */
  startet: boolean
  laeuft: boolean
  fehler: string | null
  offen: number
  /** Davon vom Server abgelehnt: Speicherplatz im Konto voll */
  voll: number
  /** Davon vom Server abgelehnt: einzelner Eintrag zu groß */
  zuGross: number
  zuletzt: number | null
  /** Über den Link aus „Passwort vergessen“ geöffnet */
  passwortNeu: boolean
  /** App wurde über einen abgelaufenen oder schon benutzten Link aus einer E-Mail geöffnet */
  linkAbgelaufen: boolean
  /** Hinweis für den Startbildschirm, z. B. nach dem Abmelden */
  meldung: string
}

/**
 * E-Mail des Kontos, das auf diesem Gerät angemeldet ist, oder null.
 * Direkt aus dem Speicher gelesen: Ohne Internet meldet Supabase nach einer Stunde
 * „keine Anmeldung“, obwohl sie noch gilt und nur nicht erneuert werden kann. Eine
 * wirklich ungültige Anmeldung löscht Supabase aus dem Speicher.
 */
function gespeichertesKonto(): string | null {
  try {
    const user = (JSON.parse(localStorage.getItem(KONTO_SCHLUESSEL) ?? 'null') as Partial<Session> | null)?.user
    return user && user.id === stand.user ? (user.email ?? 'Konto') : null
  } catch {
    return null
  }
}

/** Supabase hängt bei ungültigen Links „#error=…&error_code=otp_expired“ an die Adresse an */
function abgelaufenenLinkErkennen(): boolean {
  if (typeof location === 'undefined') return false
  if (new URLSearchParams(location.hash.slice(1)).get('error_code') !== 'otp_expired') return false
  // Aufräumen, damit der Hinweis beim Neuladen nicht wiederkommt
  history.replaceState(null, '', location.href.split('#')[0])
  return true
}

const kontoBeimStart = backendAktiv ? gespeichertesKonto() : null

let info: SyncInfo = {
  konto: kontoBeimStart,
  startet: backendAktiv && !kontoBeimStart,
  laeuft: false,
  fehler: null,
  offen: Object.keys(stand.offen).length,
  voll: 0,
  zuGross: 0,
  zuletzt: stand.zuletzt,
  passwortNeu: false,
  linkAbgelaufen: abgelaufenenLinkErkennen(),
  meldung: '',
}
const infoHoerer = new Set<() => void>()
function infoSetzen(teil: Partial<SyncInfo>) {
  const gruende = [...abgelehnt.values()]
  info = {
    ...info,
    offen: Object.keys(stand.offen).length,
    voll: gruende.filter((g) => g === 'voll').length,
    zuGross: gruende.filter((g) => g === 'gross').length,
    zuletzt: stand.zuletzt,
    ...teil,
  }
  infoHoerer.forEach((h) => h())
}

/** Aktueller Stand außerhalb der Oberfläche */
export const syncStand = (): SyncInfo => info

export function useSync(): SyncInfo {
  return useSyncExternalStore(
    (h) => {
      infoHoerer.add(h)
      return () => infoHoerer.delete(h)
    },
    () => info,
  )
}

// ---------------------------------------------------------------------------
// Abgleich
// ---------------------------------------------------------------------------

const PAKET = 500
const SEITE = 1000
/** Beim Abholen etwas zurückgehen, falls Änderungen anderer Geräte verspätet gespeichert wurden */
const UEBERLAPPUNG_MS = 2 * 60 * 1000

let laeuft: Promise<void> | null = null
let nochmal = false
let timer: ReturnType<typeof setTimeout> | undefined

/** Bald abgleichen (sammelt mehrere schnelle Änderungen) */
function bald(ms = 1500) {
  clearTimeout(timer)
  timer = setTimeout(() => void abgleichen(), ms)
}

type Grund = 'voll' | 'gross'
/**
 * Datensätze, die der Server nicht angenommen hat (supabase/2026-12-speicherlimit.sql).
 * Sie bleiben auf dem Gerät und in stand.offen, blockieren aber den übrigen Abgleich
 * nicht. Neuer Versuch, sobald etwas gelöscht wurde, beim nächsten App-Start oder
 * über „Jetzt abgleichen“.
 */
const abgelehnt = new Map<string, Grund>()

/** Lädt hoch und gibt zurück, was der Server abgelehnt hat */
async function paketHochladen(sb: SupabaseClient, zeilen: Zeile[]): Promise<Map<string, Grund>> {
  const { data, error } = await sb.rpc('daten_hochladen_teilweise', { zeilen })
  if (!error) {
    const liste = (data ?? []) as { art: string; schluessel: string; grund: Grund }[]
    return new Map(liste.map((x) => [schl(x.art, x.schluessel), x.grund]))
  }
  // Server noch ohne supabase/2026-12-speicherlimit.sql
  if (error.code !== 'PGRST202') throw error
  const alt = await sb.rpc('daten_hochladen', { zeilen })
  if (alt.error) throw alt.error
  return new Map()
}

async function hochladen(sb: SupabaseClient) {
  for (;;) {
    const aktuell = datensaetze(holeDaten())
    const paket = Object.entries(stand.offen)
      .filter(([k]) => !abgelehnt.has(k))
      .slice(0, PAKET)
    if (!paket.length) break
    const zeilen = paket.map(([k, geaendert]) => {
      const [art, schluessel] = trennen(k)
      const inhalt = aktuell.get(k)
      return { art, schluessel, geaendert, geloescht: inhalt === undefined, inhalt: inhalt ?? null }
    })
    const nein = await paketHochladen(sb, zeilen)
    // Gelöschtes schafft Platz: alles Abgelehnte noch einmal versuchen
    if (zeilen.some((z) => z.geloescht && !nein.has(schl(z.art, z.schluessel)))) abgelehnt.clear()
    for (const [k, geaendert] of paket) {
      const grund = nein.get(k)
      if (grund) {
        // inzwischen erneut geändert? Dann gleich noch einmal versuchen
        if (stand.offen[k] === geaendert) abgelehnt.set(k, grund)
        continue
      }
      if (stand.offen[k] === geaendert) delete stand.offen[k]
      stand.bekannt[k] = Math.max(stand.bekannt[k] ?? 0, geaendert)
    }
    standSpeichern()
    infoSetzen({})
  }
}

async function abholen(sb: SupabaseClient) {
  let ab = stand.cursor ? new Date(Date.parse(stand.cursor) - UEBERLAPPUNG_MS).toISOString() : null
  for (;;) {
    let q = sb
      .from('daten')
      .select('art,schluessel,inhalt,geaendert,geloescht,aktualisiert')
      .order('aktualisiert', { ascending: true })
      .limit(SEITE)
    if (ab) q = q.gt('aktualisiert', ab)
    const { data, error } = await q
    if (error) throw error
    const zeilen = (data ?? []) as Zeile[]
    const neu: Zeile[] = []
    for (const z of zeilen) {
      const k = schl(z.art, z.schluessel)
      const g = Number(z.geaendert)
      // eigene, noch nicht hochgeladene neuere Änderung gewinnt
      if ((stand.offen[k] ?? 0) > g) continue
      if (g < (stand.bekannt[k] ?? 0)) continue
      if (g === stand.bekannt[k] && !(k in stand.offen)) continue // schon bekannt
      delete stand.offen[k]
      abgelehnt.delete(k)
      stand.bekannt[k] = g
      neu.push({ ...z, geaendert: g })
    }
    if (neu.length) serverAenderungen((d) => einbauen(d, neu))
    const letzte = zeilen[zeilen.length - 1]?.aktualisiert
    if (letzte && (!stand.cursor || letzte > stand.cursor)) stand.cursor = letzte
    standSpeichern()
    if (zeilen.length < SEITE || !letzte) break
    ab = letzte
  }
}

/** Hochladen und abholen. Mehrfache Aufrufe werden zusammengefasst. */
export function abgleichen(): Promise<void> {
  if (!backendAktiv || !stand.user || !info.konto) return Promise.resolve()
  if (laeuft) {
    nochmal = true
    return laeuft
  }
  laeuft = (async () => {
    infoSetzen({ laeuft: true })
    try {
      const sb = await supabase()
      if (stand.uebernehmen) {
        // Erst alles aus dem Konto holen (das Konto gewinnt bei gleichen Datensätzen),
        // dann hochladen, was es nur auf diesem Gerät gibt.
        await abholen(sb)
        for (const k of datensaetze(holeDaten()).keys()) if (!(k in stand.bekannt)) stand.offen[k] = Date.now()
        stand.uebernehmen = false
        standSpeichern()
      }
      do {
        nochmal = false
        await hochladen(sb)
        await abholen(sb)
      } while (nochmal)
      stand.zuletzt = Date.now()
      standSpeichern()
      infoSetzen({ laeuft: false, fehler: null })
    } catch (e) {
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false
      infoSetzen({ laeuft: false, fehler: offline ? 'Offline – wird nachgeholt.' : fehlerText(e) })
    } finally {
      laeuft = null
    }
  })()
  return laeuft
}

/** „Jetzt abgleichen“: auch versuchen, was der Server zuletzt abgelehnt hat */
export function neuAbgleichen(): Promise<void> {
  abgelehnt.clear()
  return abgleichen()
}

/** Änderungen aus der App merken */
aenderungenBeobachten((alt, neu) => {
  if (!stand.user) return
  const jetzt = Date.now()
  for (const k of unterschiede(alt, neu)) {
    stand.offen[k] = Math.max(jetzt, (stand.bekannt[k] ?? 0) + 1)
    abgelehnt.delete(k)
  }
  standSpeichern()
  infoSetzen({})
  bald()
})

/** Konto ist angemeldet: Daten dieses Geräts dem Konto zuordnen */
function kontoUebernehmen(session: Session) {
  const id = session.user.id
  if (stand.user !== id) {
    // Lagen hier noch Daten eines anderen Kontos, gehören die nicht dazu
    if (stand.user) lokalLeeren()
    abgelehnt.clear()
    // Was schon auf dem Gerät ist, wird beim ersten Abgleich übernommen
    stand = { user: id, cursor: null, bekannt: {}, offen: {}, zuletzt: null, uebernehmen: true, felder: Object.keys(holeDaten()) }
    standSpeichern()
  }
  infoSetzen({ konto: session.user.email ?? 'Konto', startet: false, meldung: '', linkAbgelaufen: false })
  void abgleichen()
}

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

function anmeldungBeobachten(sb: SupabaseClient) {
  sb.auth.onAuthStateChange((ereignis, session) => {
    // Supabase empfiehlt, im Rückruf keine weiteren Aufrufe direkt zu machen
    setTimeout(() => {
      if (ereignis === 'PASSWORD_RECOVERY') infoSetzen({ passwortNeu: true })
      if (session) kontoUebernehmen(session)
      else infoSetzen({ konto: gespeichertesKonto(), startet: false })
    }, 0)
  })
}

/** Einmal beim App-Start aufrufen */
export function syncStarten() {
  if (!backendAktiv) return
  supabase().catch((e) => {
    console.error('Anmeldung nicht geladen', e)
    infoSetzen({ startet: false })
  })
  window.addEventListener('online', () => bald(200))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') bald(200)
  })
  // Solange die App offen ist, ab und zu nach Änderungen von anderen Geräten schauen
  setInterval(() => {
    if (document.visibilityState === 'visible') void abgleichen()
  }, 60 * 1000)
}

// ---------------------------------------------------------------------------
// Konto-Funktionen für die Oberfläche (geben eine Fehlermeldung oder null zurück)
// ---------------------------------------------------------------------------

function fehlerText(e: unknown): string {
  const m = e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : String(e)
  if (/invalid login credentials/i.test(m)) return 'E-Mail oder Passwort stimmt nicht.'
  if (/email not confirmed/i.test(m)) return 'Bitte bestätige zuerst deine E-Mail-Adresse (Link in der Mail).'
  if (/already registered/i.test(m)) return 'Für diese E-Mail gibt es schon ein Konto. Melde dich an.'
  if (/password should be at least|weak password/i.test(m)) return 'Das Passwort ist zu kurz oder zu einfach (mindestens 8 Zeichen).'
  if (/not authorized/i.test(m) && /email address/i.test(m)) return 'An diese Adresse kann die App noch keine E-Mails schicken. Bitte sag dem Betreiber der App Bescheid.'
  if (/only request this after/i.test(m)) return 'Bitte warte eine Minute, bevor du die nächste E-Mail anforderst.'
  if (/rate limit|too many/i.test(m)) return 'Zu viele Versuche. Bitte in einer Stunde noch einmal probieren.'
  if (/failed to fetch|network|load failed/i.test(m)) return 'Keine Verbindung zum Server.'
  return `Fehler: ${m}`
}

/** Adresse der App ohne # (für Links in E-Mails) */
function appAdresse() {
  return location.href.split('#')[0].split('?')[0]
}

/**
 * So lange gelten Links aus E-Mails. Muss zur Einstellung in Supabase passen:
 * Authentication → Sign In / Providers → Email → „Email OTP expiration“ (3600 Sekunden)
 */
export const LINK_GUELTIG = '1 Stunde'

/** Gibt 'unbestaetigt' zurück, wenn der Link aus der E-Mail noch nicht angetippt wurde */
export async function anmelden(email: string, passwort: string): Promise<string | null | 'unbestaetigt'> {
  try {
    const sb = await supabase()
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password: passwort })
    if (error?.code === 'email_not_confirmed') return 'unbestaetigt'
    return error ? fehlerText(error) : null
  } catch (e) {
    return fehlerText(e)
  }
}

/** Gibt 'bestaetigen' zurück, wenn erst die E-Mail bestätigt werden muss */
export async function registrieren(email: string, passwort: string): Promise<string | null | 'bestaetigen'> {
  try {
    const sb = await supabase()
    const { data, error } = await sb.auth.signUp({
      email: email.trim(),
      password: passwort,
      options: { emailRedirectTo: appAdresse() },
    })
    if (error) return fehlerText(error)
    return data.session ? null : 'bestaetigen'
  } catch (e) {
    return fehlerText(e)
  }
}

/** Bestätigungs-Mail mit neuem Link schicken */
export async function bestaetigungErneut(email: string): Promise<string | null> {
  try {
    const sb = await supabase()
    const { error } = await sb.auth.resend({ type: 'signup', email, options: { emailRedirectTo: appAdresse() } })
    return error ? fehlerText(error) : null
  } catch (e) {
    return fehlerText(e)
  }
}

export async function passwortVergessen(email: string): Promise<string | null> {
  try {
    const sb = await supabase()
    const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: appAdresse() })
    return error ? fehlerText(error) : null
  } catch (e) {
    return fehlerText(e)
  }
}

export async function passwortSetzen(passwort: string): Promise<string | null> {
  try {
    const sb = await supabase()
    const { error } = await sb.auth.updateUser({ password: passwort })
    if (error) return fehlerText(error)
    infoSetzen({ passwortNeu: false })
    return null
  } catch (e) {
    return fehlerText(e)
  }
}

export function passwortHinweisSchliessen() {
  infoSetzen({ passwortNeu: false })
}

/** Anzahl noch nicht hochgeladener Änderungen (nach einem Abgleich-Versuch) */
export async function offeneNachAbgleich(): Promise<{ offen: number; voll: boolean }> {
  await neuAbgleichen()
  return { offen: Object.keys(stand.offen).length, voll: abgelehnt.size > 0 }
}

/** Abmelden und die Daten von diesem Gerät entfernen (sie liegen im Konto). */
export async function abmelden(): Promise<string | null> {
  try {
    const sb = await supabase()
    const { error } = await sb.auth.signOut({ scope: 'local' })
    if (error) return fehlerText(error)
  } catch (e) {
    return fehlerText(e)
  }
  stand = { user: null, cursor: null, bekannt: {}, offen: {}, zuletzt: null, felder: Object.keys(holeDaten()) }
  abgelehnt.clear()
  standSpeichern()
  lokalLeeren()
  infoSetzen({ konto: null, fehler: null, meldung: 'Du bist abgemeldet.' })
  return null
}

/** Konto samt allen Daten löschen, auf dem Server und auf diesem Gerät. */
export async function kontoLoeschen(): Promise<string | null> {
  try {
    const sb = await supabase()
    const { error } = await sb.rpc('konto_loeschen')
    if (error) return fehlerText(error)
    await sb.auth.signOut({ scope: 'local' })
  } catch (e) {
    return fehlerText(e)
  }
  stand = { user: null, cursor: null, bekannt: {}, offen: {}, zuletzt: null, felder: Object.keys(holeDaten()) }
  abgelehnt.clear()
  standSpeichern()
  lokalLeeren()
  infoSetzen({ konto: null, fehler: null, meldung: 'Dein Konto und alle Daten darin wurden gelöscht.' })
  return null
}

/** Adresse und öffentlicher Schlüssel, mit denen das Handy Schritte schickt (siehe schritte.ts) */
export const SERVER = { url: SB_URL, schluessel: SB_KEY }

/** Client für die gemeinsame Produktdatenbank – nur mit angemeldetem Konto */
export async function angemeldeterClient(): Promise<SupabaseClient | null> {
  if (!backendAktiv || !stand.user || !info.konto) return null
  return supabase()
}

// für Tests
export const _intern = { datensaetze, unterschiede, einbauen, neueFelderNachholen }
