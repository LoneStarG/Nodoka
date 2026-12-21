// Wochenbericht: Zufuhr je Nährstoff im Schnitt über 7, 14 oder 28 Tage, mit
// Spanne („realistisch 35–70 %“) und Erfassungsgrad. Grundlage: docs/naehrstoffe.md,
// Abschnitte 6–8. Alles hier ist eine Schätzung aus den Einträgen, keine Diagnose.
import { HERKUNFT_TEXT, werteFuer, type Herkunft, type Hinweis, type LmWerte } from './mikro'
import { NAEHRSTOFFE, referenz, type NId, type Person, type Referenz } from './naehrstoffe'
import type { Daten, Eintrag, Lebensmittel } from './types'
import { tagVerschieben } from './util'

/** Ein Tag zählt erst, wenn mindestens so viel vom Tagesziel eingetragen ist (eigene Heuristik) */
export const TAG_MIN_ANTEIL = 0.6

export type Status = 'gut' | 'blick' | 'oefter' | 'rahmen' | 'viel' | 'info' | 'praeparat' | 'wenig'

export interface Quelle {
  name: string
  menge: number
}

export interface Ergebnis {
  id: NId
  /** Bewertungszeitraum und davon gezählte Tage */
  zeitraum: number
  tage: number
  genug: boolean
  /** Durchschnitt pro Tag (hochgerechnet auf nicht erfasste Einträge), Spanne */
  mitte: number
  lo: number
  hi: number
  /** Nur aus erfassten Einträgen, ohne Hochrechnung */
  erfasstMenge: number
  /** Anteil der kcal mit bekanntem Wert (0–1) */
  erfasst: number
  /** Zusätzliche Obergrenze durch Produkte ohne Werte, die den Stoff wahrscheinlich enthalten (z. B. Wasser) */
  offenHi: number
  ref: Referenz | null
  status: Status
  /** Größte Lieferanten im Zeitraum */
  quellen: Quelle[]
  /** Anteil je Herkunft an der erfassten Menge */
  herkunft: Partial<Record<Herkunft, number>>
}

export interface Offen {
  lmId: string
  name: string
  lm?: Lebensmittel
  /** Wie oft gegessen und wie viele kcal im Zeitraum */
  anzahl: number
  kcal: number
  hinweis: Hinweis | null
  /** Welche Nährstoffe fehlen (bei Hinweis: die wahrscheinlich enthaltenen) */
  fehlt: NId[]
}

export interface Bericht {
  ergebnisse: Ergebnis[]
  /** Gezählte Tage in den letzten 7 Tagen */
  tage7: number
  /** Schnitt kcal pro gezähltem Tag (7 Tage) */
  kcal7: number
  /** Einträge ohne verwertbare Werte in den letzten 28 Tagen */
  offen: Offen[]
  /** Lebensmittel nach Häufigkeit (28 Tage), für Tipps */
  haeufig: { lm: Lebensmittel; anzahl: number; gramm: number }[]
}

/** Gegessene Menge in g/ml; null, wenn nicht bestimmbar */
export function grammVon(e: Eintrag, lm: Lebensmittel | undefined): number | null {
  if (e.gramm !== undefined && e.gramm > 0) return e.gramm
  if (lm && !lm.nurPortion && e.anzahl && e.anzahl > 0) {
    if (e.einheit === lm.basis) return e.anzahl
    const u = lm.einheiten.find((x) => x.name === e.einheit)
    if (u) return e.anzahl * u.gramm
  }
  if (lm && !lm.nurPortion && lm.kcal100 > 0 && e.kcal > 0) return (e.kcal / lm.kcal100) * 100
  return null
}

/** Lebensmittel zu einem Eintrag: eigenes oder (für BLS) aus der id gebaut */
function lmVon(e: Eintrag, eigene: Map<string, Lebensmittel>): Lebensmittel | undefined {
  if (!e.lmId) return undefined
  const lm = eigene.get(e.lmId)
  if (lm) return lm
  if (e.lmId.startsWith('bls:') || e.lmId.startsWith('liste:') || e.lmId.startsWith('off:'))
    return {
      id: e.lmId,
      name: e.name,
      barcode: e.lmId.startsWith('off:') ? e.lmId.slice(4) : undefined,
      basis: 'g',
      kcal100: 0,
      einheiten: [],
      quelle: 'liste',
      genutzt: 0,
      zuletzt: 0,
    }
  return undefined
}

