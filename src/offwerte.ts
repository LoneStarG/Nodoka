// Nährwerte und Kategorien aus Open Food Facts (Lizenz ODbL) für den Gesundheits-Tab.
// Klein gehalten, weil off.ts es beim Scannen braucht.
import { NAEHRSTOFFE } from './naehrstoffe'
import type { Mikro, MikroHerkunft } from './types'

function num(v: unknown): number | undefined {
  const n = typeof v === 'string' ? Number(v) : typeof v === 'number' ? v : NaN
  return Number.isFinite(n) ? n : undefined
}

/**
 * Höchstens 4 gültige Stellen → vermutlich vom Etikett abgetippt; mehr → von OFF aus der
 * Zutatenliste geschätzt (z. B. 8,36779150390625 mg). Siehe docs/naehrstoffe.md, Abschnitt 8.
 */
function wirktGerundet(wert: number): boolean {
  return wert === 0 || Number(wert.toPrecision(4)) === Number(wert.toPrecision(12))
}

/** Mikronährstoffe aus OFF-„nutriments“ (Werte dort in g pro 100 g) */
export function offMikro(nutriments: Record<string, unknown> | undefined): Mikro | undefined {
  if (!nutriments) return undefined
  const m: Mikro = {}
  for (const d of NAEHRSTOFFE) {
    let summe = 0
    let gefunden = false
    let gerundet = true
    for (const feld of d.off) {
      const v = num(nutriments[`${feld}_100g`])
      if (v === undefined || v < 0) continue
      gefunden = true
      summe += v
      if (!wirktGerundet(v * d.offFaktor)) gerundet = false
      if (d.id === 'FOL') break // vitamin-b9 und folates sind dasselbe
    }
    if (!gefunden) continue
    const wert = summe * d.offFaktor
    if (!(wert <= d.max100)) continue // Einheitenfehler
    // Ballaststoffe, Salz, gesättigte Fette, Zucker stehen fast immer auf dem Etikett
    const h: MikroHerkunft = d.gruppe === 'basis' || gerundet ? 'e' : 'o'
    m[d.id] = [Math.round(wert * 1000) / 1000, h]
  }
  return Object.keys(m).length ? m : undefined
}

/** Kategorien für die Zuordnung zu BLS; die genauesten stehen hinten und bleiben erhalten */
export function kategorienKuerzen(tags: unknown): string[] | undefined {
  if (!Array.isArray(tags)) return undefined
  const t = tags.filter((x): x is string => typeof x === 'string' && /^[a-z]{2}:[^\s]{1,80}$/.test(x)).slice(-12)
  return t.length ? t : undefined
}

