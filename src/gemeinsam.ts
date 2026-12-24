// Gemeinsame Produktdatenbank (Supabase-Tabelle „produkte“), nur mit Konto.
// Geprüfte Produkte finden alle angemeldeten Konten bei Suche und Scan. Was jemand
// selbst anlegt oder korrigiert, wird zuerst nur ein Vorschlag (Tabelle
// „vorschlaege“, siehe supabase/2026-12-vorschlaege.sql).
import { angemeldeterClient } from './sync'
import { NDEF, type NId } from './naehrstoffe'
import type { Einheit, Lebensmittel, Mikro } from './types'

interface ProduktZeile {
  id: string
  barcode: string | null
  name: string
  marke: string | null
  basis: 'g' | 'ml'
  kcal100: number
  e100: number | null
  f100: number | null
  kh100: number | null
  einheiten: Einheit[] | null
  /** Nährstoffe vom Etikett, z. B. { "MG": 1.2 } pro 100 g/ml (Spalte seit Dezember 2026) */
  mikro?: Record<string, number> | null
}

const FELDER_ALT = 'id,barcode,name,marke,basis,kcal100,e100,f100,kh100,einheiten'
let mitMikro = true

/** Spalte „mikro“ fehlt, solange supabase/2026-12-gesundheit.sql nicht ausgeführt ist → ohne sie weiter */
async function abfragen<T>(los: (felder: string) => PromiseLike<{ data: T | null; error: { code?: string; message: string } | null }>) {
  if (mitMikro) {
    const r = await los(`${FELDER_ALT},mikro`)
    if (!r.error || r.error.code !== '42703') return r
    mitMikro = false
  }
  return los(FELDER_ALT)
}

function mikroLesen(m: unknown): Mikro | undefined {
  if (!m || typeof m !== 'object') return undefined
  const r: Mikro = {}
  for (const [k, v] of Object.entries(m as Record<string, unknown>))
    if (k in NDEF && typeof v === 'number' && v >= 0 && v <= NDEF[k as NId].max100) r[k as NId] = [v, 'e']
  return Object.keys(r).length ? r : undefined
}

/** Nur Werte vom Etikett oder selbst nachgetragene teilen (keine Schätzungen) */
function mikroTeilen(m: Mikro | undefined): Record<string, number> | null {
  if (!m) return null
  const r: Record<string, number> = {}
  for (const [k, x] of Object.entries(m)) if (x && (x[1] === 'n' || x[1] === 'e') && Number.isFinite(x[0])) r[k] = x[0]
  return Object.keys(r).length ? r : null
}

function alsLm(p: ProduktZeile): Lebensmittel {
  return {
    id: `p:${p.id}`,
    name: p.name,
    marke: p.marke ?? undefined,
    barcode: p.barcode ?? undefined,
    basis: p.basis === 'ml' ? 'ml' : 'g',
    kcal100: p.kcal100,
    e100: p.e100 ?? undefined,
    f100: p.f100 ?? undefined,
    kh100: p.kh100 ?? undefined,
    einheiten: Array.isArray(p.einheiten) ? p.einheiten.filter((u) => u && u.name && u.gramm > 0) : [],
    mikro: mikroLesen(p.mikro),
    quelle: p.barcode ? 'scan' : 'eigen',
    genutzt: 0,
    zuletzt: 0,
  }
}

/** Suche nach Name/Marke; alle Wörter müssen vorkommen. Leer, wenn nicht angemeldet. */
export async function gemeinsameSuche(text: string): Promise<Lebensmittel[]> {
  const sb = await angemeldeterClient()
  if (!sb) return []
  const woerter = text
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/[%_\\,()]/g, ''))
    .filter((w) => w.length > 0)
    .slice(0, 5)
  if (!woerter.length) return []
  const { data, error } = await abfragen((felder) => {
    let q = sb.from('produkte').select(felder).limit(30)
    for (const w of woerter) q = q.ilike('suchtext', `%${w}%`)
    return q
  })
  if (error) throw error
  return ((data ?? []) as unknown as ProduktZeile[]).map(alsLm)
}

/** Produkt zum Strichcode; null = nicht vorhanden oder nicht angemeldet */
export async function gemeinsamPerCode(code: string): Promise<Lebensmittel | null> {
  // Ohne Internet nicht erst auf die Erneuerung der Anmeldung warten (bis zu 30 Sekunden)
  if (navigator.onLine === false) return null
  const sb = await angemeldeterClient()
  if (!sb) return null
  const { data, error } = await abfragen((felder) => sb.from('produkte').select(felder).eq('barcode', code).maybeSingle())
  if (error) throw error
  return data ? alsLm(data as unknown as ProduktZeile) : null
}

