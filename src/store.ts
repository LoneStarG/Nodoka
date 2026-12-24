// Datenspeicher: alles liegt lokal auf dem Gerät (localStorage), auch mit Konto.
// Die App greift nur über die Funktionen hier auf die Daten zu. Ist ein Konto
// angemeldet, gleicht sync.ts die Änderungen im Hintergrund mit dem Server ab.
import { useSyncExternalStore } from 'react'
import type { Profil } from './energie'
import type { GesundheitsProfil } from './naehrstoffe'
import { istEigenesZiel, type EigenesZiel } from './ziel'
import { MAHLZEITEN } from './types'
import { heute } from './util'
import { abHeute, einsetzen, istZielAbschnitt, spiegeln, type ZielAbschnitt, type ZielWerte, zielwerteAm } from './zielzeit'
import type { Daten, Eintrag, Gruppe, Lebensmittel, MahlzeitDef, SportEintrag, SportFavorit } from './types'

const SCHLUESSEL = 'kcal-tracker-daten-v1'

function leer(): Daten {
  return {
    version: 1,
    lebensmittel: [],
    eintraege: [],
    gewichte: {},
    schritte: {},
    einstellungen: { ziel: 2000 },
    sport: [],
    gruppen: [],
    sportFavoriten: [],
    mahlzeiten: [],
    zielAbschnitte: [],
  }
}

function mahlzeitGueltig(m: Partial<MahlzeitDef> | null): m is MahlzeitDef {
  return !!m && typeof m.id === 'string' && typeof m.name === 'string' && Number.isFinite(m.pos)
}

function pruefen(roh: unknown): Daten | null {
  if (!roh || typeof roh !== 'object') return null
  const d = roh as Partial<Daten>
  if (!Array.isArray(d.lebensmittel) || !Array.isArray(d.eintraege)) return null
  const ziel = Number(d.einstellungen?.ziel)
  return {
    version: 1,
    lebensmittel: d.lebensmittel,
    eintraege: d.eintraege,
    // fehlt in Sicherungen aus der ersten Version
    gewichte: d.gewichte && typeof d.gewichte === 'object' ? d.gewichte : {},
    // fehlt in Daten vor der Schritte-Übertragung
    schritte: d.schritte && typeof d.schritte === 'object' && !Array.isArray(d.schritte) ? d.schritte : {},
    einstellungen: {
      ziel: ziel > 0 ? ziel : 2000,
      ...(d.einstellungen?.profil && typeof d.einstellungen.profil === 'object' ? { profil: d.einstellungen.profil } : {}),
      ...(d.einstellungen?.gesundheit && typeof d.einstellungen.gesundheit === 'object'
        ? { gesundheit: d.einstellungen.gesundheit }
        : {}),
      ...(Array.isArray(d.einstellungen?.ziele) ? { ziele: d.einstellungen.ziele.filter(istEigenesZiel) } : {}),
    },
    // fehlt in Sicherungen vor dem Sport-Tagebuch
    sport: Array.isArray(d.sport) ? d.sport : [],
    // fehlt in Sicherungen vor den Favoriten-Gruppen
    gruppen: Array.isArray(d.gruppen) ? d.gruppen : [],
    // fehlt in Sicherungen vor den Sport-Favoriten
    sportFavoriten: Array.isArray(d.sportFavoriten) ? d.sportFavoriten : [],
    // fehlt in Sicherungen vor den eigenen Mahlzeiten
    mahlzeiten: Array.isArray(d.mahlzeiten) ? d.mahlzeiten.filter(mahlzeitGueltig) : [],
    // fehlt in Daten vor den Zeitabschnitten
    zielAbschnitte: Array.isArray(d.zielAbschnitte) ? d.zielAbschnitte.filter(istZielAbschnitt) : [],
  }
}

function laden(): Daten {
  try {
    const text = localStorage.getItem(SCHLUESSEL)
    if (text) return pruefen(JSON.parse(text)) ?? leer()
  } catch {
    // kaputte Daten → leer starten
  }
  return leer()
}

let daten = laden()
const hoerer = new Set<() => void>()

/** Wird bei jeder Änderung aus der App aufgerufen (für den Abgleich mit dem Server) */
let beiAenderung: ((alt: Daten, neu: Daten) => void) | null = null
export function aenderungenBeobachten(fn: (alt: Daten, neu: Daten) => void) {
  beiAenderung = fn
}