/** Tagesziel ohne Sport (für die 60-%-Regel) */
function tagesziel(d: Daten): number {
  return d.einstellungen.ziel > 0 ? d.einstellungen.ziel : 2000
}

/** Welche Tage im Zeitraum (bis einschließlich heute) zählen? */
export function gezaehlteTage(d: Daten, bis: string, zeitraum: number): string[] {
  const kcal = new Map<string, number>()
  for (const e of d.eintraege) kcal.set(e.datum, (kcal.get(e.datum) ?? 0) + e.kcal)
  const min = tagesziel(d) * TAG_MIN_ANTEIL
  const tage: string[] = []
  for (let i = 0; i < zeitraum; i++) {
    const t = tagVerschieben(bis, -i)
    if ((kcal.get(t) ?? 0) >= min) tage.push(t)
  }
  return tage
}

interface Posten {
  e: Eintrag
  lm?: Lebensmittel
  gramm: number | null
  w: LmWerte
}

function status(id: NId, mitte: number, hi: number, ref: Referenz | null, art: string, erfasst: number): Status {
  if (art === 'info' || !ref) return 'info'
  if (erfasst < 0.5) return 'wenig'
  const q = mitte / ref.wert
  if (art === 'grenze') return q <= 1 ? 'rahmen' : q <= 1.3 ? 'blick' : 'viel'
  if (q >= 0.9) return 'gut'
  if (q >= 0.67) return 'blick'
  // Spanne reicht bis zum Ziel → eher „im Blick behalten“ statt „öfter einbauen“
  return hi / ref.wert >= 1 || id === 'VITE' ? 'blick' : 'oefter'
}

