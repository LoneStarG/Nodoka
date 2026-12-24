// „Problem/Idee melden“: Fehler und Hinweise an die Verwaltung (Tabelle „meldungen“,
// siehe supabase/2026-12-meldungen.sql). Lesen darf nur die Verwaltung; der
// Server prüft das bei jedem Aufruf.
import { rufen, type Antwort } from './gemeinsam'

/** Tag des Builds, setzt vite.config.ts ein */
declare const __APP_STAND__: string

export type MeldungArt = 'fehler' | 'hinweis'
export const MELDUNG_ARTEN: Record<MeldungArt, string> = { fehler: 'Fehler', hinweis: 'Hinweis' }
export const MELDUNG_MAX = 2000

export interface Meldung {
  id: string
  art: MeldungArt
  nachricht: string
  geraet: string | null
  erstellt: string
}

/** App-Stand, Gerät und Browser in einer kurzen Zeile */
export function geraetText(): string {
  const ua = navigator.userAgent
  const geraet = /iPhone/.test(ua)
    ? 'iPhone'
    : /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
      ? 'iPad'
      : /Android/.test(ua)
        ? 'Android'
        : /Windows/.test(ua)
          ? 'Windows'
          : /Macintosh/.test(ua)
            ? 'Mac'
            : 'Anderes Gerät'
  const browser =
    /(Edg|EdgiOS|EdgA)\/(\d+)/.exec(ua) ??
    /(SamsungBrowser)\/(\d+)/.exec(ua) ??
    /(Firefox|FxiOS)\/(\d+)/.exec(ua) ??
    /(Chrome|CriOS)\/(\d+)/.exec(ua) ??
    /(Version)\/(\d+)/.exec(ua)
  const NAMEN: Record<string, string> = {
    Edg: 'Edge',
    EdgiOS: 'Edge',
    EdgA: 'Edge',
    SamsungBrowser: 'Samsung Internet',
    FxiOS: 'Firefox',
    CriOS: 'Chrome',
    Version: 'Safari',
  }
  const alsApp = matchMedia('(display-mode: standalone)').matches
  return [
    `App-Stand ${__APP_STAND__}`,
    // ohne iOS-Version: Safari meldet dort eine alte, festgeschriebene
    geraet,
    browser && `${NAMEN[browser[1]] ?? browser[1]} ${browser[2]}`,
    alsApp ? 'vom Startbildschirm' : 'im Browser',
  ]
    .filter(Boolean)
    .join(' · ')
}

export const problemMelden = (art: MeldungArt, nachricht: string, geraet: string) =>
  rufen<null>('problem_melden', { art, nachricht, geraet })

/** Anzahl offener Meldungen; null = keine Verwaltung oder Server noch nicht umgestellt */
export async function meldungenAnzahl(): Promise<number | null> {
  const r = await rufen<number | null>('meldungen_anzahl')
  return r.ok && typeof r.wert === 'number' ? r.wert : null
}

export const meldungenListe = (erledigte: boolean): Promise<Antwort<Meldung[]>> =>
  rufen<Meldung[]>('meldungen_liste', { erledigte })
export const meldungErledigen = (id: string, fertig: boolean) => rufen<null>('meldung_erledigen', { meldung: id, fertig })

/** Alle Meldungen als Text, z. B. zum Weitergeben für das nächste Update */
export function alsText(liste: Meldung[]): string {
  return liste
    .map(
      (m) =>
        `${MELDUNG_ARTEN[m.art]} vom ${new Date(m.erstellt).toLocaleDateString('de-DE')}${m.geraet ? ` (${m.geraet})` : ''}\n${m.nachricht}`,
    )
    .join('\n\n')
}
