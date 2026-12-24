// Nährstoffe für den Gesundheits-Tab: welche gezeigt werden, in welcher
// Einheit, über welchen Zeitraum und mit welchem Referenzwert.
// Grundlage und alle Quellen: docs/naehrstoffe.md (DGE/ÖGE-Referenzwerte 2025,
// EFSA für EPA+DHA). Alle Mengen in der App sind „pro 100 g bzw. 100 ml“.
import { alterAus, type Geschlecht } from './energie'

export type NId =
  | 'FIBT'
  | 'NACL'
  | 'FASAT'
  | 'SUGAR'
  | 'CA'
  | 'MG'
  | 'K'
  | 'FE'
  | 'ZN'
  | 'ID'
  | 'FOL'
  | 'VITC'
  | 'VITB12'
  | 'VITAA'
  | 'VITE'
  | 'THIA'
  | 'RIBF'
  | 'NIAEQ'
  | 'VITB6'
  | 'ALA'
  | 'EPADHA'
  | 'VITD'
  | 'VITK'

/** ziel = soll erreicht werden, orientierung = Schätzwert, grenze = besser nicht darüber, info = nur neutral */
export type Art = 'ziel' | 'orientierung' | 'grenze' | 'info'

export type Gruppe = 'basis' | 'mineral' | 'vitamin' | 'fett'

export interface NDef {
  id: NId
  name: string
  einheit: 'g' | 'mg' | 'µg'
  art: Art
  gruppe: Gruppe
  /** Bewertungszeitraum in Tagen */
  tage: 7 | 14 | 28
  /** So viele gezählte Tage braucht es mindestens */
  minTage: number
  /** Feld bei Open Food Facts (Wert dort in g pro 100 g) */
  off: string[]
  /** Faktor von OFF-Gramm in die App-Einheit */
  offFaktor: number
  /** Höher pro 100 g ist nicht plausibel (Eingabe- oder Einheitenfehler) */
  max100: number
}

const n = (
  id: NId,
  name: string,
  einheit: NDef['einheit'],
  art: Art,
  gruppe: Gruppe,
  tage: NDef['tage'],
  off: string[],
  max100: number,
): NDef => ({
  id,
  name,
  einheit,
  art,
  gruppe,
  tage,
  minTage: tage === 7 ? 4 : tage === 14 ? 7 : 10,
  off,
  offFaktor: einheit === 'g' ? 1 : einheit === 'mg' ? 1000 : 1e6,
  max100,
})

export const NAEHRSTOFFE: NDef[] = [
  n('FIBT', 'Ballaststoffe', 'g', 'ziel', 'basis', 7, ['fiber'], 90),
  n('NACL', 'Salz', 'g', 'grenze', 'basis', 7, ['salt'], 100),
  n('FASAT', 'Gesättigte Fette', 'g', 'grenze', 'basis', 7, ['saturated-fat'], 100),
  n('SUGAR', 'Zucker', 'g', 'grenze', 'basis', 7, ['sugars'], 100),
  n('CA', 'Calcium', 'mg', 'ziel', 'mineral', 7, ['calcium'], 3000),
  n('MG', 'Magnesium', 'mg', 'orientierung', 'mineral', 7, ['magnesium'], 1000),
  n('K', 'Kalium', 'mg', 'orientierung', 'mineral', 7, ['potassium'], 5000),
  n('FE', 'Eisen', 'mg', 'ziel', 'mineral', 14, ['iron'], 100),
  n('ZN', 'Zink', 'mg', 'ziel', 'mineral', 7, ['zinc'], 100),
  n('ID', 'Jod', 'µg', 'ziel', 'mineral', 28, ['iodine'], 10000),
  n('FOL', 'Folat', 'µg', 'ziel', 'vitamin', 7, ['vitamin-b9', 'folates'], 5000),
  n('VITC', 'Vitamin C', 'mg', 'ziel', 'vitamin', 7, ['vitamin-c'], 3000),
  n('VITB12', 'Vitamin B12', 'µg', 'orientierung', 'vitamin', 28, ['vitamin-b12'], 200),
  n('VITAA', 'Vitamin A', 'µg', 'ziel', 'vitamin', 28, ['vitamin-a'], 30000),
  n('VITE', 'Vitamin E', 'mg', 'orientierung', 'vitamin', 7, ['vitamin-e'], 300),
  n('THIA', 'Vitamin B1', 'mg', 'ziel', 'vitamin', 7, ['vitamin-b1'], 50),
  n('RIBF', 'Vitamin B2', 'mg', 'ziel', 'vitamin', 7, ['vitamin-b2'], 50),
  n('NIAEQ', 'Niacin', 'mg', 'ziel', 'vitamin', 7, ['vitamin-pp'], 200),
  n('VITB6', 'Vitamin B6', 'mg', 'ziel', 'vitamin', 7, ['vitamin-b6'], 50),
  n('VITD', 'Vitamin D', 'µg', 'info', 'vitamin', 28, ['vitamin-d'], 500),
  n('VITK', 'Vitamin K', 'µg', 'info', 'vitamin', 7, ['vitamin-k'], 5000),
  n('ALA', 'Omega-3 (ALA)', 'g', 'orientierung', 'fett', 7, ['alpha-linolenic-acid'], 70),
  n('EPADHA', 'Omega-3 (EPA + DHA)', 'mg', 'orientierung', 'fett', 28, ['eicosapentaenoic-acid', 'docosahexaenoic-acid'], 30000),
]

