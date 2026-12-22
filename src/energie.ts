// Formeln für Energiebedarf und Sport. Alle Quellen stehen in QUELLEN unten
// und werden in der App angezeigt.

export type Geschlecht = 'm' | 'w'
export type Formel = 'mifflin' | 'harris' | 'mueller' | 'katch'

/** Stunden eines typischen Tages je Tätigkeit. „ruhe" ist der Rest bis 24 h. */
export interface Tagesablauf {
  schlaf: number
  sitzen: number
  stehen: number
  gehen: number
  schwer: number
}

export interface Profil {
  geschlecht: Geschlecht
  geburtsjahr: number
  groesse: number
  /** Wird genommen, wenn im Tagebuch kein Gewicht steht */
  gewicht: number
  /** Körperfett in Prozent, freiwillig – nur für Katch-McArdle */
  kfa?: number
  formel: Formel
  /** Arbeitstage pro Woche (0–7) */
  arbeitstage: number
  arbeitstag: Tagesablauf
  freitag: Tagesablauf
  /** kcal pro Tag zum Abnehmen (negativ) oder Zunehmen */
  plan: number
  /** Freiwillig, für Dauer und Einschätzung (fehlt in älteren Daten) */
  zielgewicht?: number
  muskeln?: 'wenig' | 'normal' | 'viel'
  /** Sporttage pro Woche, grob */
  sportTage?: number
}

/**
 * PAR-Werte (Vielfaches des Grundumsatzes) nach FAO/WHO/UNU 2004, Tabelle 5.1.
 * PAL = Summe(Stunden × PAR) / 24.
 */
export const TAETIGKEITEN: { id: keyof Tagesablauf | 'ruhe'; name: string; bsp: string; par: number }[] = [
  { id: 'schlaf', name: 'Schlafen', bsp: '', par: 1.0 },
  { id: 'ruhe', name: 'Ruhig sitzen oder liegen', bsp: 'Fernsehen, Handy, Lesen, Essen', par: 1.4 },
  { id: 'sitzen', name: 'Sitzend arbeiten oder fahren', bsp: 'Büro, Schule, Auto, Bus', par: 1.5 },
  { id: 'stehen', name: 'Stehen, leichte Tätigkeit', bsp: 'Kochen, Körperpflege, Verkauf, Labor', par: 2.2 },
  { id: 'gehen', name: 'Gehen, Haushalt, aktive Arbeit', bsp: 'Putzen, Einkaufen, Pflege, Lager, Kinder', par: 3.0 },
  { id: 'schwer', name: 'Schwere körperliche Arbeit', bsp: 'Bau, Umzug, Landwirtschaft, Gartenarbeit', par: 4.1 },
]

export function ruheStunden(t: Tagesablauf): number {
  return 24 - t.schlaf - t.sitzen - t.stehen - t.gehen - t.schwer
}

export function pal(t: Tagesablauf): number {
  const ruhe = Math.max(0, ruheStunden(t))
  return TAETIGKEITEN.reduce((s, x) => s + (x.id === 'ruhe' ? ruhe : t[x.id]) * x.par, 0) / 24
}

export function palWoche(p: Profil): number {
  const a = Math.min(7, Math.max(0, p.arbeitstage))
  return (pal(p.arbeitstag) * a + pal(p.freitag) * (7 - a)) / 7
}

export const FORMELN: { id: Formel; name: string; info: string }[] = [
  { id: 'mifflin', name: 'Mifflin-St Jeor (1990)', info: 'Passt für die meisten Erwachsenen am besten' },
  { id: 'mueller', name: 'Müller u. a. (2004)', info: 'Aus deutschen Messdaten, gute Alternative' },
  { id: 'harris', name: 'Harris-Benedict (1984)', info: 'Der Klassiker, rechnet oft etwas zu hoch' },
  { id: 'katch', name: 'Katch-McArdle', info: 'Für sehr sportliche Menschen mit bekanntem Körperfett' },
]

