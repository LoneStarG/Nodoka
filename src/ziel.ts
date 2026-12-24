// Ziele: Tempo, Grenzen, Einschätzung der Schwere und Tipps. Quellen: ZIEL_QUELLEN unten und docs/ziele.md.
import { bedarf, kfaGueltig, type Profil } from './energie'
import type { GesundheitsProfil } from './naehrstoffe'
import { fmt } from './util'

/** Enden der Skala in kg pro Woche. Eintippen lässt sich auch mehr. */
export const TEMPO_AB = 2.5
/** 1 kg/Woche wurde bei Überernährung im Versuch erreicht: 6 kg in 6 Wochen (docs/ziele.md) */
export const TEMPO_ZU = 1

/** 1 kg Körpergewicht ≈ 7000 kcal, also 1 kg pro Woche ≈ 1000 kcal am Tag */
export const planAus = (tempo: number) => Math.round(tempo * 1000)

/** Selbst angelegtes Ziel zum Wiederverwenden */
export interface EigenesZiel {
  id: string
  name: string
  /** kcal pro Tag, negativ = Abnehmen */
  plan: number
  zielgewicht?: number
}

export function istEigenesZiel(x: unknown): x is EigenesZiel {
  const z = x as Partial<EigenesZiel> | null
  return (
    !!z &&
    typeof z === 'object' &&
    typeof z.id === 'string' &&
    typeof z.name === 'string' &&
    Number.isFinite(z.plan) &&
    (z.zielgewicht === undefined || Number.isFinite(z.zielgewicht))
  )
}

export function bmi(kg: number, cm: number): number | null {
  return kg > 0 && cm > 0 ? kg / (cm / 100) ** 2 : null
}

/**
 * Wochen bis zum Zielgewicht. Rechnet Woche für Woche mit dem neuen Gewicht, weil ein
 * leichterer Körper weniger verbraucht. null = mit diesem Ziel nicht erreichbar.
 */
export function wochenBis(p: Profil, kg: number, ziel: number): number | null {
  if (!p.plan || !(ziel > 0) || Math.sign(ziel - kg) !== Math.sign(p.plan)) return null
  let g = kg
  for (let w = 0; w < 520; w++) {
    const b = bedarf(p, g)
    if (!b?.brauchbar) return null
    const t = b.tempo
    if (Math.abs(ziel - g) <= Math.abs(t)) return w + Math.abs((ziel - g) / t)
    g += t
  }
  return null
}

// ─────────────────────────── Einschätzung aus dem Gesamtprofil ───────────────────────────

/** 0 passt gut, 1 ehrgeizig, 2 sehr fordernd, 3 kritisch */
export type Grad = 0 | 1 | 2 | 3
export const GRADE = ['passt gut', 'ehrgeizig', 'sehr fordernd', 'kritisch'] as const

export interface Person {
  p: Profil
  kg: number
  alter: number
  phase?: GesundheitsProfil['phase']
}

export interface Einschaetzung {
  grad: Grad
  /** Wichtigstes zuerst */
  gruende: string[]
}

/** Körperfett in %: Angabe, sonst aus BMI, Alter und Geschlecht (Deurenberg 1991), nach Muskeln und Sport verschoben */
export function koerperfett({ p, kg, alter }: Person): number {
  if (kfaGueltig(p.kfa)) return p.kfa
  const roh = 1.2 * (bmi(kg, p.groesse) ?? 24) + 0.23 * alter - (p.geschlecht === 'm' ? 10.8 : 0) - 5.4
  const muskeln = p.muskeln === 'viel' ? -6 : p.muskeln === 'wenig' ? 3 : 0
  const sport = (p.sportTage ?? 0) >= 3 ? -2 : 0
  return Math.min(60, Math.max(p.geschlecht === 'm' ? 6 : 13, roh + muskeln + sport))
}

/** So viel Energie kann 1 kg Körperfett am Tag höchstens liefern (Modell von Alpert 2005: 290 kJ) */
const FETT_KCAL = 69

const stufe = (x: number, grenzen: [number, number, number]) => grenzen.filter((g) => x > g).length as Grad

/**
 * Wie passt ein Tempo zu diesem Körper? Jede Regel gibt einen Grad, der höchste zählt.
 * Quellen und Grenzwerte: docs/ziele.md. Orientierung, keine Diagnose.
 */
