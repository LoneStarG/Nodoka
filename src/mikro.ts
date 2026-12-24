// Mikronährstoffe je Lebensmittel: woher ein Wert kommt und wie genau er ist.
// Quellen (Vorrang von oben nach unten, siehe docs/naehrstoffe.md, Abschnitt 8):
//   n  selbst nachgetragen (vom Etikett)
//   e  Etikett/Hersteller (Open Food Facts oder gemeinsame Produktdatenbank)
//   b  BLS 4.0, analysiert oder berechnet
//   u  BLS 4.0, übernommen/geschätzt
//   o  Schätzung von Open Food Facts
//   r  aus den Zutaten eines Rezepts berechnet
//   k  über die Kategorie einem BLS-Lebensmittel zugeordnet
// BLS 4.0: Max Rubner-Institut, Lizenz CC BY 4.0, https://blsdb.de
import { KATEGORIEN } from './kategorien'
import { NAEHRSTOFFE, NDEF, type NId } from './naehrstoffe'
import { kategorienKuerzen, offMikro } from './offwerte'
import type { Lebensmittel, Mikro, MikroHerkunft } from './types'

export type Herkunft = MikroHerkunft | 'b' | 'u' | 'r' | 'k'

export interface Wert {
  /** Menge pro 100 g/ml in der Einheit des Nährstoffs */
  v: number
  h: Herkunft
  /** Relative Unsicherheit nach unten und oben, z. B. [0.25, 0.25] = ±25 % */
  r: [number, number]
}

export const HERKUNFT_TEXT: Record<Herkunft, string> = {
  n: 'selbst nachgetragen',
  e: 'vom Etikett',
  b: 'BLS (gemessen oder berechnet)',
  u: 'BLS (übernommen)',
  o: 'Schätzung von Open Food Facts',
  r: 'aus den Rezept-Zutaten',
  k: 'geschätzt über die Produktart',
}

/** Spannen je Herkunft: eigene Abschätzung, keine Statistik (docs/naehrstoffe.md, Abschnitt 8) */
const SPANNE: Record<Exclude<Herkunft, 'k' | 'r'>, [number, number]> = {
  n: [0.35, 0.5],
  e: [0.35, 0.5],
  b: [0.25, 0.25],
  u: [0.4, 0.4],
  o: [0.5, 0.5],
}
/**
 * Erlaubte Abweichung auf Etiketten nach dem EU-Leitfaden (wissen/naehrstoffe.json, toleranz-etikett).
 * Bei kleinen Gehalten gilt eine feste Menge in g; als Anteil höchstens 100 %.
 */
export function etikettSpanne(id: NId, v: number): [number, number] {
  const g = NDEF[id].gruppe
  if (g === 'mineral') return [0.35, 0.45]
  if (g !== 'basis') return SPANNE.e
  if (!(v > 0)) return [0, 0]
  const fest =
    id === 'FASAT' ? (v < 4 ? 0.8 : 0) : id === 'NACL' ? (v < 1.25 ? 0.375 : 0) : v < 10 ? 2 : v > 40 ? 8 : 0
  const r = fest ? Math.min(1, fest / v) : 0.2
  return [r, r]
}

const SPANNE_K: Record<1 | 2 | 3, [number, number]> = { 1: [0.5, 0.5], 2: [0.75, 0.75], 3: [1, 1] }

// ---------------------------------------------------------------------------
// BLS-Mikronährstoffe (public/bls-mikro.json, erzeugt mit tools/bls_bauen.py)
// ---------------------------------------------------------------------------

interface BlsDatei {
  naehrstoffe: string[]
  /** Name → [Werte (null = kein Wert), Herkunft je Wert: b, u oder -] */
  lm: Record<string, [(number | null)[], string]>
}

let bls: Map<string, Partial<Record<NId, Wert>>> | null = null
let blsLaeuft: Promise<boolean> | null = null

