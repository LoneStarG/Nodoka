// Wochendepot: Was an fertigen Tagen vom Tagesziel übrig blieb, bleibt bis Sonntag frei.
// Gezeigt werden nur Werte ab 0, gerechnet wird aber mit der ganzen Woche: Ein Tag über
// dem Ziel zählt voll dagegen. supabase/freunde.sql rechnet für Freunde genauso (wochendepot()).
import { sportKcal } from './store'
import type { Daten } from './types'
import { alsDatum, heute, tagVerschieben } from './util'
import { TAG_MIN_ANTEIL, zielAm, zielwerteAm } from './zielzeit'

export interface Depot {
  /** Beim Zunehmen zählt umgekehrt, was über dem Ziel gegessen wurde: der Vorsprung */
  zunehmen: boolean
  /** kcal im Depot, nie negativ */
  kcal: number
  /** false: Die Woche liegt insgesamt auf der falschen Seite des Ziels */
  ausgeglichen: boolean
  /** So viel hat heute schon aus dem Depot gebraucht (nicht beim Zunehmen) */
  heuteGenutzt: number
  /** Fertige Tage, die wegen zu weniger Einträge nicht mitzählen */
  lueckenhaft: string[]
}

/** Montag der Woche, in der dieser Tag liegt */
export function montagVon(datum: string): string {
  return tagVerschieben(datum, -((alsDatum(datum).getDay() + 6) % 7))
}

/** Stand am Ende dieses Tages, für heute und spätere Tage der Stand von jetzt */
export function wochendepot(d: Daten, datum: string): Depot {
  const h = heute()
  const montag = montagVon(datum)
  const kcal = new Map<string, number>()
  for (const e of d.eintraege) if (e.datum >= montag && e.datum <= datum) kcal.set(e.datum, (kcal.get(e.datum) ?? 0) + e.kcal)

  // Summe aus Ziel − gegessen
  let bilanz = 0
  let heuteUeber = 0
  const lueckenhaft: string[] = []
  for (let t = montag; t <= datum && t <= h; t = tagVerschieben(t, 1)) {
    const gegessen = kcal.get(t) ?? 0
    const ohneSport = zielAm(d, t)
    const rest = ohneSport + sportKcal(d, t) - gegessen
    if (t === h) {
      // Der heutige Tag läuft noch: Was übrig ist, zählt erst morgen
      heuteUeber = Math.max(0, -rest)
      bilanz -= heuteUeber
    } else if (gegessen >= ohneSport * TAG_MIN_ANTEIL) bilanz += rest
    else if (gegessen > 0) lueckenhaft.push(t)
  }

  const zunehmen = (zielwerteAm(d, datum).plan ?? 0) > 0
  const stand = Math.round(zunehmen ? -bilanz : bilanz)
  return {
    zunehmen,
    kcal: Math.max(0, stand),
    ausgeglichen: stand >= 0,
    heuteGenutzt: zunehmen ? 0 : Math.round(Math.min(heuteUeber, Math.max(0, bilanz + heuteUeber))),
    lueckenhaft,
  }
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