/** Körperfett in Prozent, mit dem sich rechnen lässt */
export function kfaGueltig(kfa: number | undefined): kfa is number {
  return kfa !== undefined && kfa > 2 && kfa < 70
}

/**
 * Welche Formel passt? Katch-McArdle nur bei niedrigem Körperfett: Dann ist viel
 * Muskelmasse wahrscheinlich, und die anderen Formeln rechnen eher zu niedrig.
 * Sonst Mifflin-St Jeor, weil Körperfettwerte von Waagen ungenau sind.
 */
export function formelEmpfehlung(g: Geschlecht, kfa: number | undefined): { formel: Formel; grund: string } {
  if (kfaGueltig(kfa) && kfa <= (g === 'm' ? 15 : 23))
    return {
      formel: 'katch',
      grund: 'Dein Körperfett ist niedrig. Diese Formel rechnet mit deiner fettfreien Masse und trifft das besser.',
    }
  return { formel: 'mifflin', grund: 'Sie liegt in Vergleichsstudien bei den meisten Erwachsenen am nächsten an der Messung.' }
}

/** Grundumsatz in kcal pro Tag. null, wenn Angaben fehlen. */
export function grundumsatz(f: Formel, g: Geschlecht, kg: number, cm: number, alter: number, kfa?: number): number | null {
  if (!(kg > 0 && cm > 0 && alter > 0)) return null
  const m = g === 'm'
  switch (f) {
    case 'mifflin':
      return 10 * kg + 6.25 * cm - 5 * alter + (m ? 5 : -161)
    case 'harris':
      return m ? 88.362 + 13.397 * kg + 4.799 * cm - 5.677 * alter : 447.593 + 9.247 * kg + 3.098 * cm - 4.33 * alter
    case 'mueller':
      // MJ pro Tag → kcal
      return ((0.047 * kg + (m ? 1.009 : 0) - 0.01452 * alter + 3.21) * 1000) / 4.184
    case 'katch':
      if (!kfaGueltig(kfa)) return null
      return 370 + 21.6 * kg * (1 - kfa / 100)
  }
}

export function alterAus(geburtsjahr: number, datum = new Date()): number {
  return datum.getFullYear() - geburtsjahr
}

export interface Bedarf {
  grundumsatz: number
  pal: number
  alltag: number
  ziel: number
  /** Kleinstes Tagesziel beim Abnehmen */
  mindest: number
  /** true: Das gewünschte Tempo hätte unter „mindest" geführt */
  begrenzt: boolean
  /** kg pro Woche, die mit „ziel" zu erwarten sind (negativ = Abnahme) */
  tempo: number
}

/**
 * Unter diesen Wert geht ein Tagesziel zum Abnehmen nie: 1200 kcal (Frauen) und 1500 kcal (Männer)
 * nach der US-Leitlinie AHA/ACC/TOS 2013. Weniger ist nur mit ärztlicher Begleitung üblich.
 */
export function mindestKcal(g: Geschlecht): number {
  return g === 'm' ? 1500 : 1200
}

export function bedarf(p: Profil, kg: number): Bedarf | null {
  const gu = grundumsatz(p.formel, p.geschlecht, kg, p.groesse, alterAus(p.geburtsjahr), p.kfa)
  if (gu === null) return null
  const w = palWoche(p)
  const alltag = gu * w
  const mindest = mindestKcal(p.geschlecht)
  // Wer ohnehin weniger verbraucht als die Untergrenze, bekommt den eigenen Verbrauch
  const unten = Math.min(mindest, alltag)
  const begrenzt = p.plan < 0 && alltag + p.plan < unten
  const roh = begrenzt ? unten : alltag + p.plan
  return {
    grundumsatz: gu,
    pal: w,
    alltag,
    ziel: Math.round(roh / 10) * 10,
    mindest,
    begrenzt,
    // 1 kg ≈ 7000 kcal
    tempo: (roh - alltag) / 1000,
  }
}

// ─────────────────────────── Sport ───────────────────────────