/** Lädt die BLS-Mikronährstoffe einmal. false = Datei fehlt (noch nicht erzeugt) oder offline. */
export function blsMikroLaden(): Promise<boolean> {
  blsLaeuft ??= fetch(`${import.meta.env.BASE_URL}bls-mikro.json`)
    .then(async (r) => {
      if (!r.ok) throw new Error(`Fehler ${r.status}`)
      const d = (await r.json()) as BlsDatei
      const m = new Map<string, Partial<Record<NId, Wert>>>()
      const ids = d.naehrstoffe.map((c) => (c in NDEF ? (c as NId) : null))
      for (const [name, [werte, herkunft]] of Object.entries(d.lm)) {
        const x: Partial<Record<NId, Wert>> = {}
        werte.forEach((v, i) => {
          const id = ids[i]
          if (!id || v === null || !Number.isFinite(v)) return
          const h = herkunft[i] === 'b' ? 'b' : 'u'
          x[id] = { v, h, r: SPANNE[h] }
        })
        m.set(name, x)
      }
      bls = m
      return true
    })
    .catch(() => {
      blsLaeuft = null
      return false
    })
  return blsLaeuft
}

export function blsGeladen(): boolean {
  return bls !== null
}

export function blsWerte(name: string): Partial<Record<NId, Wert>> | undefined {
  return bls?.get(name)
}

// ---------------------------------------------------------------------------
// Kategorien → BLS, Hinweise für Produkte mit wahrscheinlichen, aber fehlenden Werten
// ---------------------------------------------------------------------------

const KAT = new Map(KATEGORIEN.map(([k, name, g]) => [k, { name, g }]))

export interface Hinweis {
  text: string
  /** Typischer Bereich pro 100 ml/g, wenn der Wert fehlt */
  typisch: Partial<Record<NId, [number, number]>>
  /** Eingabe auf dem Etikett je Liter (Wasser) statt je 100 g */
  proLiter?: boolean
}

/**
 * Mehr pro 100 ml ist bei Wasser vermutlich ein Eingabefehler. Bewusst über den höchsten gefundenen
 * Etikettwerten (Ca 654, Mg 182, Na 924 mg/l), eigene Festlegung: wissen/naehrstoffe.json.
 */
export const WASSER_MAX: Partial<Record<NId, number>> = { CA: 70, MG: 20, K: 3, NACL: 0.25 }

export const WASSER: Hinweis = {
  text: 'Mineralwasser kann viel Magnesium und Calcium liefern. Die Werte stehen auf dem Etikett.',
  // mg pro 100 ml (Mg 1–120 mg/l, Ca 5–350 mg/l, Na bis 200 mg/l, K bis 20 mg/l); Salz in g
  typisch: { MG: [0, 12], CA: [0, 35], K: [0, 2], NACL: [0, 0.05] },
  proLiter: true,
}

const WASSER_KAT = new Set([
  'en:waters',
  'en:mineral-waters',
  'en:natural-mineral-waters',
  'en:spring-waters',
  'en:carbonated-waters',
  'en:carbonated-mineral-waters',
  'en:carbonated-natural-mineral-waters',
  'en:non-carbonated-natural-mineral-waters',
  'en:mildly-carbonated-natural-mineral-water',
  'en:flavored-waters',
  'en:table-waters',
])

/** Ist das wahrscheinlich ein Wasser? (Kategorie oder Name) */
export function hinweisFuer(lm: Pick<Lebensmittel, 'name' | 'kategorien' | 'basis' | 'kcal100'>): Hinweis | null {
  if (lm.kategorien?.some((k) => WASSER_KAT.has(k))) return WASSER
  if (lm.basis === 'ml' && lm.kcal100 < 5 && /wasser|sprudel|quelle|brunnen|medium|classic|naturell/i.test(lm.name))
    return WASSER
  return null
}