export function einschaetzen(person: Person, plan: number): Einschaetzung | null {
  const { p, kg, alter, phase } = person
  const b = bedarf({ ...p, plan }, kg)
  const index = bmi(kg, p.groesse)
  if (!b || index === null || !plan) return null
  const regeln: { grad: Grad; text: string }[] = []
  const regel = (grad: Grad, text: string) => regeln.push({ grad, text })
  const tempo = Math.abs(plan) / 1000
  const rate = (tempo / kg) * 100
  const rateText = `${fmt(rate, 1)} % deines Gewichts pro Woche`

  if (plan < 0) {
    if (index < 18.5)
      regel(3, `Dein Gewicht ist für deine Größe schon niedrig (BMI ${fmt(index, 1)}). Weiter abzunehmen kann Herz, Knochen und Hormone belasten.`)
    else if (index < 20) regel(2, `Du bist nah an der Grenze zum Untergewicht (BMI ${fmt(index, 1)}). Halten oder Muskeln aufbauen bringt dir wahrscheinlich mehr.`)
    if (phase === 'schwanger') regel(3, 'In der Schwangerschaft kann eine Diät dem Kind schaden. Sprich dein Ziel bitte vorher ärztlich ab.')
    const fett = (koerperfett(person) / 100) * kg
    const anteil = -plan / (fett * FETT_KCAL)
    const roh = stufe(anteil, [0.45, 0.7, 1])
    // Bis 0,7 % pro Woche haben auch schlanke Sportler mit Training Muskeln gehalten (Garthe 2011)
    const g = rate <= 0.7 && roh > 1 ? 1 : roh
    regel(
      g,
      g === 0
        ? `Du hast grob geschätzt ${fmt(fett, 0)} kg Fettreserven. Daraus kann dein Körper die fehlende Energie gut holen.`
        : g === 1
          ? `Deine Fettreserven (grob geschätzt ${fmt(fett, 0)} kg) können die fehlende Energie liefern, sind dabei aber gut gefordert.`
          : g === 2
            ? `Deine Fettreserven (grob geschätzt ${fmt(fett, 0)} kg) reichen für dieses Tempo nur knapp. Dann holt sich der Körper leichter Energie aus Muskeln.`
            : `Aus deinen Fettreserven (grob geschätzt ${fmt(fett, 0)} kg) lässt sich so viel Energie am Tag wohl nicht holen. Der Rest käme aus Muskeln.`,
    )
    const r = stufe(rate, [1, 1.5, 2])
    regel(r, r === 0 ? `Das sind ${rateText}, ein Tempo, das gut durchzuhalten ist.` : `Das sind ${rateText}. Bis etwa 1 % gelingt es am leichtesten, Muskeln zu halten.`)

    const unten = p.geschlecht === 'm' ? 1500 : 1200
    if (!b.brauchbar) regel(3, 'Allein übers Essen geht dieses Tempo nicht auf, es bliebe fast nichts zum Essen übrig.')
    else if (b.ziel < 800)
      regel(3, `Es bleiben ${b.ziel} kcal am Tag. Unter 800 kcal gehört das in ärztliche Hände, weil Nährstoffmangel und Kreislaufprobleme drohen.`)
    else if (b.ziel < 1200)
      regel(2, `Es bleiben ${b.ziel} kcal am Tag. Zwischen 800 und 1200 kcal wird sonst mit fachlicher Begleitung und höchstens 12 Wochen lang gegessen.`)
    else if (b.ziel < unten) regel(1, `Es bleiben ${b.ziel} kcal am Tag. Da lohnt es sich, besonders nährstoffreich zu essen.`)

    if (tempo > 1.5) regel(1, 'Bei mehr als 1,5 kg pro Woche entstehen leichter Gallensteine. Etwas Fett zu den Mahlzeiten hilft dagegen.')

    if (phase === 'stillend')
      regel(tempo > 1 ? 3 : tempo > 0.5 ? 2 : 1, 'In der Stillzeit ist langsames Abnehmen in Ordnung, dein Bedarf ist aber höher, als hier steht. Sprich es am besten kurz ärztlich ab.')
    if (alter > 0 && alter < 18)
      regel(tempo > 1 ? 3 : tempo > 0.5 ? 2 : 1, 'Dein Körper wächst noch und braucht dafür viel Energie. Strenge Diäten führen in jungen Jahren auch öfter zu Essstörungen. Hol dir am besten ärztlichen Rat dazu.')
    if (alter >= 65)
      regel(tempo > 1 ? 2 : tempo > 0.5 ? 1 : 0, 'Ab etwa 65 gehen Muskeln und Knochen schneller verloren. Empfohlen werden rund 500 kcal weniger am Tag, dazu Krafttraining und Eiweiß.')

    const mager = Math.round((10.4 / (10.4 + fett)) * 10)
    if (g < 2) regel(0, `Von 10 kg Abnahme wären ohne Training grob ${Math.max(1, mager)} kg kein Fett, sondern vor allem Muskeln und Wasser. Mit Krafttraining und Eiweiß wird es weniger.`)
  } else {
    const r = stufe(rate, [p.muskeln === 'viel' ? 0.35 : 0.5, 1, Infinity])
    regel(
      r,
      r === 0
        ? `Das sind ${rateText}. So kann ein großer Teil davon Muskelmasse werden, wenn du trainierst.`
        : `Das sind ${rateText}. Muskeln wachsen langsamer, deshalb kommt bei diesem Tempo auch mehr Fett dazu.`,
    )
    if (tempo > TEMPO_ZU) regel(2, 'Mehr als 1 kg pro Woche ist auch mit sehr viel Essen kaum zu schaffen.')
    regel(0, `Dafür isst du etwa ${fmt((plan / b.alltag) * 100, 0)} % mehr, als du verbrauchst.`)
    if (index < 16) regel(2, 'Nach langer Zeit mit wenig Essen muss sich der Körper langsam umgewöhnen. Starte bitte mit ärztlicher Begleitung.')
    else if (index < 18.5) regel(0, 'Zunehmen tut dir bei deinem Gewicht gut.')
    else if (index >= 30) regel(1, 'Muskeln kannst du mit Krafttraining auch aufbauen, ohne schwerer zu werden. Das wäre für dich oft der angenehmere Weg.')
    if (p.sportTage === 0) regel(0, 'Mit Krafttraining wird aus dem Extra-Essen mehr Muskelmasse.')
  }

  const grad = Math.max(...regeln.map((x) => x.grad)) as Grad
  // Wird es fordernd, würden beruhigende Sätze das Wichtige verwässern
  const zeigen = regeln.filter((x) => grad < 2 || x.grad > 0).sort((x, y) => y.grad - x.grad)
  return { grad, gruende: zeigen.map((x) => x.text).slice(0, 5) }
}

