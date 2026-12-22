// Ziele: Tempo, Grenzen, Einschätzung der Schwere und Tipps. Quellen: ZIEL_QUELLEN unten und docs/ziele.md.
import { bedarf, kfaGueltig, palWoche, type Bedarf, type Profil } from './energie'
import type { GesundheitsProfil } from './naehrstoffe'
import { fmt } from './util'

/** Obergrenzen des Reglers in kg pro Woche */
export const TEMPO_AB = 2.5
/** 1 kg/Woche wurde bei Überernährung im Versuch erreicht: 6 kg in 6 Wochen (docs/ziele.md) */
export const TEMPO_ZU = 1
export const TEMPO_SCHRITT = 0.05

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

export interface Grenzen {
  /** Höchstes Tempo beim Abnehmen, 0 = gesperrt (kg pro Woche) */
  ab: number
  zu: number
  grund?: 'phase' | 'untergewicht' | 'jung'
}

/** Wie weit darf der Regler gehen? */
export function grenzen(p: Profil, kg: number, alter: number, phase?: GesundheitsProfil['phase']): Grenzen {
  const b = bmi(kg, p.groesse)
  if (phase) return { ab: 0, zu: 0.5, grund: 'phase' }
  if (b !== null && b < 18.5) return { ab: 0, zu: TEMPO_ZU, grund: 'untergewicht' }
  if (alter > 0 && alter < 18) return { ab: 0.5, zu: 0.5, grund: 'jung' }
  return { ab: TEMPO_AB, zu: TEMPO_ZU }
}

/** Fehlertext, wenn das gewählte Ziel außerhalb der Grenzen liegt, sonst '' */
export function zielFehler(plan: number, g: Grenzen): string {
  if (plan < 0 && g.ab === 0) return 'Bitte wähle ein Ziel ohne Abnehmen.'
  if (-plan > planAus(g.ab)) return `Bitte wähle höchstens ${fmt(g.ab, 2)} kg Abnahme pro Woche.`
  if (plan > planAus(g.zu)) return `Bitte wähle höchstens ${fmt(g.zu, 2)} kg Zunahme pro Woche.`
  return ''
}

/**
 * Wochen bis zum Zielgewicht. Rechnet Woche für Woche mit dem neuen Gewicht, weil ein
 * leichterer Körper weniger verbraucht. null = mit diesem Ziel nicht erreichbar.
 */
export function wochenBis(p: Profil, kg: number, ziel: number): number | null {
  if (!p.plan || !(ziel > 0) || Math.sign(ziel - kg) !== Math.sign(p.plan)) return null
  let g = kg
  for (let w = 0; w < 520; w++) {
    const t = bedarf(p, g)?.tempo ?? 0
    if (Math.abs(t) < 0.05) return null
    if (Math.abs(ziel - g) <= Math.abs(t)) return w + Math.abs((ziel - g) / t)
    g += t
  }
  return null
}

// ─────────────────────────── Wie schwer wird es? ───────────────────────────

export const STUFEN = ['Locker', 'Gut machbar', 'Fordernd', 'Hart', 'Sehr hart'] as const

export interface Einschaetzung {
  /** 0–4, Index in STUFEN */
  stufe: number
  gruende: string[]
}

/** Körperfett: Angabe, sonst aus BMI, Alter und Geschlecht (Deurenberg 1991), nach Muskelstand verschoben */
function kfaSchaetzen(p: Profil, kg: number, alter: number): number {
  if (kfaGueltig(p.kfa)) return p.kfa
  const roh = 1.2 * (bmi(kg, p.groesse) ?? 24) + 0.23 * alter - (p.geschlecht === 'm' ? 10.8 : 0) - 5.4
  return roh + (p.muskeln === 'viel' ? -6 : p.muskeln === 'wenig' ? 3 : 0)
}

/**
 * Grobe Einschätzung, eigene Heuristik: vor allem der Anteil am Verbrauch, dazu das Tempo
 * im Verhältnis zum Körpergewicht, Fettreserven, Muskelstand und Bewegung.
 */