/** Werte aus dem Compendium of Physical Activities 2024 (km/h → MET), Zwischenwerte werden interpoliert */
const LAUFEN_MET: [number, number][] = [
  [4.2, 3.3], [6.6, 6.5], [7.3, 7.8], [8.2, 8.5], [9.1, 9.0], [9.9, 9.3], [10.8, 10.5], [11.3, 11.0],
  [12.1, 11.8], [12.9, 12.0], [13.8, 12.5], [14.5, 13.0], [15.2, 14.8], [16.1, 14.8], [17.7, 16.8],
  [19.3, 18.5], [20.9, 19.8], [22.5, 23.0],
]
const GEHEN_MET: [number, number][] = [
  [2.4, 2.3], [3.5, 2.8], [5.0, 3.8], [6.0, 4.8], [6.7, 5.5], [7.5, 7.0], [8.5, 8.5],
]
const RAD_MET: [number, number][] = [
  [8.9, 3.5], [15.1, 5.8], [17.7, 6.8], [20.9, 8.0], [24.1, 10.0], [28.2, 12.0], [33.8, 16.8],
]
const INLINE_MET: [number, number][] = [
  [14.4, 7.5], [17.7, 9.8], [21.3, 12.3], [24.0, 15.5],
]

function interpol(tab: [number, number][], x: number): number {
  if (x <= tab[0][0]) return tab[0][1]
  for (let i = 1; i < tab.length; i++) {
    const [x1, y1] = tab[i]
    if (x <= x1) {
      const [x0, y0] = tab[i - 1]
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)
    }
  }
  return tab[tab.length - 1][1]
}

export type SportArt =
  | 'laufen'
  | 'gehen'
  | 'rad'
  | 'ergometer'
  | 'inline'
  | 'schwimmen'
  | 'kraft'
  | 'hiit'
  | 'kurs'
  | 'crosstrainer'
  | 'rudern'
  | 'fussball'
  | 'tennis'
  | 'yoga'
  | 'uhr'

export type Eingabe = 'strecke' | 'watt' | 'stufe' | 'uhr'

export interface SportDef {
  id: SportArt
  name: string
  eingabe: Eingabe
  /** Stufen mit MET-Wert (Compendium 2024, Code in Klammern) */
  stufen?: { name: string; met: number; code: string }[]
}