export const NDEF = Object.fromEntries(NAEHRSTOFFE.map((d) => [d.id, d])) as Record<NId, NDef>

/** Einstufung im Wochenbericht (auswertung.ts) */
export type Status = 'gut' | 'blick' | 'oefter' | 'rahmen' | 'viel' | 'info' | 'praeparat' | 'wenig'

export const STATUS_TEXT: Record<Status, string> = {
  gut: 'gut abgedeckt',
  blick: 'im Blick behalten',
  oefter: 'öfter einbauen',
  rahmen: 'im Rahmen',
  viel: 'eher viel',
  info: 'Info',
  praeparat: 'über Präparat',
  wenig: 'noch offen',
}

export const GRUPPEN: { id: Gruppe; name: string }[] = [
  { id: 'basis', name: 'Ballaststoffe, Salz, Fett und Zucker' },
  { id: 'mineral', name: 'Mineralstoffe' },
  { id: 'vitamin', name: 'Vitamine' },
  { id: 'fett', name: 'Omega-3-Fettsäuren' },
]

/** Freiwillige Angaben für passendere Referenzwerte (Einstellungen → gesundheit) */
export interface GesundheitsProfil {
  /** Falls es kein Profil aus dem Bedarfsrechner gibt */
  geschlecht?: Geschlecht
  geburtsjahr?: number
  /** Regelblutung generell, nicht gerade aktuell (Eisenbedarf); Standard bei Frauen unter 51: ja */
  menstruation?: boolean
  /** Nur bei menstruation === false: liegt es an den Wechseljahren? Ohne Angabe ab 51: ja */
  menopause?: boolean
  phase?: 'schwanger' | 'stillend'
  raucher?: boolean
  ernaehrung?: 'alles' | 'vegetarisch' | 'vegan'
  /** Nimmt ein Präparat → wird als „über Präparat“ gezeigt, nicht bewertet */
  praeparate?: NId[]
  jodsalz?: 'ja' | 'nein' | 'unbekannt'
  /** Tab in der unteren Leiste ausblenden */
  aus?: boolean
  /** Einrichtung unter „Konto" einmal durchlaufen (auch wenn der Tab danach aus bleibt) */
  eingerichtet?: boolean
}

/**
 * Der Gesundheits-Tab ist erst nach der Einrichtung zu sehen. Wer dort früher schon
 * Angaben gemacht hat (gesundheit vorhanden, nicht ausgeblendet), behält ihn.
 */
export function gesundheitSichtbar(gp: GesundheitsProfil | undefined): boolean {
  return !!gp && !gp.aus
}

export interface Person {
  geschlecht: Geschlecht
  alter: number
  gp: GesundheitsProfil
}

export function person(profil: { geschlecht: Geschlecht; geburtsjahr: number } | undefined, gp: GesundheitsProfil = {}): Person | null {
  const geschlecht = profil?.geschlecht ?? gp.geschlecht
  const jahr = profil?.geburtsjahr && profil.geburtsjahr > 1900 ? profil.geburtsjahr : gp.geburtsjahr
  if (!geschlecht || !jahr || jahr < 1900) return null
  return { geschlecht, alter: alterAus(jahr), gp }
}

export interface Referenz {
  wert: number
  /** Kurzer Text zur Herkunft, z. B. „DGE 2025, Schätzwert“ */
  quelle: string
}

/**
 * Referenzwert pro Tag. kcal = durchschnittliche Zufuhr (für Werte in % der Energie).
 * Für unter 19-Jährige gibt es eigene Werte; die App nimmt dann die für junge Erwachsene.
 */