export interface Zone {
  von: number
  bis: number
  grad: Grad
}

/** Abschnitte der Skala von TEMPO_AB bis TEMPO_ZU, passend zu dieser Person (kg pro Woche, negativ = Abnahme) */
export function zonen(person: Person): Zone[] {
  const liste: Zone[] = []
  for (let i = -TEMPO_AB * 20; i < TEMPO_ZU * 20; i++) {
    // Jeder Abschnitt von 0,05 kg zählt nach seinem äußeren Ende
    const grad = einschaetzen(person, (i < 0 ? i : i + 1) * 50)?.grad
    if (grad === undefined) return []
    const letzte = liste[liste.length - 1]
    if (letzte && letzte.grad === grad && i !== 0) letzte.bis = (i + 1) / 20
    else liste.push({ von: i / 20, bis: (i + 1) / 20, grad })
  }
  return liste
}

/** Schnellstes Tempo in dieser Richtung, das höchstens „ehrgeizig" ist (kg pro Woche, 0 = lieber halten) */
export function vorschlag(person: Person, ab: boolean): number {
  for (let i = (ab ? TEMPO_AB : TEMPO_ZU) * 20; i > 0; i--) {
    const e = einschaetzen(person, (ab ? -i : i) * 50)
    if (e && e.grad <= 1) return i / 20
  }
  return 0
}

// ─────────────────────────── Tipps ───────────────────────────

/** Eiweiß in g pro Tag; über BMI 25 zählt das Gewicht bei BMI 25 */
export function eiweiss(p: Profil, kg: number, tempo: number): [number, number] {
  const basis = Math.min(kg, 25 * (p.groesse / 100) ** 2)
  const [a, b] = tempo < 0 ? (tempo < -0.5 ? [1.6, 2.4] : [1.2, 1.6]) : [1.6, 2.2]
  const r = (x: number) => Math.round((x * basis) / 5) * 5
  return [r(a), r(b)]
}

export interface Tipp {
  titel: string
  text: string
}