export const SPORTARTEN: SportDef[] = [
  { id: 'laufen', name: 'Laufen / Joggen', eingabe: 'strecke' },
  { id: 'rad', name: 'Radfahren', eingabe: 'strecke' },
  { id: 'gehen', name: 'Gehen / Wandern', eingabe: 'strecke' },
  { id: 'ergometer', name: 'Ergometer / Indoor-Rad', eingabe: 'watt' },
  { id: 'inline', name: 'Inlineskaten', eingabe: 'strecke' },
  {
    id: 'schwimmen',
    name: 'Schwimmen',
    eingabe: 'stufe',
    stufen: [
      { name: 'Kraul, locker', met: 5.8, code: '18240' },
      { name: 'Kraul, zügig', met: 9.8, code: '18230' },
    ],
  },
  {
    id: 'kraft',
    name: 'Krafttraining',
    eingabe: 'stufe',
    stufen: [
      { name: 'Geräte/Hanteln, normale Sätze', met: 3.5, code: '02054' },
      { name: 'Schwere Grundübungen (Kniebeuge, Kreuzheben)', met: 5.0, code: '02052' },
      { name: 'Sehr intensiv, kaum Pausen', met: 6.0, code: '02050' },
    ],
  },
  {
    id: 'hiit',
    name: 'HIIT / Zirkeltraining',
    eingabe: 'stufe',
    stufen: [
      { name: 'Zirkel, locker', met: 3.5, code: '02034' },
      { name: 'Zirkel mit Körpergewicht', met: 6.0, code: '02032' },
      { name: 'HIIT, mittel', met: 7.0, code: '02210' },
      { name: 'HIIT, Burpees/Tabata, hart', met: 11.0, code: '02214' },
    ],
  },
  {
    id: 'kurs',
    name: 'Fitnesskurs / Aerobic / Spinning',
    eingabe: 'stufe',
    stufen: [
      { name: 'Aerobic, sanft', met: 4.8, code: '02005' },
      { name: 'Aerobic, allgemein', met: 7.3, code: '02000' },
      { name: 'Aerobic, intensiv', met: 8.0, code: '02006' },
      { name: 'Spinning-Kurs', met: 9.0, code: '01270' },
    ],
  },
  {
    id: 'crosstrainer',
    name: 'Crosstrainer',
    eingabe: 'stufe',
    stufen: [
      { name: 'mittel', met: 5.0, code: '02048' },
      { name: 'intensiv', met: 9.0, code: '02049' },
    ],
  },
  {
    id: 'rudern',
    name: 'Rudergerät',
    eingabe: 'stufe',
    stufen: [
      { name: 'unter 100 Watt', met: 5.0, code: '02071' },
      { name: '100–149 Watt', met: 7.5, code: '02072' },
      { name: '150–199 Watt', met: 11.0, code: '02073' },
      { name: 'ab 200 Watt', met: 14.0, code: '02074' },
    ],
  },
  {
    id: 'fussball',
    name: 'Fußball',
    eingabe: 'stufe',
    stufen: [
      { name: 'Freizeit', met: 7.0, code: '15610' },
      { name: 'Wettkampf / Training', met: 9.5, code: '15605' },
    ],
  },
  {
    id: 'tennis',
    name: 'Tennis',
    eingabe: 'stufe',
    stufen: [
      { name: 'Doppel', met: 6.0, code: '15680' },
      { name: 'Einzel', met: 8.0, code: '15690' },
    ],
  },
  {
    id: 'yoga',
    name: 'Yoga',
    eingabe: 'stufe',
    stufen: [
      { name: 'Hatha / allgemein', met: 2.3, code: '02150' },
      { name: 'Vinyasa', met: 2.7, code: '02185' },
      { name: 'Power-Yoga', met: 4.0, code: '02160' },
    ],
  },
  { id: 'uhr', name: 'Anderer Sport (kcal von Uhr/App)', eingabe: 'uhr' },
]

export type Radtyp = 'stadt' | 'renn' | 'mtb'

/** Typische Werte für Luftwiderstand (CdA, m²), Rollwiderstand (Crr) und Radgewicht (kg) */
export const RADTYPEN: { id: Radtyp; name: string; cda: number; crr: number; kg: number }[] = [
  { id: 'stadt', name: 'Stadt-/Trekkingrad, aufrecht', cda: 0.6, crr: 0.007, kg: 17 },
  { id: 'renn', name: 'Rennrad / Gravel', cda: 0.4, crr: 0.005, kg: 9 },
  { id: 'mtb', name: 'Mountainbike im Gelände', cda: 0.55, crr: 0.015, kg: 14 },
]

export interface SportAngaben {
  art: SportArt
  minuten: number
  kg: number
  km?: number
  hm?: number
  watt?: number
  stufe?: number
  rad?: Radtyp
  puls?: number
  /** kcal laut Uhr (aktive kcal) */
  uhrKcal?: number
  alter?: number
  geschlecht?: Geschlecht
}

export interface Methode {
  name: string
  /** Gesamtverbrauch in der Zeit, inkl. Ruheumsatz */
  gesamt: number
}

export interface SportErgebnis {
  methoden: Methode[]
  /** Mittelwert der Methoden */
  gesamt: number
  /** Zusätzlich zum Alltag verbraucht: Gesamt minus Ruheumsatz (1 MET) in der Zeit */
  netto: number
  kmh?: number
  hinweis?: string
}

const G = 9.81

/** kcal aus Sauerstoffaufnahme (ml/kg/min); 1 l O₂ ≈ 5 kcal (ACSM) */
function kcalAusVo2(vo2: number, kg: number, min: number): number {
  return (vo2 * kg * min * 5) / 1000
}

