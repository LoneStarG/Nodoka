// Gemeinsame Grundlage für Bedarfsrechner (Bedarf.tsx) und Einrichtung (Einrichtung.tsx)
import { useState } from 'react'
import { FORMELN, alterAus, bedarf, kfaGueltig, ruheStunden, type Formel, type Profil, type Tagesablauf } from './energie'
import type { GesundheitsProfil } from './naehrstoffe'
import { profilSetzen, useDaten } from './store'
import { fmt, heute, zahl } from './util'
import { MUSKELN, SPORT_TAGE } from './ziel'
import { zielwerteAm } from './zielzeit'

const ARBEITSTAG: Tagesablauf = { schlaf: 7.5, sitzen: 8, stehen: 2, gehen: 1, schwer: 0 }
const FREITAG: Tagesablauf = { schlaf: 8.5, sitzen: 1, stehen: 3, gehen: 2, schwer: 0 }

/** Typische Tage zum Antippen, eigene Abschätzung. Die Stunden lassen sich danach anpassen. */
export const ARBEIT_VORLAGEN: { name: string; info: string; tag: Tagesablauf }[] = [
  { name: 'Meist sitzend', info: 'Büro, Schule, Auto fahren', tag: ARBEITSTAG },
  { name: 'Viel auf den Beinen', info: 'Verkauf, Pflege, Küche, Lager', tag: { schlaf: 7.5, sitzen: 1, stehen: 5, gehen: 4, schwer: 0 } },
  { name: 'Körperlich schwer', info: 'Bau, Umzug, Landwirtschaft', tag: { schlaf: 7.5, sitzen: 1, stehen: 2, gehen: 3, schwer: 5 } },
]

export const FREI_VORLAGEN: typeof ARBEIT_VORLAGEN = [
  { name: 'Ruhig', info: 'Viel Sofa, wenig unterwegs', tag: { schlaf: 9, sitzen: 1, stehen: 2, gehen: 1, schwer: 0 } },
  { name: 'Normal', info: 'Etwas Haushalt, Einkaufen, Kochen', tag: FREITAG },
  { name: 'Viel in Bewegung', info: 'Kinder, Putzen, viel zu Fuß', tag: { schlaf: 8, sitzen: 0.5, stehen: 3, gehen: 5, schwer: 0 } },
]

/** Gespeichertes Profil mit Standardwerten auffüllen (auch bei kaputten Sicherungen) */
export function vollstaendig(p: Partial<Profil> | undefined, gp: GesundheitsProfil | undefined): Profil {
  const tag = (t: Partial<Tagesablauf> | undefined, s: Tagesablauf): Tagesablauf => {
    const n = (k: keyof Tagesablauf) => (Number.isFinite(t?.[k]) && (t?.[k] as number) >= 0 ? (t?.[k] as number) : s[k])
    return { schlaf: n('schlaf'), sitzen: n('sitzen'), stehen: n('stehen'), gehen: n('gehen'), schwer: n('schwer') }
  }
  const zahlOder = (x: unknown, s: number) => (typeof x === 'number' && Number.isFinite(x) ? x : s)
  return formelPruefen({
    geschlecht: (p?.geschlecht ?? gp?.geschlecht) === 'w' ? 'w' : 'm',
    geburtsjahr: zahlOder(p?.geburtsjahr, 0) || zahlOder(gp?.geburtsjahr, 0),
    groesse: zahlOder(p?.groesse, 0),
    gewicht: zahlOder(p?.gewicht, 0),
    kfa: typeof p?.kfa === 'number' ? p.kfa : undefined,
    formel: FORMELN.some((f) => f.id === p?.formel) ? (p!.formel as Formel) : 'mifflin',
    arbeitstage: zahlOder(p?.arbeitstage, 5),
    arbeitstag: tag(p?.arbeitstag, ARBEITSTAG),
    freitag: tag(p?.freitag, FREITAG),
    plan: zahlOder(p?.plan, 0),
    zielgewicht: zahlOder(p?.zielgewicht, 0) || undefined,
    muskeln: MUSKELN.find((m) => m.wert === p?.muskeln)?.wert,
    sportTage: SPORT_TAGE.find((s) => s.wert === p?.sportTage)?.wert,
  })
}

/** Katch-McArdle geht nur mit Körperfettwert, sonst zurück zur Standard-Formel */
function formelPruefen(p: Profil): Profil {
  return p.formel === 'katch' && !kfaGueltig(p.kfa) ? { ...p, formel: 'mifflin' } : p
}

const txt = (n: number | undefined) => (n ? fmt(n, 1) : '')

export type ProfilText = { jahr: string; groesse: string; gewicht: string; kfa: string }

/** Angaben bearbeiten, ohne sie gleich zu speichern; rechnet den Bedarf laufend mit */
export function useProfilEntwurf() {
  const daten = useDaten()
  const gespeichert = daten.einstellungen.profil
  const gp = daten.einstellungen.gesundheit
  const [p, setP] = useState<Profil>(() => {
    const voll = vollstaendig(gespeichert, gp)
    return gespeichert ? { ...voll, plan: zielwerteAm(daten, heute()).plan ?? voll.plan } : voll
  })
  const [text, setText] = useState<ProfilText>(() => ({
    jahr: p.geburtsjahr ? String(p.geburtsjahr) : '',
    groesse: txt(p.groesse),
    gewicht: p.gewicht ? fmt(p.gewicht, 2) : '',
    kfa: txt(p.kfa),
  }))

  // letztes Gewicht aus dem Tagebuch (bis heute)
  const h = heute()
  const letzter = Object.keys(daten.gewichte)
    .filter((d) => d <= h)
    .sort()
    .pop()
  const tagebuchKg = letzter ? daten.gewichte[letzter] : null
  const kg = tagebuchKg ?? p.gewicht
  const alter = p.geburtsjahr > 1900 ? alterAus(p.geburtsjahr) : 0
  const b = alter > 0 && alter < 120 ? bedarf(p, kg) : null

  const aendern = (neu: Partial<Profil>) => setP((alt) => formelPruefen({ ...alt, ...neu }))

  /** Texteingabe übernehmen; Ungültiges zählt als „keine Angabe" */
  const eingeben = (feld: keyof ProfilText, wert: string) => {
    setText((t) => ({ ...t, [feld]: wert }))
    const n = zahl(wert)
    const gut = n > 0 ? n : 0
    if (feld === 'jahr') aendern({ geburtsjahr: gut })
    else if (feld === 'kfa') aendern({ kfa: gut || undefined })
    else aendern({ [feld]: gut })
  }

  return {
    p,
    text,
    kg,
    tagebuchKg,
    alter,
    b,
    zuViel: ruheStunden(p.arbeitstag) < 0 || ruheStunden(p.freitag) < 0,
    aendern,
    eingeben,
    /** plan: Abnehmen/Zunehmen in kcal pro Tag; wer sein bisheriges Ziel behält, behält auch den Plan */
    speichern: (plan = p.plan) => profilSetzen({ ...p, plan, gewicht: kg }),
    /** Zuletzt übernommener Plan */
    planBisher: gespeichert?.plan ?? 0,
  }
}

export type ProfilEntwurf = ReturnType<typeof useProfilEntwurf>
