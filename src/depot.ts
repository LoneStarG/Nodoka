// Wochendepot: Was an fertigen Tagen vom Tagesziel übrig blieb, bleibt bis Sonntag frei.
// Gezeigt werden nur Werte ab 0, gerechnet wird aber mit der ganzen Woche: Ein Tag über
// dem Ziel zählt voll dagegen. Ohne lückenlose Einträge seit Montag gibt es kein Depot.
// supabase/freunde.sql rechnet für Freunde genauso (wochendepot()).
import { sportKcal } from './store'
import type { Daten } from './types'
import { alsDatum, heute, tagVerschieben } from './util'
import { TAG_MIN_ANTEIL, zielAm, zielwerteAm } from './zielzeit'

export interface Depot {
  /** Beim Zunehmen zählt umgekehrt, was über dem Ziel gegessen wurde: der Vorsprung */
  zunehmen: boolean
  /** kcal im Depot, immer über 0 */
  kcal: number
  /** So viel hat heute schon aus dem Depot gebraucht (nicht beim Zunehmen) */
  heuteGenutzt: number
}

/** Montag der Woche, in der dieser Tag liegt */
export function montagVon(datum: string): string {
  return tagVerschieben(datum, -((alsDatum(datum).getDay() + 6) % 7))
}

/**
 * Stand am Ende dieses Tages, für heute und spätere Tage der Stand von jetzt. null, wenn nichts im
 * Depot ist oder ein fertiger Tag dieser Woche nicht ausgefüllt ist (unter TAG_MIN_ANTEIL des Ziels).
 */
export function wochendepot(d: Daten, datum: string): Depot | null {
  const h = heute()
  const montag = montagVon(datum)
  const sonntag = tagVerschieben(montag, 6)
  const kcal = new Map<string, number>()
  for (const e of d.eintraege) if (e.datum >= montag && e.datum <= sonntag) kcal.set(e.datum, (kcal.get(e.datum) ?? 0) + e.kcal)

  // Summe aus Ziel − gegessen
  let bilanz = 0
  let heuteUeber = 0
  for (let t = montag; t <= sonntag && t <= h; t = tagVerschieben(t, 1)) {
    const gegessen = kcal.get(t) ?? 0
    const ohneSport = zielAm(d, t)
    // Eine Lücke gilt für die ganze Woche, auch beim Zurückblättern auf Tage davor
    if (t < h && gegessen < ohneSport * TAG_MIN_ANTEIL) return null
    if (t > datum) continue
    const rest = ohneSport + sportKcal(d, t) - gegessen
    if (t < h) bilanz += rest
    else {
      // Der heutige Tag läuft noch: Was übrig ist, zählt erst morgen
      heuteUeber = Math.max(0, -rest)
      bilanz -= heuteUeber
    }
  }

  const zunehmen = (zielwerteAm(d, datum).plan ?? 0) > 0
  const stand = Math.round(zunehmen ? -bilanz : bilanz)
  return stand > 0 ? { zunehmen, kcal: stand, heuteGenutzt: zunehmen ? 0 : Math.round(heuteUeber) } : null
}

/** Farbe je Überschreitung des Tagesziels; dazwischen fließend. Die Farben stehen in styles.css. */
export const FARBSTUFEN: [anteil: number, farbe: string][] = [
  [0, '--gruen'],
  [0.02, '--ueber-2'],
  [0.04, '--ueber-4'],
  [0.08, '--ueber-8'],
  [0.11, '--ueber-11'],
]

/** Farbe für einen Tag über dem Ziel, sonst undefined (grün). Beim Zunehmen ist mehr als das Ziel kein Fehler. */
export function ueberFarbe(kcal: number, ziel: number, plan: number | undefined): string | undefined {
  const ueber = kcal / ziel - 1
  if (!(ueber > 0) || (plan ?? 0) > 0) return undefined
  const i = FARBSTUFEN.findIndex(([a]) => ueber < a)
  if (i < 0) return `var(${FARBSTUFEN[FARBSTUFEN.length - 1][1]})`
  const [a0, von] = FARBSTUFEN[i - 1]
  const [a1, bis] = FARBSTUFEN[i]
  return `color-mix(in oklab, var(${bis}) ${(((ueber - a0) / (a1 - a0)) * 100).toFixed(1)}%, var(${von}))`
}