export function bericht(d: Daten, p: Person | null, bis: string): Bericht {
  const eigene = new Map(d.lebensmittel.map((x) => [x.id, x]))
  const cache = new Map<string, LmWerte>()
  const werte = (lm: Lebensmittel | undefined): LmWerte => {
    if (!lm) return { werte: {}, hinweis: null }
    let w = cache.get(lm.id)
    if (!w) {
      w = werteFuer(lm, eigene)
      cache.set(lm.id, w)
    }
    return w
  }

  const tage28 = new Set(gezaehlteTage(d, bis, 28))
  const posten = new Map<string, Posten[]>()
  for (const e of d.eintraege) {
    if (!tage28.has(e.datum)) continue
    const lm = lmVon(e, eigene)
    const liste = posten.get(e.datum) ?? []
    liste.push({ e, lm, gramm: grammVon(e, lm), w: werte(lm) })
    posten.set(e.datum, liste)
  }

  const tage7 = gezaehlteTage(d, bis, 7)
  const kcal7 = tage7.length
    ? tage7.reduce((s, t) => s + (posten.get(t) ?? []).reduce((a, x) => a + x.e.kcal, 0), 0) / tage7.length
    : 0

  const ergebnisse: Ergebnis[] = NAEHRSTOFFE.map((def) => {
    const tage = gezaehlteTage(d, bis, def.tage)
    let summe = 0
    /** Nur aus Einträgen mit kcal (für die Hochrechnung pro kcal; Wasser zählt nicht mit) */
    let summeKcal = 0
    let varLo = 0
    let varHi = 0
    let kcalBekannt = 0
    let kcalGesamt = 0
    let offenHi = 0
    const quellen = new Map<string, number>()
    const herkunft: Partial<Record<Herkunft, number>> = {}
    for (const t of tage)
      for (const x of posten.get(t) ?? []) {
        kcalGesamt += x.e.kcal
        const w = x.w.werte[def.id]
        if (w && x.gramm !== null) {
          const menge = (x.gramm * w.v) / 100
          summe += menge
          if (x.e.kcal > 0) summeKcal += menge
          varLo += (menge * w.r[0]) ** 2
          varHi += (menge * w.r[1]) ** 2
          kcalBekannt += x.e.kcal
          quellen.set(x.e.name, (quellen.get(x.e.name) ?? 0) + menge)
          herkunft[w.h] = (herkunft[w.h] ?? 0) + menge
        } else {
          const typ = x.w.hinweis?.typisch[def.id]
          if (typ && x.gramm !== null) offenHi += (x.gramm * typ[1]) / 100
        }
      }
    const n = tage.length || 1
    const erfasst = kcalGesamt > 0 ? kcalBekannt / kcalGesamt : 0
    const bekannt = summe / n
    // Hochrechnung auf Einträge ohne Wert mit der Dichte der erfassten (pro kcal)
    const unbekanntKcal = (kcalGesamt - kcalBekannt) / n
    const dichte = kcalBekannt > 0 ? summeKcal / kcalBekannt : 0
    const hoch = unbekanntKcal * dichte
    // Fehler der einzelnen Werte gleichen sich teils aus (Wurzel der Quadratsumme);
    // dazu 10 % für Portionsgrößen und systematische Abweichungen (eigene Annahme)
    const dLo = Math.sqrt(varLo) / n + 0.1 * bekannt
    const dHi = Math.sqrt(varHi) / n + 0.1 * bekannt
    // Jodsalz im Haushalt fehlt in den Einträgen: ca. 20 µg Jod pro g, bei 1,5–3 g Salz am Tag
    const jod = def.id === 'ID' ? (p?.gp.jodsalz === 'ja' ? [30, 60] : p?.gp.jodsalz === 'nein' ? [0, 0] : [0, 60]) : [0, 0]
    const mitte = bekannt + hoch + jod[0]
    const lo = Math.max(0, bekannt - dLo)
    const hi = bekannt + dHi + hoch * 1.5 + offenHi / n + jod[1]
    const ref = p ? referenz(def.id, p, kcal7) : null
    const genug = tage.length >= def.minTage
    const praep = p?.gp.praeparate?.includes(def.id)
    const st: Status = !genug ? 'wenig' : praep ? 'praeparat' : status(def.id, mitte, hi, ref, def.art, erfasst)
    return {
      id: def.id,
      zeitraum: def.tage,
      tage: tage.length,
      genug,
      mitte,
      lo,
      hi,
      erfasstMenge: bekannt,
      erfasst,
      offenHi: offenHi / n,
      ref,
      status: st,
      quellen: [...quellen.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([name, menge]) => ({ name, menge: menge / n })),
      herkunft,
    }
  })

  // „Nicht mitgerechnet“: Einträge der letzten 28 Tage ohne Werte für die wichtigen Nährstoffe
  const offen = new Map<string, Offen>()
  const haeufig = new Map<string, { lm: Lebensmittel; anzahl: number; gramm: number }>()
  for (const liste of posten.values())
    for (const x of liste) {
      if (x.lm && eigene.has(x.lm.id) && x.gramm !== null) {
        const h = haeufig.get(x.lm.id) ?? { lm: x.lm, anzahl: 0, gramm: 0 }
        h.anzahl++
        h.gramm += x.gramm
        haeufig.set(x.lm.id, h)
      }
      const hinweis = x.w.hinweis
      const kern: NId[] = hinweis
        ? (Object.keys(hinweis.typisch) as NId[]).filter((id) => !x.w.werte[id])
        : (['MG', 'CA', 'FE', 'FIBT'] as NId[]).filter((id) => !x.w.werte[id])
      const zuWenig = hinweis ? kern.length > 0 : kern.length === 4 && x.e.kcal >= 20
      if (!zuWenig) continue
      const key = x.e.lmId ?? `name:${x.e.name}`
      const o = offen.get(key) ?? { lmId: key, name: x.e.name, lm: x.lm, anzahl: 0, kcal: 0, hinweis, fehlt: kern }
      o.anzahl++
      o.kcal += x.e.kcal
      offen.set(key, o)
    }

  return {
    ergebnisse,
    tage7: tage7.length,
    kcal7,
    offen: [...offen.values()].sort((a, b) => Number(!!b.hinweis) - Number(!!a.hinweis) || b.kcal - a.kcal),
    haeufig: [...haeufig.values()].sort((a, b) => b.anzahl - a.anzahl),
  }
}

export { HERKUNFT_TEXT }