export function einschaetzen(p: Profil, kg: number, alter: number, b: Bedarf): Einschaetzung | null {
  const diff = Math.abs(b.ziel - b.alltag)
  if (!p.plan || diff < 25) return null
  const anteil = diff / b.alltag
  const rate = (Math.abs(b.tempo) / kg) * 100
  const ab = p.plan < 0
  const gruende = [
    ab
      ? `Du isst etwa ${fmt(anteil * 100, 0)} % weniger, als du verbrauchst.`
      : `Du isst etwa ${fmt(anteil * 100, 0)} % mehr, als du verbrauchst.`,
  ]
  let punkte = anteil * 10 + Math.max(0, rate - 0.5) * 1.5

  if (ab) {
    const kfa = kfaSchaetzen(p, kg, alter)
    const [wenig, viel] = p.geschlecht === 'm' ? [15, 25] : [23, 33]
    if (kfa < wenig) {
      punkte += 1
      gruende.push('Du hast wenig Fettreserven. Dann meldet sich der Hunger früher und Muskeln brauchen mehr Schutz.')
    } else if (kfa > viel) {
      punkte -= 0.5
      gruende.push('Dein Körper hat Reserven, aus denen er gut Energie holen kann. Das macht es leichter.')
    }
    if (p.muskeln === 'viel') gruende.push('Du bringst viele Muskeln mit. Mit Krafttraining und Eiweiß hältst du sie.')
    if (p.muskeln === 'wenig') {
      punkte += 0.3
      gruende.push('Muskeln kannst du nebenbei aufbauen: Wer neu mit Krafttraining anfängt, macht schnell Fortschritte.')
    }
  } else {
    if (p.muskeln === 'viel') {
      punkte += 1
      gruende.push('Mit viel Muskeln wächst neue Muskelmasse langsamer. Hier zählt Geduld.')
    } else if (p.muskeln === 'wenig') {
      punkte -= 0.5
      gruende.push('Am Anfang wachsen Muskeln am schnellsten. Das hilft dir.')
    }
  }

  const sport = p.sportTage
  if (sport !== undefined) {
    if (sport >= 3) {
      punkte += ab ? -0.5 : 0.3
      gruende.push(
        ab
          ? 'Dein regelmäßiger Sport hilft: Er schützt Muskeln und du darfst an Sporttagen mehr essen.'
          : 'Dein Sport verbraucht Energie, die du zusätzlich essen musst. Dafür landet mehr in den Muskeln.',
      )
    } else if (sport === 0) {
      punkte += 0.4
      gruende.push(
        ab
          ? 'Mit etwas Sport wird es leichter, schon zweimal pro Woche hilft.'
          : 'Mit Krafttraining wird aus dem Extra-Essen mehr Muskelmasse.',
      )
    }
  }
  const pal = palWoche(p)
  if (ab && pal < 1.5) gruende.push('Dein Alltag ist eher ruhig. Mehr Schritte geben dir Spielraum beim Essen.')
  if (ab && pal >= 1.8 && anteil > 0.2) {
    punkte += 0.4
    gruende.push('Dein Alltag ist körperlich. Iss vor anstrengenden Stunden etwas, damit die Kraft reicht.')
  }

  const stufe = [1.3, 2.9, 4.1, 5.5].filter((g) => punkte >= g).length
  return { stufe, gruende }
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

/** Passende Tipps. tempo = Tempo, das mit dem Tagesziel wirklich herauskommt; wunsch = am Regler gewählt */
export function tippsFuer(p: Profil, kg: number, tempo: number, wunsch: number): Tipp[] {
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
        text: 'Bei mehr als 1,5 kg pro Woche empfehlen wir vorab einen kurzen Check, zum Beispiel mit Blutwerten. Bei diesem Tempo entstehen auch leichter Gallensteine. Etwas gesundes Fett am Tag, zum Beispiel Öl oder Nüsse, wirkt dem entgegen.',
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
    if ((tempo / kg) * 100 > 0.5)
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
  'Jensen MD u. a. (2014): 2013 AHA/ACC/TOS Guideline for the Management of Overweight and Obesity in Adults. Circulation 129 (Untergrenze 1200 kcal für Frauen, 1500 kcal für Männer; unter 800 kcal nur mit medizinischer Aufsicht).',
  'NICE NG246 (2025): Overweight and obesity management (800–1200 kcal nur mit fachlicher Begleitung, höchstens 12 Wochen).',
  'Stokes CS, Lammert F (2021): Visc Med 37:254–260 (mehr Gallensteine bei über 1,5 kg Abnahme pro Woche, etwas Fett beugt vor).',
  'Longland TM u. a. (2016): Am J Clin Nutr 103:738–746 (2,4 g Eiweiß je kg mit Training: mehr Muskeln trotz starkem Defizit).',
  'Lopez P u. a. (2022): Obesity Reviews 23 (Krafttraining erhält die Muskelmasse beim Abnehmen).',
  'Garthe I u. a. (2011): Int J Sport Nutr Exerc Metab 21:97–104 (langsames und schnelles Abnehmen bei Sportlern).',
  'Iraki J u. a. (2019): Sports 7:154 (Zunahme 0,25–0,5 % pro Woche, 1,6–2,2 g Eiweiß je kg).',
  'Helms ER u. a. (2023): Sports Med Open 9:102 (schnellere Zunahme bringt vor allem mehr Fett).',
  'Norgan NG, Durnin JV (1980): Am J Clin Nutr 33:978–988 (6 kg Zunahme in 6 Wochen bei etwa 1500 kcal extra am Tag).',
  'Deurenberg P u. a. (1991): Br J Nutr 65:105–114 (Körperfett aus BMI, Alter und Geschlecht geschätzt).',
]
