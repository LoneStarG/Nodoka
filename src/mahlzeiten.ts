// Mahlzeiten: vier Vorgaben, die jede Person umbenennen, sortieren, entfernen und ergänzen kann.
//
// Gespeichert (Daten.mahlzeiten) wird nur, was von den Vorgaben abweicht. So gibt es ohne
// Änderung nichts abzugleichen, und zwei Geräte überschreiben sich nicht gegenseitig.
// Entfernte Mahlzeiten bleiben mit `weg` erhalten: Tage mit alten Einträgen zeigen sie weiter an.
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
  if (alle.every((m) => m.weg)) return alle.map((m) => (ids.has(m.id) ? { ...m, weg: false } : m))
  return alle
}

/** Mahlzeiten, in die man eintragen kann */
export function aktiveMahlzeiten(d: Daten): MahlzeitDef[] {
  return alleMahlzeiten(d).filter((m) => !m.weg)
}

/** Abschnitte im Tagebuch: aktive Mahlzeiten und solche, in denen an diesem Tag noch etwas steht */
export function tagesAbschnitte(d: Daten, tag: Eintrag[]): { m: MahlzeitDef; liste: Eintrag[] }[] {
  const alle = alleMahlzeiten(d)
  const bekannt = new Set(alle.map((m) => m.id))
  const abschnitte = alle.map((m) => ({ m, liste: tag.filter((e) => e.mahlzeit === m.id) }))
  const rest = tag.filter((e) => !bekannt.has(e.mahlzeit))
  if (rest.length) abschnitte.push({ m: { id: '_unbekannt', name: UNBEKANNT, pos: Infinity, weg: true }, liste: rest })
  return abschnitte.filter((a) => !a.m.weg || a.liste.length)
}

/** Passende Mahlzeit zur Uhrzeit */
export function mahlzeitJetzt(d: Daten, stunde = new Date().getHours()): Mahlzeit {
  const uebliche = stunde < 10 ? 'frueh' : stunde < 15 ? 'mittag' : stunde < 17 ? 'snack' : stunde < 22 ? 'abend' : 'snack'
  const aktive = aktiveMahlzeiten(d)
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