/** ACSM-Formel für Ergometer: VO₂ = 1,8 × Arbeit (kg·m/min) / kg + 7 */
function vo2Rad(watt: number, kg: number): number {
  return (1.8 * watt * 6.12) / kg + 7
}

/** Benötigte Leistung (W) auf dem Rad: Rollen + Luft + Höhenmeter */
export function radLeistung(kmh: number, kg: number, rad: Radtyp, hm: number, min: number): number {
  const r = RADTYPEN.find((x) => x.id === rad) ?? RADTYPEN[0]
  const v = kmh / 3.6
  const m = kg + r.kg
  const flach = r.crr * m * G * v + 0.5 * 1.2 * r.cda * v ** 3
  const steigen = (m * G * hm) / (min * 60)
  return flach / 0.97 + steigen
}

/** Ruheumsatz in der Zeit (1 MET = 1 kcal je kg und Stunde) */
function ruhe(kg: number, min: number): number {
  return (kg * min) / 60
}

export function sportBerechnen(a: SportAngaben): SportErgebnis | null {
  const { kg, minuten: min } = a
  if (!(kg > 0 && min > 0)) return null
  const def = SPORTARTEN.find((s) => s.id === a.art)
  if (!def) return null
  const h = min / 60
  const methoden: Methode[] = []
  let kmh: number | undefined
  let hinweis: string | undefined

  if (def.eingabe === 'uhr') {
    if (!(a.uhrKcal !== undefined && a.uhrKcal > 0)) return null
    const r = ruhe(kg, min)
    return { methoden: [{ name: 'Wert von Uhr/App', gesamt: a.uhrKcal + r }], gesamt: a.uhrKcal + r, netto: a.uhrKcal }
  }

  if (def.eingabe === 'strecke') {
    if (!(a.km !== undefined && a.km > 0)) return null
    kmh = a.km / h
    const hm = Math.max(0, a.hm ?? 0)
    const meter = a.km * 1000
    const v = meter / min // m/min
    const steigung = hm / meter

    if (a.art === 'laufen') {
      if (kmh > 30) return null
      const vo2 = 3.5 + 0.2 * v + 0.9 * v * steigung
      methoden.push({ name: 'ACSM-Formel (Tempo + Steigung)', gesamt: kcalAusVo2(vo2, kg, min) })
      const steigExtra = kcalAusVo2(0.9 * v * steigung, kg, min)
      methoden.push({ name: 'Compendium 2024 (MET nach Tempo)', gesamt: interpol(LAUFEN_MET, kmh) * kg * h + steigExtra })
      methoden.push({ name: 'Faustregel 1 kcal je kg und km', gesamt: kg * a.km + ruhe(kg, min) + steigExtra })
      if (kmh < 7) hinweis = 'Unter 7 km/h ist das eher schnelles Gehen – dann passt „Gehen" besser.'
    } else if (a.art === 'gehen') {
      if (kmh > 10) return null
      const vo2 = 3.5 + 0.1 * v + 1.8 * v * steigung
      methoden.push({ name: 'ACSM-Formel (Tempo + Steigung)', gesamt: kcalAusVo2(vo2, kg, min) })
      const steigExtra = kcalAusVo2(1.8 * v * steigung, kg, min)
      methoden.push({ name: 'Compendium 2024 (MET nach Tempo)', gesamt: interpol(GEHEN_MET, kmh) * kg * h + steigExtra })
      if (kmh > 6.5) hinweis = 'Die ACSM-Formel gilt bis etwa 6 km/h, darüber schätzt sie eher zu wenig.'
    } else if (a.art === 'rad') {
      if (kmh > 60) return null
      const rad = a.rad ?? 'stadt'
      const watt = radLeistung(kmh, kg, rad, hm, min)
      methoden.push({ name: `Physik + ACSM (≈ ${Math.round(watt)} Watt)`, gesamt: kcalAusVo2(vo2Rad(watt, kg), kg, min) })
      const steigWatt = ((kg + (RADTYPEN.find((r) => r.id === rad)?.kg ?? 15)) * G * hm) / (min * 60)
      methoden.push({
        name: 'Compendium 2024 (MET nach Tempo)',
        gesamt: interpol(RAD_MET, kmh) * kg * h + kcalAusVo2((1.8 * steigWatt * 6.12) / kg, kg, min),
      })
      hinweis = 'Gegenwind, viele Ampeln oder schlechter Belag erhöhen den Verbrauch. Mit Puls wird es genauer.'
    } else if (a.art === 'inline') {
      if (kmh > 40) return null
      methoden.push({ name: 'Compendium 2024 (MET nach Tempo)', gesamt: interpol(INLINE_MET, kmh) * kg * h })
    }
  }

  if (def.eingabe === 'watt') {
    if (!(a.watt !== undefined && a.watt > 0 && a.watt < 1500)) return null
    methoden.push({ name: 'ACSM-Formel (Watt)', gesamt: kcalAusVo2(vo2Rad(a.watt, kg), kg, min) })
    // Faustregel: Wirkungsgrad ~ 24 % → 1 kJ Arbeit ≈ 1 kcal Verbrauch
    methoden.push({ name: 'Faustregel 1 kJ Arbeit ≈ 1 kcal', gesamt: (a.watt * min * 60) / 1000 / 0.24 / 4.184 })
  }

  if (def.eingabe === 'stufe') {
    const st = def.stufen?.[a.stufe ?? 0] ?? def.stufen?.[0]
    if (!st) return null
    methoden.push({ name: `Compendium 2024 (${st.met} MET, Code ${st.code})`, gesamt: st.met * kg * h })
  }

  // Puls-Formel nach Keytel u. a. (2005), gilt für Dauerbelastung etwa ab Puls 90
  if (a.puls !== undefined && a.puls >= 90 && a.puls <= 210 && a.alter && a.geschlecht) {
    const kj =
      a.geschlecht === 'm'
        ? -55.0969 + 0.6309 * a.puls + 0.1988 * kg + 0.2017 * a.alter
        : -20.4022 + 0.4472 * a.puls - 0.1263 * kg + 0.074 * a.alter
    if (kj > 0) methoden.push({ name: 'Puls-Formel (Keytel 2005)', gesamt: (kj / 4.184) * min })
  }

  if (!methoden.length) return null
  const gesamt = methoden.reduce((s, m) => s + m.gesamt, 0) / methoden.length
  const netto = Math.max(0, gesamt - ruhe(kg, min))
  return { methoden, gesamt, netto, kmh, hinweis }
}