/** Passende Tipps zum gewählten Tempo (kg pro Woche, negativ = Abnahme) */
export function tippsFuer(p: Profil, kg: number, wunsch: number): Tipp[] {
  if (!wunsch) return []
  const [von, bis] = eiweiss(p, kg, wunsch)
  const t: Tipp[] = []
  const w = Math.abs(wunsch)
  if (wunsch < 0) {
    t.push({
      titel: `Eiweiß: etwa ${von}–${bis} g am Tag`,
      text:
        (w > 0.5 ? 'Für eine so schnelle Abnahme empfehlen wir mehr Eiweiß, damit deine Muskeln erhalten bleiben. ' : 'Das hält satt und schützt deine Muskeln. ') +
        'Gut sind Magerquark, Skyr, Eier, Fisch, Geflügel, Tofu und Linsen. Bei einer Nierenerkrankung bitte vorher ärztlich klären.',
    })
    t.push({
      titel: 'Krafttraining, 2–3 Mal pro Woche',
      text: 'Es ist der beste Schutz für deine Muskeln beim Abnehmen. Übungen mit dem eigenen Körpergewicht reichen für den Anfang.',
    })
    if (w > 0.5)
      t.push({
        titel: 'So viel Bewegung wie möglich',
        text: 'Gehen, Rad fahren, Treppen: Alles zählt. Trag Sport im Tagebuch ein, dann darfst du an dem Tag mehr essen und bleibst trotzdem auf Kurs.',
      })
    if (w > 0.75)
      t.push({
        titel: 'Große Portionen, wenig Kalorien',
        text: 'Gemüse, Salat, Suppen, Kartoffeln und Beeren machen satt. Trink über den Tag verteilt viel Wasser oder ungesüßten Tee.',
      })
    if (w >= 1) {
      t.push({
        titel: 'In Etappen planen',
        text: 'Leg nach 8 bis 12 Wochen eine Pause ein, in der du dein Gewicht hältst. Das hilft Kopf und Körper beim Durchhalten.',
      })
      t.push({
        titel: 'Medikamente im Blick',
        text: 'Nimmst du etwas gegen Diabetes oder Bluthochdruck, sag in der Praxis vorher Bescheid. Mit weniger Essen und Gewicht passt die Dosis oft nicht mehr.',
      })
    }
    if (w > 1.5)
      t.push({
        titel: 'Hol dir Rückenwind aus der Arztpraxis',
        text: 'Bei mehr als 1,5 kg pro Woche empfehlen wir vorab einen kurzen Check, zum Beispiel mit Blutwerten. Etwas Öl oder Nüsse zu den Mahlzeiten beugt außerdem Gallensteinen vor.',
      })
  } else {
    t.push({
      titel: `Eiweiß: etwa ${von}–${bis} g am Tag`,
      text: 'Verteil es auf 3 bis 5 Mahlzeiten. Mehr bringt den Muskeln kaum zusätzlich etwas. Bei einer Nierenerkrankung bitte vorher ärztlich klären.',
    })
    t.push({
      titel: 'Krafttraining, 2–4 Mal pro Woche',
      text: 'Damit baut dein Körper aus dem Extra-Essen Muskeln auf. Steigere Gewichte oder Wiederholungen nach und nach.',
    })
    t.push({
      titel: 'Viel Energie in kleinen Portionen',
      text: 'Nüsse, Nussmus, Öl, Käse, Haferflocken, Trockenobst und Avocado. Öfter kleine Mahlzeiten fallen leichter als wenige große.',
    })
    if (w > 0.25)
      t.push({
        titel: 'Kalorien trinken',
        text: 'Shakes aus Milch, Haferflocken, Banane und Nussmus sättigen weniger als festes Essen. Am besten zwischen den Mahlzeiten.',
      })
    if ((wunsch / kg) * 100 > 0.5)
      t.push({
        titel: 'Gut zu wissen',
        text: 'Muskeln wachsen nur in ihrem eigenen Tempo. Bei so schneller Zunahme kommt deshalb auch mehr Fett dazu. Geht es dir vor allem um Muskeln, sind 0,25–0,5 % deines Gewichts pro Woche ideal.',
      })
  }
  return t
}

/** Kleinstes Gewicht im Normalbereich (BMI 18,5), auf halbe Kilo aufgerundet */
export function mindestGewicht(cm: number): number {
  return Math.ceil(18.5 * (cm / 100) ** 2 * 2) / 2
}