/** BLS-Lebensmittel über die Kategorien (genaueste zuerst) */
export function kategorieZuBls(kategorien: string[] | undefined): { name: string; g: 1 | 2 | 3 } | null {
  if (!kategorien) return null
  for (let i = kategorien.length - 1; i >= 0; i--) {
    const t = KAT.get(kategorien[i])
    if (t) return t
  }
  return null
}

// ---------------------------------------------------------------------------
// Zwischenspeicher für Produkte aus der Offline-Liste (dort fehlen Kategorien
// und Mikronährstoffe). Liegt nur auf dem Gerät, wird nicht abgeglichen.
// ---------------------------------------------------------------------------

const CACHE = 'kcal-off-mikro-v1'
interface CacheEintrag {
  k?: string[]
  m?: Mikro
  /** Zeitpunkt der Abfrage; 0 = nicht gefunden */
  t: number
}
let cache: Record<string, CacheEintrag> | null = null

function cacheLaden(): Record<string, CacheEintrag> {
  if (!cache) {
    try {
      cache = JSON.parse(localStorage.getItem(CACHE) ?? '{}') as Record<string, CacheEintrag>
    } catch {
      cache = {}
    }
  }
  return cache
}

export function offCache(code: string): CacheEintrag | undefined {
  return cacheLaden()[code]
}

/**
 * Holt Kategorien und Nährwerte für Strichcodes, die noch nicht im Zwischenspeicher sind.
 * Höchstens `max` Abfragen, nacheinander (schont den OFF-Server). Gibt die Zahl neuer Einträge zurück.
 */
export async function offNachladen(codes: string[], max = 25): Promise<number> {
  const c = cacheLaden()
  const offen = [...new Set(codes)].filter((x) => /^\d{4,20}$/.test(x) && !c[x]).slice(0, max)
  let neu = 0
  for (const code of offen) {
    try {
      const r = await fetch(
        `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=categories_tags,nutriments`,
      )
      if (r.status === 404) c[code] = { t: 0 }
      else if (!r.ok) break
      else {
        const j = (await r.json()) as { status?: number; product?: { categories_tags?: unknown; nutriments?: Record<string, unknown> } }
        c[code] =
          j.status === 1 && j.product
            ? { k: kategorienKuerzen(j.product.categories_tags), m: offMikro(j.product.nutriments), t: Date.now() }
            : { t: 0 }
      }
      neu++
    } catch {
      break // offline
    }
  }
  if (neu) {
    try {
      localStorage.setItem(CACHE, JSON.stringify(c))
    } catch {
      // voll – egal, wird beim nächsten Mal neu geholt
    }
  }
  return neu
}

// ---------------------------------------------------------------------------
// Werte eines Lebensmittels zusammenstellen
// ---------------------------------------------------------------------------

export interface LmWerte {
  werte: Partial<Record<NId, Wert>>
  hinweis: Hinweis | null
  /** Name des BLS-Lebensmittels, wenn über Kategorie/Liste geschätzt */
  ueber?: string
}

function ausMikro(m: Mikro | undefined, ziel: Partial<Record<NId, Wert>>) {
  if (!m) return
  for (const [id, x] of Object.entries(m) as [NId, [number, MikroHerkunft]][]) {
    if (!x || !(id in NDEF) || !Number.isFinite(x[0]) || ziel[id]) continue
    const h = x[1] === 'n' || x[1] === 'e' || x[1] === 'o' ? x[1] : 'o'
    ziel[id] = { v: x[0], h, r: h === 'o' ? SPANNE.o : etikettSpanne(id, x[0]) }
  }
}

function ausBls(name: string, ziel: Partial<Record<NId, Wert>>, g?: 1 | 2 | 3) {
  const w = bls?.get(name)
  if (!w) return
  for (const [id, x] of Object.entries(w) as [NId, Wert][]) {
    if (ziel[id]) continue
    ziel[id] = g ? { v: x.v, h: 'k', r: SPANNE_K[g] } : x
  }
}

