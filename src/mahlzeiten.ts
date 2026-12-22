// Mahlzeiten: vier Vorgaben, die jede Person umbenennen, sortieren, entfernen und ergänzen kann.
//
// Gespeichert (Daten.mahlzeiten) wird nur, was von den Vorgaben abweicht. So gibt es ohne
// Änderung nichts abzugleichen, und zwei Geräte überschreiben sich nicht gegenseitig.
// Löschen gilt ab dem Löschtag (`weg`): Frühere Tage zeigen die Mahlzeit und ihre Einträge unverändert.
import type { Daten, Eintrag, Mahlzeit, MahlzeitDef } from './types'
import { MAHLZEITEN } from './types'
import { normal } from './util'

/** Überschrift für Einträge, deren Mahlzeit dieses Gerät nicht kennt */
export const UNBEKANNT = 'Weitere Mahlzeiten'

/** Alle Mahlzeiten in ihrer Reihenfolge, auch entfernte */
export function alleMahlzeiten(d: Daten): MahlzeitDef[] {
  const eigene = new Map(d.mahlzeiten.map((m) => [m.id, m]))
  const vorgaben = MAHLZEITEN.map((m, pos): MahlzeitDef => eigene.get(m.id) ?? { ...m, pos })
  const ids = new Set(MAHLZEITEN.map((m) => m.id))
  const alle = [...vorgaben, ...d.mahlzeiten.filter((m) => !ids.has(m.id))].sort((a, b) => a.pos - b.pos)
  // Haben zwei Geräte gleichzeitig alles entfernt, bleiben die Vorgaben sichtbar
  if (alle.every((m) => m.weg)) return alle.map((m) => (ids.has(m.id) ? { ...m, weg: undefined } : m))
  return alle
}

/** Gibt es die Mahlzeit an diesem Tag? */
export function giltAm(m: MahlzeitDef, datum: string): boolean {
  return !m.weg || datum < m.weg
}

/** Mahlzeiten, in die man an diesem Tag eintragen kann */
export function aktiveMahlzeiten(d: Daten, datum: string): MahlzeitDef[] {
  return alleMahlzeiten(d).filter((m) => giltAm(m, datum))
}

/** Abschnitte eines Tages: Mahlzeiten, die da gelten (aktiv), und solche, in denen trotzdem etwas steht */
export function tagesAbschnitte(
  d: Daten,
  datum: string,
  tag: Eintrag[],
): { m: MahlzeitDef; aktiv: boolean; liste: Eintrag[] }[] {
  const alle = alleMahlzeiten(d)
  const bekannt = new Set(alle.map((m) => m.id))
  const abschnitte = alle.map((m) => ({ m, aktiv: giltAm(m, datum), liste: tag.filter((e) => e.mahlzeit === m.id) }))
  const rest = tag.filter((e) => !bekannt.has(e.mahlzeit))
  if (rest.length) abschnitte.push({ m: { id: '_unbekannt', name: UNBEKANNT, pos: Infinity }, aktiv: false, liste: rest })
  return abschnitte.filter((a) => a.aktiv || a.liste.length)
}

/** Passende Mahlzeit des Tages zur jetzigen Uhrzeit */
export function mahlzeitJetzt(d: Daten, datum: string, stunde = new Date().getHours()): Mahlzeit {
  const uebliche = stunde < 10 ? 'frueh' : stunde < 15 ? 'mittag' : stunde < 17 ? 'snack' : stunde < 22 ? 'abend' : 'snack'
  const aktive = aktiveMahlzeiten(d, datum)
  if (aktive.some((m) => m.id === uebliche)) return uebliche
  // Übliche Mahlzeit entfernt: nach Reihenfolge über den Tag (6–22 Uhr) verteilen
  const i = Math.floor(((stunde - 6) / 16) * aktive.length)
  return aktive[Math.min(aktive.length - 1, Math.max(0, i))].id
}

/** Gibt es den Namen schon (Groß-/Kleinschreibung egal)? */
export function mitNamen(liste: MahlzeitDef[], name: string): MahlzeitDef | undefined {
  const n = normal(name.trim())
  return liste.find((m) => normal(m.name) === n)
}