export const QUELLEN = [
  'Mifflin MD, St Jeor ST u. a. (1990): A new predictive equation for resting energy expenditure in healthy individuals. Am J Clin Nutr 51:241–247.',
  'Roza AM, Shizgal HM (1984): The Harris Benedict equation reevaluated. Am J Clin Nutr 40:168–182.',
  'Müller MJ u. a. (2004): World Health Organization equations have shortcomings for predicting resting energy expenditure in persons from a modern, affluent population: generation of a new reference standard from a retrospective analysis of a German database. Am J Clin Nutr 80:1379–1390.',
  'Katch-McArdle: McArdle WD, Katch FI, Katch VL: Exercise Physiology (Grundumsatz aus fettfreier Masse).',
  'FAO/WHO/UNU (2004): Human energy requirements, Kapitel 5 (PAL aus Tagesablauf, Tabelle 5.1).',
  'Herrmann SD u. a. (2024): 2024 Adult Compendium of Physical Activities. J Sport Health Sci 13:6–12, pacompendium.com.',
  'American College of Sports Medicine: ACSM’s Guidelines for Exercise Testing and Prescription, Formeln für Gehen, Laufen und Ergometer.',
  'Margaria R u. a. (1963): Energy cost of running. J Appl Physiol 18:367–370 (Faustregel ~1 kcal je kg und km).',
  'Keytel LR u. a. (2005): Prediction of energy expenditure from heart rate monitoring during submaximal exercise. J Sports Sci 23:289–297.',
]