const LISTE_PREFIX = 'liste:'

/** Alle bekannten Werte eines Lebensmittels (ohne Rezepte, siehe werteFuer) */
function einfacheWerte(lm: Lebensmittel): LmWerte {
  const werte: Partial<Record<NId, Wert>> = {}
  ausMikro(lm.mikro, werte)
  let kategorien = lm.kategorien
  if (lm.barcode) {
    const c = offCache(lm.barcode)
    if (c) {
      ausMikro(c.m, werte)
      kategorien ??= c.k
    }
  }
  const hinweis = hinweisFuer({ ...lm, kategorien })
  let ueber: string | undefined
  if (lm.id.startsWith('bls:')) ausBls(lm.id.slice(4), werte)
  else if (!hinweis) {
    // Liste und Kategorien nur als Schätzung; bei Wasser lieber „unbekannt“
    const viaListe = lm.id.startsWith(LISTE_PREFIX) ? KAT.get(lm.id) : undefined
    const via = viaListe ?? kategorieZuBls(kategorien)
    if (via) {
      ausBls(via.name, werte, via.g)
      ueber = via.name
    }
  }
  // Bei Wasser unplausibel hohe Werte verwerfen (häufiger Faktor-10-Fehler bei OFF)
  if (hinweis) {
    for (const [id, hoechstens] of Object.entries(WASSER_MAX) as [NId, number][]) {
      const w = werte[id]
      if (w && w.h !== 'n' && w.v > hoechstens) delete werte[id]
    }
  }
  return { werte, hinweis, ueber }
}

/**
 * Werte pro 100 g/ml. Rezepte werden aus den Zutaten berechnet (Zutat über lmId,
 * sonst über den Namen in BLS oder in den eigenen Lebensmitteln).
 */
export function werteFuer(lm: Lebensmittel, eigene: Map<string, Lebensmittel>, tiefe = 0): LmWerte {
  if (!lm.rezept || tiefe > 2) return einfacheWerte(lm)
  const zutaten = lm.rezept.zutaten
  const gesamt = zutaten.reduce((s, z) => s + (z.gramm > 0 ? z.gramm : 0), 0)
  const werte: Partial<Record<NId, Wert>> = {}
  if (!(gesamt > 0)) return { werte, hinweis: null }
  const proZutat = zutaten.map((z) => {
    const quelle =
      (z.lmId && eigene.get(z.lmId)) ||
      (z.lmId?.startsWith('bls:') ? blsLm(z.lmId.slice(4)) : undefined) ||
      (bls?.has(z.name) ? blsLm(z.name) : undefined) ||
      [...eigene.values()].find((x) => x.name === z.name)
    return { gramm: Math.max(0, z.gramm), w: quelle ? werteFuer(quelle, eigene, tiefe + 1).werte : {} }
  })
  for (const d of NAEHRSTOFFE) {
    let summe = 0
    let bekannt = 0
    let rlo = 0
    let rhi = 0
    for (const z of proZutat) {
      const w = z.w[d.id]
      if (!w) continue
      summe += (z.gramm * w.v) / 100
      bekannt += z.gramm
      rlo += z.gramm * w.r[0]
      rhi += z.gramm * w.r[1]
    }
    // Mindestens 70 % der Zutatenmenge müssen den Wert haben, sonst lieber „unbekannt“
    if (bekannt < gesamt * 0.7 || !(bekannt > 0)) continue
    const fehlt = 1 - bekannt / gesamt
    werte[d.id] = {
      v: (summe / bekannt) * 100,
      h: 'r',
      r: [Math.min(1, rlo / bekannt + fehlt), rhi / bekannt + fehlt],
    }
  }
  return { werte, hinweis: null }
}

function blsLm(name: string): Lebensmittel {
  return { id: `bls:${name}`, name, basis: 'g', kcal100: 0, einheiten: [], quelle: 'liste', genutzt: 0, zuletzt: 0 }
}
