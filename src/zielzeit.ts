// Tagesziel nach Zeitabschnitten: Jeder Abschnitt gilt ab seinem ersten Tag, bis der nächste beginnt.
// Eine Änderung gilt dadurch nie rückwirkend. einstellungen.ziel und profil.plan sind nur noch eine
// Kopie der Werte von heute (für Freunde und ältere App-Versionen), siehe spiegeln().
import type { Daten } from './types'
import { alsDatum, fmt, heute, tagVerschieben } from './util'

export interface ZielWerte {
  /** Tagesziel in kcal ohne Sport */
  ziel: number
  /** kcal pro Tag, negativ = Abnehmen, 0 = Halten; fehlt, wenn nur eine Zahl eingetippt wurde */
  plan?: number
}

export interface ZielAbschnitt extends ZielWerte {
  /** Gleich `ab`: Pro Tag beginnt höchstens ein Abschnitt, auch wenn zwei Geräte gleichzeitig ändern */
  id: string
  /** Erster Tag (JJJJ-MM-TT) */
  ab: string
}

/** Beginn des Abschnitts, der für alle Tage vor der ersten Änderung gilt */
export const ANFANG = '1970-01-01'

/** Ein Tag zählt in Auswertungen erst, wenn mindestens so viel vom Tagesziel eingetragen ist (eigene Heuristik) */
export const TAG_MIN_ANTEIL = 0.6

type Quelle = Pick<Daten, 'einstellungen' | 'zielAbschnitte'>

export function istZielAbschnitt(x: unknown): x is ZielAbschnitt {
  const a = x as Partial<ZielAbschnitt> | null
  return (
    !!a &&
    typeof a === 'object' &&
    typeof a.id === 'string' &&
    typeof a.ab === 'string' &&
    /^\d{4}-\d\d-\d\d$/.test(a.ab) &&
    Number.isFinite(a.ziel) &&
    (a.ziel as number) > 0 &&
    (a.plan === undefined || Number.isFinite(a.plan))
  )
}

const punkt = (ab: string, { ziel, plan }: ZielWerte): ZielAbschnitt => ({
  id: ab,
  ab,
  ziel,
  ...(plan === undefined ? {} : { plan }),
})

/** Letzter Eintrag, der an diesem Tag schon gilt. Vor dem ersten zählt der erste. Liste nach `ab` sortiert. */
export function amTag<T extends { ab: string }>(liste: T[], datum: string): T | undefined {
  let treffer = liste[0]
  for (const x of liste) if (x.ab <= datum) treffer = x
  return treffer
}

/** Alle Abschnitte der Reihe nach, immer mindestens einer */
export function abschnitte(d: Quelle): ZielAbschnitt[] {
  if (d.zielAbschnitte.length) return [...d.zielAbschnitte].sort((a, b) => (a.ab < b.ab ? -1 : 1))
  return [punkt(ANFANG, { ziel: d.einstellungen.ziel, plan: d.einstellungen.profil?.plan })]
}

export function zielwerteAm(d: Quelle, datum: string): ZielWerte {
  return amTag(abschnitte(d), datum)!
}

/** Tagesziel ohne Sport an diesem Tag */
export function zielAm(d: Quelle, datum: string): number {
  return zielwerteAm(d, datum).ziel
}

function hatEintraegeVor(d: Daten, tag: string): boolean {
  return (
    d.eintraege.some((e) => e.datum < tag) || d.sport.some((s) => s.datum < tag) || Object.keys(d.gewichte).some((t) => t < tag)
  )
}

/**
 * Werte für von–bis festlegen (ohne `bis`: bis auf Weiteres). Alle Tage außerhalb behalten ihr Ziel.
 * Mit `alt` wird dieser Abschnitt geändert: Seine Nachbarn rücken an die neuen Grenzen heran.
 */
export function einsetzen(d: Daten, werte: ZielWerte, von: string, bis?: string, alt?: ZielAbschnitt): ZielAbschnitt[] {
  const vorher = abschnitte(d)
  let liste = vorher
  if (!alt && (hatEintraegeVor(d, von) || von > heute())) {
    if (liste[0].ab >= von) liste = [punkt(ANFANG, liste[0]), ...liste]
  } else if (!alt && !d.zielAbschnitte.length) {
    // Neues Konto ohne frühere Tage: Das voreingestellte Ziel braucht keinen eigenen Abschnitt
    liste = []
  }
  const neu = liste.filter((x) => x.id !== alt?.id && (x.ab < von || (bis !== undefined && x.ab > bis)))
  neu.push(punkt(von, werte))
  if (bis !== undefined) {
    const danach = tagVerschieben(bis, 1)
    const naechster = alt && vorher.find((x) => x.ab > alt.ab)
    if (!neu.some((x) => x.ab === danach))
      neu.push(punkt(danach, naechster && danach <= naechster.ab ? naechster : amTag(vorher, danach)!))
  }
  neu.sort((a, b) => (a.ab < b.ab ? -1 : 1))
  // Gleiche Nachbarn sind ein Abschnitt
  return neu.filter((x, i) => !i || x.ziel !== neu[i - 1].ziel || x.plan !== neu[i - 1].plan)
}

/** Neues Ziel ab heute. Schon geplante spätere Abschnitte bleiben. */
export function abHeute(d: Daten, werte: ZielWerte): ZielAbschnitt[] {
  const h = heute()
  const naechster = abschnitte(d).find((x) => x.ab > h)
  return einsetzen(d, werte, h, naechster && tagVerschieben(naechster.ab, -1))
}

/** Werte von heute in die Einstellungen übernehmen */
export function spiegeln(d: Daten): Daten {
  if (!d.zielAbschnitte.length) return d
  const { ziel, plan } = zielwerteAm(d, heute())
  const e = d.einstellungen
  const profil = e.profil && plan !== undefined && e.profil.plan !== plan ? { ...e.profil, plan } : e.profil
  if (e.ziel === ziel && profil === e.profil) return d
  return { ...d, einstellungen: { ...e, ziel, ...(profil ? { profil } : {}) } }
}

// ─────────────────────────── Texte ───────────────────────────

export function richtungName(plan: number | undefined): string {
  return plan === undefined ? 'Eigenes Tagesziel' : plan < 0 ? 'Abnehmen' : plan > 0 ? 'Zunehmen' : 'Halten'
}

/** z. B. „24. Dez.", in anderen Jahren mit Jahreszahl */
export function tagKurz(tag: string): string {
  const jahr = tag.slice(0, 4) === heute().slice(0, 4) ? {} : ({ year: 'numeric' } as const)
  return alsDatum(tag).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', ...jahr })
}

/** Zeitraum des Abschnitts an Stelle i, z. B. „1. Nov. – 23. Dez." */
export function zeitraumText(liste: ZielAbschnitt[], i: number): string {
  const bis = liste[i + 1] && tagKurz(tagVerschieben(liste[i + 1].ab, -1))
  if (!i) return bis ? `bis ${bis}` : 'durchgehend'
  if (!bis) return `${liste[i].ab > heute() ? 'ab' : 'seit'} ${tagKurz(liste[i].ab)}`
  return `${tagKurz(liste[i].ab)} – ${bis}`
}

export function werteText(w: ZielWerte): string {
  return `${richtungName(w.plan)}, ${fmt(w.ziel, 0)} kcal`
}