export type Muskeln = NonNullable<Profil['muskeln']>
export const MUSKELN: { wert: Muskeln; name: string }[] = [
  { wert: 'wenig', name: 'eher wenig' },
  { wert: 'normal', name: 'normal' },
  { wert: 'viel', name: 'viel' },
]
export const SPORT_TAGE: { wert: number; name: string }[] = [
  { wert: 0, name: 'nie' },
  { wert: 1, name: '1–2 Mal' },
  { wert: 3, name: '3–4 Mal' },
  { wert: 5, name: '5 Mal und mehr' },
]

export const ZIEL_QUELLEN = [
  'Jensen MD u. a. (2014): 2013 AHA/ACC/TOS Guideline for the Management of Overweight and Obesity in Adults. Circulation 129 (übliche Ziele ab 1200 kcal für Frauen, 1500 kcal für Männer; unter 800 kcal nur mit medizinischer Aufsicht).',
  'NICE NG246 (2025): Overweight and obesity management (800–1200 kcal nur mit fachlicher Begleitung, höchstens 12 Wochen).',
  'Stokes CS, Lammert F (2021): Visc Med 37:254–260 (mehr Gallensteine bei über 1,5 kg Abnahme pro Woche, etwas Fett beugt vor).',
  'Longland TM u. a. (2016): Am J Clin Nutr 103:738–746 (2,4 g Eiweiß je kg mit Training: mehr Muskeln trotz starkem Defizit).',
  'Lopez P u. a. (2022): Obesity Reviews 23 (Krafttraining erhält die Muskelmasse beim Abnehmen).',
  'Garthe I u. a. (2011): Int J Sport Nutr Exerc Metab 21:97–104 (langsames und schnelles Abnehmen bei Sportlern).',
  'Iraki J u. a. (2019): Sports 7:154 (Zunahme 0,25–0,5 % pro Woche, 1,6–2,2 g Eiweiß je kg).',
  'Helms ER u. a. (2023): Sports Med Open 9:102 (schnellere Zunahme bringt vor allem mehr Fett).',
  'Norgan NG, Durnin JV (1980): Am J Clin Nutr 33:978–988 (6 kg Zunahme in 6 Wochen bei etwa 1500 kcal extra am Tag).',
  'Alpert SS (2005): J Theor Biol 233:1–13 (Modell: 1 kg Körperfett liefert höchstens etwa 69 kcal am Tag).',
  'Hall KD (2007): Br J Nutr 97:1059–1063 (Forbes-Formel: je weniger Fett, desto größer der Muskelanteil an der Abnahme).',
  'Purcell K u. a. (2014): Lancet Diabetes Endocrinol 2:954–962 (200 Menschen mit BMI 30–45: schnell und langsam abgenommen, später gleich viel wieder zugenommen).',
  'Ashtary-Larky D u. a. (2020): Br J Nutr 124:1121–1132 (Meta-Analyse: langsames Abnehmen baut etwas mehr Fett ab und schont den Grundumsatz).',
  'Astbury NM u. a. (2018): BMJ 362:k3760 (Menschen mit BMI ab 30: 138 mit 810 kcal am Tag und Begleitung nahmen in einem Jahr 10,7 kg ab, 140 mit üblicher Betreuung 3,1 kg; Nebenwirkungen meist leicht, aber häufiger).',
  'Johansson K u. a. (2014): Int J Obes 38:279–284 (6640 Menschen: bei 500 kcal am Tag dreimal so oft Gallensteine wie bei 1200–1500 kcal).',
  'Patton GC u. a. (1999): BMJ 318:765–768 (rund 1900 Jugendliche: strenge Diäten gehen deutlich öfter mit Essstörungen einher).',
  'NICE NG247 (2025): Maternal and child nutrition (keine Diät in der Schwangerschaft; löst NICE PH27 ab).',
  'EASO: Position Statement on Obesity in Older Adults (rund 500 kcal Defizit, Eiweiß und Krafttraining).',
  'Helms ER, Aragon AA, Fitschen PJ (2014): J Int Soc Sports Nutr 11:20 (0,5–1 % Abnahme pro Woche schont die Muskeln).',
  'Leidy HJ u. a. (2015): Am J Clin Nutr 101:1320S–1329S (1,2–1,6 g Eiweiß je kg beim Abnehmen).',
  'NICE CG32: Nutrition support for adults (BMI unter 16: nach langer Zeit mit wenig Essen vorsichtig steigern).',
  'Deurenberg P u. a. (1991): Br J Nutr 65:105–114 (Körperfett aus BMI, Alter und Geschlecht geschätzt).',
]