function aendern(fn: (d: Daten) => Daten, vomServer = false) {
  const alt = daten
  daten = fn(daten)
  if (!vomServer) beiAenderung?.(alt, daten)
  try {
    localStorage.setItem(SCHLUESSEL, JSON.stringify(daten))
  } catch (e) {
    console.error('Speichern fehlgeschlagen', e)
  }
  hoerer.forEach((h) => h())
}

export function useDaten(): Daten {
  return useSyncExternalStore(
    (h) => {
      hoerer.add(h)
      return () => hoerer.delete(h)
    },
    () => daten,
  )
}

export function holeDaten(): Daten {
  return daten
}

/** Lebensmittel anlegen oder ersetzen (gleiche id) */
export function lmSpeichern(lm: Lebensmittel) {
  aendern((d) => {
    const gibt = d.lebensmittel.some((x) => x.id === lm.id)
    return {
      ...d,
      lebensmittel: gibt ? d.lebensmittel.map((x) => (x.id === lm.id ? lm : x)) : [...d.lebensmittel, lm],
    }
  })
}

export function lmLoeschen(id: string) {
  aendern((d) => ({ ...d, lebensmittel: d.lebensmittel.filter((x) => x.id !== id) }))
}

export function eintragSpeichern(e: Eintrag) {
  aendern((d) => {
    const gibt = d.eintraege.some((x) => x.id === e.id)
    return { ...d, eintraege: gibt ? d.eintraege.map((x) => (x.id === e.id ? e : x)) : [...d.eintraege, e] }
  })
}

export function eintragLoeschen(id: string) {
  aendern((d) => ({ ...d, eintraege: d.eintraege.filter((x) => x.id !== id) }))
}

/** Mehrere Einträge auf einmal (z. B. eine Favoriten-Gruppe) */
export function eintraegeSpeichern(neu: Eintrag[]) {
  if (!neu.length) return
  aendern((d) => ({ ...d, eintraege: [...d.eintraege, ...neu] }))
}

export function gruppeSpeichern(g: Gruppe) {
  aendern((d) => {
    const gibt = d.gruppen.some((x) => x.id === g.id)
    return { ...d, gruppen: gibt ? d.gruppen.map((x) => (x.id === g.id ? g : x)) : [...d.gruppen, g] }
  })
}

export function gruppeLoeschen(id: string) {
  aendern((d) => ({ ...d, gruppen: d.gruppen.filter((x) => x.id !== id) }))
}

/** Mahlzeiten anlegen oder ersetzen (gleiche id) */
export function mahlzeitenSpeichern(neu: MahlzeitDef[]) {
  if (!neu.length) return
  aendern((d) => {
    const ids = new Set(neu.map((m) => m.id))
    return { ...d, mahlzeiten: [...d.mahlzeiten.filter((m) => !ids.has(m.id)), ...neu] }
  })
}

/** Mahlzeit ab heute löschen. Nur eine eigene, nie benutzte verschwindet ganz (z. B. nach einem Vertipper). */
export function mahlzeitEntfernen(m: MahlzeitDef) {
  if (MAHLZEITEN.some((x) => x.id === m.id) || daten.eintraege.some((e) => e.mahlzeit === m.id))
    mahlzeitenSpeichern([{ ...m, weg: heute() }])
  else aendern((d) => ({ ...d, mahlzeiten: d.mahlzeiten.filter((x) => x.id !== m.id) }))
}

/** Gewicht für einen Tag setzen; null löscht den Eintrag */
export function gewichtSetzen(datum: string, kg: number | null) {
  aendern((d) => {
    const gewichte = { ...d.gewichte }
    if (kg === null) delete gewichte[datum]
    else gewichte[datum] = kg
    return { ...d, gewichte }
  })
}

/** Alle vom Handy übertragenen Schritte löschen */
export function schritteLoeschen() {
  aendern((d) => ({ ...d, schritte: {} }))
}

/**
 * Neues Tagesziel ab heute; frühere Tage behalten ihr Ziel. Ohne `plan` (nur eine Zahl eingetippt)
 * ist nicht bekannt, ob das noch Abnehmen oder Halten ist: Der Abschnitt heißt dann „Eigenes Tagesziel“.
 */
export function zielSetzen(ziel: number, plan?: number) {
  aendern((d) => {
    const bisher = zielwerteAm(d, heute())
    if (plan === undefined && bisher.ziel === ziel) return d
    return spiegeln({ ...d, zielAbschnitte: abHeute(d, { ziel, plan }) })
  })
}