export function referenz(id: NId, p: Person, kcal: number): Referenz | null {
  const m = p.geschlecht === 'm'
  const a = p.alter
  const alt = a >= 65
  const mittel = a >= 51 && a < 65
  const jung = a < 25
  const ph = m ? undefined : p.gp.phase
  const s = ph === 'schwanger'
  const st = ph === 'stillend'
  const dge = (wert: number, art = 'Empfehlung') => ({ wert, quelle: `DGE/ÖGE 2025, ${art}` })
  // Schwanger: Die DGE unterscheidet teils nach Trimester. Die App fragt es nicht ab und nimmt den höchsten Wert.
  switch (id) {
    case 'FIBT':
      return dge(30, 'Richtwert (mindestens)')
    case 'NACL':
      return { wert: 6, quelle: 'DGE, Orientierungswert (höchstens)' }
    case 'FASAT':
      return kcal > 0 ? { wert: (0.1 * kcal) / 9, quelle: 'höchstens 10 % der Energie (WHO, ÖGE)' } : null
    case 'SUGAR':
      return kcal > 0 ? { wert: (0.1 * kcal) / 4, quelle: '10 % der Energie; gilt eigentlich nur für zugesetzten Zucker und den aus Honig, Sirup und Saft (DGE, WHO)' } : null
    case 'CA':
      return dge(1000)
    case 'MG':
      return dge(s || st ? 300 : m ? 350 : 300, 'Schätzwert')
    case 'K':
      return dge(st ? 4400 : 4000, 'Schätzwert')
    case 'FE': {
      if (s) return dge(27)
      if (st) return dge(16)
      if (m) return dge(11)
      // Quellen: docs/recherche/eisen.md. Ab 65 nennt die DGE für Frauen nur noch 14 mg.
      if (alt) return dge(14, 'Empfehlung nach den Wechseljahren')
      if (p.gp.menstruation ?? a < 51) return dge(16, 'Empfehlung mit Regelblutung')
      return (p.gp.menopause ?? a >= 51)
        ? dge(14, 'Empfehlung nach den Wechseljahren')
        : dge(11, 'Empfehlung ohne Regelblutung vor den Wechseljahren')
    }
    case 'ZN': {
      const hoch = p.gp.ernaehrung === 'vegetarisch' || p.gp.ernaehrung === 'vegan'
      const wert = s ? (hoch ? 13 : 11) : st ? (hoch ? 14 : 13) : m ? (hoch ? 16 : 14) : hoch ? 10 : 8
      return dge(wert, hoch ? 'Empfehlung bei viel Vollkorn/pflanzlich' : 'Empfehlung')
    }
    case 'ID':
      return dge(s ? 220 : st ? 230 : 150)
    case 'FOL':
      return dge(s ? 550 : st ? 450 : 300)
    case 'VITC':
      if (s) return dge(105)
      if (st) return dge(125)
      return dge(p.gp.raucher ? (m ? 155 : 135) : m ? 110 : 95)
    case 'VITB12':
      return dge(s ? 4.5 : st ? 5.5 : 4, 'Schätzwert')
    case 'VITAA':
      if (s) return dge(800)
      if (st) return dge(1300)
      return dge(m ? (alt ? 800 : 850) : 700)
    case 'VITE':
      return dge(st ? 13 : 8, 'Schätzwert')
    case 'THIA':
      if (s || st) return dge(1.3)
      return dge(m ? (alt ? 1.1 : jung ? 1.3 : 1.2) : 1.0)
    case 'RIBF':
      if (s || st) return dge(1.4)
      return dge(m ? (alt || mittel ? 1.3 : 1.4) : alt || mittel ? 1.0 : 1.1)
    case 'NIAEQ':
      if (s || st) return dge(16)
      if (alt) return dge(m ? 14 : 11)
      if (mittel) return dge(m ? 15 : 11)
      return dge(m ? (jung ? 16 : 15) : jung ? 13 : 12)
    case 'VITB6':
      return dge(s ? 1.8 : st || m ? 1.6 : 1.4)
    case 'ALA':
      return kcal > 0 ? { wert: (0.005 * kcal) / 9, quelle: 'DGE/ÖGE, 0,5 % der Energie (Schätzwert)' } : null
    case 'EPADHA':
      // Schwanger/stillend: 100–200 mg DHA zusätzlich, gerechnet mit dem unteren Wert
      return s || st
        ? { wert: 350, quelle: 'EFSA, Orientierung (davon laut DGE mindestens 200 mg DHA)' }
        : { wert: 250, quelle: 'EFSA, Orientierung (DGE nennt keinen Wert)' }
    case 'VITD':
      return dge(20, 'Schätzwert, gilt nur ohne Bildung in der Haut')
    case 'VITK':
      return dge(s || st ? 60 : m ? (a >= 51 ? 80 : 70) : a >= 51 ? 65 : 60, 'Schätzwert')
  }
}

/** Zahl mit passender Genauigkeit für die Einheit */
export function mengeText(wert: number, einheit: NDef['einheit']): string {
  const stellen = wert >= 100 ? 0 : wert >= 10 ? (einheit === 'g' ? 0 : 0) : wert >= 1 ? 1 : 2
  const f = 10 ** stellen
  return `${String(Math.round(wert * f) / f).replace('.', ',')} ${einheit}`
}
