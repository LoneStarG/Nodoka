// Markenprodukte aus Open Food Facts (https://openfoodfacts.org, Lizenz ODbL)
// zum Suchen ohne Internet. public/produkte.txt enthält rund 240.000 Produkte,
// die in Deutschland oder Österreich verkauft werden, sortiert nach Beliebtheit.
// Erzeugt mit tools/produkte_bauen.py. Wird erst beim Suchen geladen und danach
// vom Service Worker zwischengespeichert.
import type { Einheit, Lebensmittel } from './types'
import { normal } from './util'

/** Stand des Datenexports – bei neuer produkte.txt ändern, damit Handys neu laden */
export const PRODUKTE_STAND = '2026-12-21'

let text = ''
/** Anfang jeder Zeile in `text` */
let starts: Int32Array | null = null
/** Name + Marke je Zeile, normalisiert, mit \n getrennt (gleiche Zeilenfolge) */
let such = ''
let suchStarts: Int32Array | null = null
let laeuft: Promise<void> | null = null

function zeilenAnfaenge(s: string): Int32Array {
  let n = 1
  for (let i = s.indexOf('\n'); i !== -1; i = s.indexOf('\n', i + 1)) n++
  const a = new Int32Array(n)
  let k = 1
  for (let i = s.indexOf('\n'); i !== -1; i = s.indexOf('\n', i + 1)) a[k++] = i + 1
  return a
}

export function produkteGeladen(): boolean {
  return starts !== null
}

/** Lädt die Produktliste einmal (danach aus dem Zwischenspeicher, auch offline). */
export function produkteLaden(): Promise<void> {
  laeuft ??= fetch(`${import.meta.env.BASE_URL}produkte.txt?v=${PRODUKTE_STAND}`)
    .then((r) => {
      if (!r.ok) throw new Error(`Fehler ${r.status}`)
      return r.text()
    })
    .then((t) => {
      const zeilen = t.split('\n')
      const s = normal(
        zeilen
          .map((z) => {
            const f = z.split('\t', 3)
            return `${f[1] ?? ''} ${f[2] ?? ''}`.replace(/\n/g, ' ')
          })
          .join('\n'),
      )
      text = t
      starts = zeilenAnfaenge(t)
      such = s
      suchStarts = zeilenAnfaenge(s)
    })
    .catch((e) => {
      laeuft = null // beim nächsten Mal neu versuchen
      throw e
    })
  return laeuft
}

function zeile(i: number): string {
  const a = starts!
  const ende = i + 1 < a.length ? a[i + 1] - 1 : text.length
  return text.slice(a[i], ende)
}

function zahlOder(s: string | undefined): number | undefined {
  if (!s) return undefined
  const n = Number(s)
  return Number.isFinite(n) ? n : undefined
}

/** Eine Zeile der Datei in ein Lebensmittel umwandeln (gleiche id wie bei der Online-Abfrage) */
function umwandeln(z: string): Lebensmittel {
  const [code, name, marke, kcal, e, f, kh, portion, packung, ml] = z.split('\t')
  const einheiten: Einheit[] = []
  const p = zahlOder(portion)
  if (p) einheiten.push({ name: 'Portion', gramm: p })
  const pk = zahlOder(packung)
  if (pk && pk !== p) einheiten.push({ name: 'Packung', gramm: pk })
  return {
    id: `off:${code}`,
    name,
    marke: marke || undefined,
    barcode: code,
    basis: ml === '1' ? 'ml' : 'g',
    kcal100: Number(kcal),
    e100: zahlOder(e),
    f100: zahlOder(f),
    kh100: zahlOder(kh),
    einheiten,
    quelle: 'scan',
    genutzt: 0,
    zuletzt: 0,
  }
}

/** Zeilennummer zu einer Stelle in `such` */
function zeileVon(pos: number): number {
  const a = suchStarts!
  let lo = 0
  let hi = a.length - 1
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1
    if (a[m] <= pos) lo = m
    else hi = m - 1
  }
  return lo
}

/** Sucht in Name und Marke; alle Wörter müssen vorkommen. Beliebte Produkte zuerst. */
export function produkteSuche(eingabe: string, ohne: Set<string>, max = 40): Lebensmittel[] {
  if (!suchStarts) return []
  const woerter = normal(eingabe).split(/\s+/).filter(Boolean)
  if (!woerter.length) return []
  // längstes Wort zuerst suchen: am seltensten
  const leit = [...woerter].sort((a, b) => b.length - a.length)[0]
  const a = suchStarts
  const treffer: { i: number; rang: number }[] = []
  let pos = such.indexOf(leit)
  while (pos !== -1 && treffer.length < 3000) {
    const i = zeileVon(pos)
    const ende = i + 1 < a.length ? a[i + 1] - 1 : such.length
    const z = such.slice(a[i], ende)
    if (woerter.every((w) => z.includes(w))) {
      // Name beginnt mit dem ersten Suchwort → weiter nach vorn; sonst Beliebtheit (= Zeilenfolge)
      const vorn = z.startsWith(woerter[0]) ? 0 : z.includes(` ${woerter[0]}`) ? 1 : 2
      treffer.push({ i, rang: vorn * 1e7 + i })
    }
    pos = such.indexOf(leit, ende + 1)
  }
  const liste: Lebensmittel[] = []
  for (const t of treffer.sort((x, y) => x.rang - y.rang)) {
    const lm = umwandeln(zeile(t.i))
    if (!ohne.has(lm.id)) liste.push(lm)
    if (liste.length >= max) break
  }
  return liste
}

/** Produkt zum Strichcode aus der Offline-Liste, null wenn nicht enthalten */
export function produktOffline(code: string): Lebensmittel | null {
  if (!starts || !/^\d+$/.test(code)) return null
  // UPC-A (12 Stellen) steht oft als EAN-13 mit führender 0 in der Datenbank
  const varianten = [code, `0${code}`, code.replace(/^0+/, '')]
  let p = -1
  for (const v of varianten) {
    p = text.startsWith(`${v}\t`) ? 0 : text.indexOf(`\n${v}\t`)
    if (p !== -1) break
  }
  if (p === -1) return null
  const anfang = p === 0 ? 0 : p + 1
  const ende = text.indexOf('\n', anfang)
  return umwandeln(text.slice(anfang, ende === -1 ? text.length : ende))
}