/** Zeitabschnitt anlegen oder (mit `alt`) ändern, siehe einsetzen() */
export function zielAbschnittSpeichern(werte: ZielWerte, von: string, bis?: string, alt?: ZielAbschnitt) {
  aendern((d) => spiegeln({ ...d, zielAbschnitte: einsetzen(d, werte, von, bis, alt) }))
}

/** Danach gilt in dieser Zeit der Abschnitt davor (beim ersten: der danach) */
export function zielAbschnittLoeschen(id: string) {
  aendern((d) => spiegeln({ ...d, zielAbschnitte: d.zielAbschnitte.filter((x) => x.id !== id) }))
}

/** Hat ein geplanter Abschnitt begonnen? Dann die Werte von heute in die Einstellungen übernehmen. */
export function zielNachziehen() {
  if (spiegeln(daten) !== daten) aendern(spiegeln)
}

/** Änderungen vom Server übernehmen (werden nicht wieder hochgeladen) */
export function serverAenderungen(fn: (d: Daten) => Daten) {
  aendern((d) => pruefen(fn(d)) ?? d, true)
}

/** Alle Daten auf diesem Gerät löschen (beim Abmelden) */
export function lokalLeeren() {
  aendern(() => leer(), true)
}

export function profilSetzen(profil: Profil) {
  // Die Richtung (plan) gehört zum Zeitabschnitt und ändert sich nur über zielSetzen()
  aendern((d) => spiegeln({ ...d, einstellungen: { ...d.einstellungen, profil } }))
}

export function gesundheitSetzen(gesundheit: GesundheitsProfil) {
  aendern((d) => ({ ...d, einstellungen: { ...d.einstellungen, gesundheit } }))
}

export function eigenesZielSpeichern(z: EigenesZiel) {
  aendern((d) => {
    const alt = d.einstellungen.ziele ?? []
    return { ...d, einstellungen: { ...d.einstellungen, ziele: [...alt.filter((x) => x.id !== z.id), z] } }
  })
}

export function eigenesZielLoeschen(id: string) {
  aendern((d) => ({
    ...d,
    einstellungen: { ...d.einstellungen, ziele: (d.einstellungen.ziele ?? []).filter((x) => x.id !== id) },
  }))
}

export function sportSpeichern(s: SportEintrag) {
  aendern((d) => {
    const gibt = d.sport.some((x) => x.id === s.id)
    return { ...d, sport: gibt ? d.sport.map((x) => (x.id === s.id ? s : x)) : [...d.sport, s] }
  })
}

export function sportLoeschen(id: string) {
  aendern((d) => ({ ...d, sport: d.sport.filter((x) => x.id !== id) }))
}

export function sportFavoritSpeichern(f: SportFavorit) {
  aendern((d) => {
    const gibt = d.sportFavoriten.some((x) => x.id === f.id)
    return {
      ...d,
      sportFavoriten: gibt ? d.sportFavoriten.map((x) => (x.id === f.id ? f : x)) : [...d.sportFavoriten, f],
    }
  })
}

export function sportFavoritLoeschen(id: string) {
  aendern((d) => ({ ...d, sportFavoriten: d.sportFavoriten.filter((x) => x.id !== id) }))
}

/** Sport-kcal (zusätzlicher Verbrauch) eines Tages */
export function sportKcal(d: Daten, datum: string): number {
  return d.sport.reduce((s, x) => (x.datum === datum ? s + x.kcal : s), 0)
}

/** Gewicht für Berechnungen: letzter Tagebuch-Wert bis zu diesem Tag, sonst der davor, sonst Profil */
export function gewichtFuer(d: Daten, datum: string): number | null {
  const tage = Object.keys(d.gewichte).sort()
  const bis = tage.filter((t) => t <= datum).pop() ?? tage[0]
  if (bis) return d.gewichte[bis]
  return d.einstellungen.profil?.gewicht ?? null
}

/** Selbst angelegt? (nicht aus einer Datenbank übernommen, kein Rezept oder Schnelleintrag) */
export function istEigenes(lm: Lebensmittel): boolean {
  return lm.quelle !== 'rezept' && lm.quelle !== 'schnell' && !/^(p|bls|liste|off):/.test(lm.id)
}

/** Liegen auf diesem Gerät schon Einträge? */
export function hatEintraege(d: Daten): boolean {
  return d.eintraege.length + d.lebensmittel.length + d.sport.length + Object.keys(d.gewichte).length > 0
}

/** Browser bitten, die Daten nicht von selbst zu löschen */
export function dauerhaftSpeichern() {
  navigator.storage?.persist?.().catch(() => {})
}