/** Soll dieses Lebensmittel für die gemeinsame Datenbank vorgeschlagen werden? */
function teilbar(lm: Lebensmittel): boolean {
  if (lm.nurPortion || lm.rezept || !Number.isFinite(lm.kcal100) || !lm.name.trim()) return false
  if (lm.quelle === 'rezept' || lm.quelle === 'schnell') return false
  if (lm.barcode) return true
  // ohne Strichcode nur selbst angelegte Lebensmittel, keine Kopien aus Listen
  return lm.quelle === 'eigen' && !/^(p|bls|liste|off):/.test(lm.id)
}

/** Werte so, wie der Server sie erwartet */
function alsZeile(lm: Lebensmittel) {
  const r1 = (n: number | undefined) => (n === undefined || !Number.isFinite(n) ? null : Math.round(n * 10) / 10)
  return {
    barcode: lm.barcode ?? null,
    name: lm.name.trim().slice(0, 200),
    marke: lm.marke?.trim().slice(0, 100) || null,
    basis: lm.basis,
    kcal100: r1(lm.kcal100),
    e100: r1(lm.e100),
    f100: r1(lm.f100),
    kh100: r1(lm.kh100),
    einheiten: lm.einheiten.slice(0, 20),
    mikro: mikroTeilen(lm.mikro),
    lokale_id: lm.id,
  }
}

/** Als Vorschlag einreichen; nach dem Speichern im Editor aufrufen. Fehler werden nur protokolliert. */
export function produktTeilen(lm: Lebensmittel) {
  if (!teilbar(lm)) return
  void (async () => {
    try {
      const sb = await angemeldeterClient()
      if (!sb) return
      const { error } = await sb.rpc('produkt_teilen', { p: alsZeile(lm) })
      if (error) console.warn('Produkt nicht geteilt', error.message)
    } catch (e) {
      console.warn('Produkt nicht geteilt', e)
    }
  })()
}

// ---------------------------------------------------------------------------
// Vorschläge prüfen (nur Verwaltung; der Server prüft das bei jedem Aufruf)
// ---------------------------------------------------------------------------

export interface Vorschlag {
  id: string
  geaendert: string
  lm: Lebensmittel
  /** Schon in der Datenbank: gleicher Strichcode bzw. gleicher Name */
  vorhanden: Lebensmittel | null
}

export type Antwort<T> = { ok: true; wert: T } | { ok: false; fehler: string }

/** Server-Funktion mit dem angemeldeten Konto aufrufen */
export async function rufen<T>(fn: string, args?: Record<string, unknown>): Promise<Antwort<T>> {
  try {
    const sb = await angemeldeterClient()
    if (!sb) return { ok: false, fehler: 'Bitte melde dich zuerst an.' }
    const { data, error } = await sb.rpc(fn, args)
    if (!error) return { ok: true, wert: data as T }
    // Funktion gibt es auf dem Server (noch) nicht
    if (error.code === 'PGRST202') return { ok: false, fehler: 'Das ist auf dem Server noch nicht eingerichtet.' }
    // Ohne Verbindung wirft supabase-js nicht, sondern meldet einen Fehler ohne Code
    if (!error.code) return { ok: false, fehler: 'Keine Verbindung zum Server.' }
    return { ok: false, fehler: error.message }
  } catch {
    return { ok: false, fehler: 'Keine Verbindung zum Server.' }
  }
}

/** Anzahl offener Vorschläge; null = darf nicht prüfen oder Server noch nicht umgestellt */
export async function vorschlaegeAnzahl(): Promise<number | null> {
  const r = await rufen<number | null>('vorschlaege_anzahl')
  return r.ok && typeof r.wert === 'number' ? r.wert : null
}

export async function vorschlaegeListe(): Promise<Antwort<Vorschlag[]>> {
  const r = await rufen<(ProduktZeile & { geaendert: string; vorhanden: ProduktZeile | null })[]>('vorschlaege_liste')
  if (!r.ok) return r
  return {
    ok: true,
    wert: r.wert.map((z) => ({
      id: z.id,
      geaendert: z.geaendert,
      lm: alsLm(z),
      vorhanden: z.vorhanden ? alsLm(z.vorhanden) : null,
    })),
  }
}

/** Für alle übernehmen, „lm“ enthält die evtl. korrigierten Werte */
export const vorschlagUebernehmen = (v: Vorschlag, lm: Lebensmittel) =>
  rufen<null>('vorschlag_uebernehmen', { vorschlag: v.id, stand: v.geaendert, p: alsZeile(lm) })
export const vorschlagAblehnen = (id: string) => rufen<null>('vorschlag_ablehnen', { vorschlag: id })
