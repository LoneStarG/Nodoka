// Prüfliste als CSV-Tabelle: am PC (Excel) oder von einer KI prüfen lassen und
// danach wieder einspielen. Maßgeblich ist die Spalte „entscheidung“ (ja/nein).
// Der Strichcode wird beim Einspielen nie aus der Datei gelesen, weil Excel
// lange Nummern gern als 4E+12 speichert.
import type { Vorschlag } from './gemeinsam'
import type { Einheit, Lebensmittel } from './types'
import { fmt, zahl } from './util'

const SPALTEN = [
  'entscheidung',
  'name',
  'marke',
  'basis',
  'kcal100',
  'eiweiss100',
  'fett100',
  'kohlenhydrate100',
  'einheiten',
  'strichcode',
  'hinweis',
  'bisher',
  'id',
  'stand',
] as const
type Spalte = (typeof SPALTEN)[number]
const NOETIG: Spalte[] = ['entscheidung', 'name', 'kcal100', 'id', 'stand']

/** Werte, die nicht zusammenpassen (Hilfe beim Prüfen, keine Sperre) */
export function auffaellig(lm: Lebensmittel): string[] {
  const { e100: e, f100: f, kh100: kh, kcal100: k } = lm
  const r: string[] = []
  if (k > 900) r.push('Mehr als 900 kcal je 100 g gibt es nicht (reines Fett hat 900).')
  if ((e ?? 0) + (f ?? 0) + (kh ?? 0) > 101) r.push('Eiweiß, Fett und Kohlenhydrate ergeben zusammen mehr als 100 g.')
  if (e !== undefined && f !== undefined && kh !== undefined) {
    const soll = 4 * e + 9 * f + 4 * kh
    if (Math.abs(soll - k) > Math.max(25, 0.2 * soll))
      r.push(`Aus den Nährwerten ergeben sich etwa ${fmt(soll, 0)} kcal, angegeben sind ${fmt(k, 0)}.`)
  }
  return r
}

const einheitenText = (u: Einheit[]) => u.map((x) => `${x.name}=${fmt(x.gramm)}`).join(' | ')

function einheitenLesen(s: string): Einheit[] | null {
  const r: Einheit[] = []
  for (const teil of s.split('|')) {
    if (!teil.trim()) continue
    const i = teil.lastIndexOf('=')
    const gramm = zahl(teil.slice(i + 1))
    const name = teil.slice(0, i).trim()
    if (i < 1 || !name || !(gramm > 0)) return null
    r.push({ name, gramm })
  }
  return r
}

/** Text, den Nutzer eingegeben haben, darf in Excel keine Formel werden */
const sicher = (s: string) => (/^[=+\-@\t\r']/.test(s) ? `'${s}` : s)
const entsichern = (s: string) => (/^'[=+\-@\t\r']/.test(s) ? s.slice(1) : s)

const feld = (s: string) => (/[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)

export function alsTabelle(liste: Vorschlag[]): string {
  const n = (x: number | undefined) => (x === undefined ? '' : fmt(x))
  const zeilen = liste.map((v) => {
    const { lm, vorhanden: alt } = v
    const w: Record<Spalte, string> = {
      entscheidung: '',
      name: sicher(lm.name),
      marke: sicher(lm.marke ?? ''),
      basis: lm.basis,
      kcal100: n(lm.kcal100),
      eiweiss100: n(lm.e100),
      fett100: n(lm.f100),
      kohlenhydrate100: n(lm.kh100),
      einheiten: sicher(einheitenText(lm.einheiten)),
      strichcode: lm.barcode ? `'${lm.barcode}` : '',
      hinweis: auffaellig(lm).join(' '),
      bisher: alt
        ? sicher(`${alt.name}: ${n(alt.kcal100)} kcal, E ${n(alt.e100) || '–'}, F ${n(alt.f100) || '–'}, KH ${n(alt.kh100) || '–'}`)
        : '',
      id: v.id,
      stand: v.geaendert,
    }
    return SPALTEN.map((s) => feld(w[s])).join(';')
  })
  // BOM, damit Excel Umlaute richtig liest
  return `\uFEFF${[SPALTEN.join(';'), ...zeilen].join('\r\n')}\r\n`
}

function csvLesen(text: string): string[][] {
  const t = text.replace(/^\uFEFF/, '')
  const kopf = t.split(/\r?\n/, 1)[0]
  const trenner = [';', '\t', ','].find((x) => kopf.includes(x)) ?? ';'
  const zeilen: string[][] = []
  let zeile: string[] = []
  let f = ''
  let zitat = false
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (zitat) {
      if (c !== '"') f += c
      else if (t[i + 1] === '"') {
        f += '"'
        i++
      } else zitat = false
    } else if (c === '"' && f === '') zitat = true
    else if (c === trenner) {
      zeile.push(f)
      f = ''
    } else if (c === '\n') {
      zeile.push(f.replace(/\r$/, ''))
      zeilen.push(zeile)
      zeile = []
      f = ''
    } else f += c
  }
  if (f || zeile.length) zeilen.push([...zeile, f])
  return zeilen.filter((z) => z.some((x) => x.trim()))
}

export interface Pruefplan {
  uebernehmen: { v: Vorschlag; lm: Lebensmittel }[]
  ablehnen: Vorschlag[]
  /** Zeilen ohne Entscheidung (bleiben offen) */
  ohne: number
  fehler: string[]
}

/** Geprüfte Tabelle mit den offenen Vorschlägen abgleichen; null = falsche Datei */
export function planLesen(text: string, offen: Vorschlag[]): Pruefplan | null {
  const [kopf, ...zeilen] = csvLesen(text)
  const spalte = new Map((kopf ?? []).map((s, i) => [s.trim().toLowerCase(), i]))
  if (!NOETIG.every((s) => spalte.has(s))) return null
  const plan: Pruefplan = { uebernehmen: [], ablehnen: [], ohne: 0, fehler: [] }
  const erledigt = new Set<string>()

  for (const z of zeilen) {
    /** undefined = Spalte fehlt, dann bleibt der bisherige Wert */
    const hol = (s: Spalte) => {
      const i = spalte.get(s)
      return i === undefined ? undefined : entsichern((z[i] ?? '').trim())
    }
    const name = hol('name') ?? ''
    const e = (hol('entscheidung') ?? '').toLowerCase()
    if (!e) {
      plan.ohne++
      continue
    }
    const ja = ['ja', 'j', 'x', 'übernehmen'].includes(e)
    if (!ja && !['nein', 'n', 'ablehnen'].includes(e)) {
      plan.fehler.push(`„${name}“: Entscheidung „${e}“ verstehe ich nicht (ja oder nein).`)
      continue
    }
    const v = offen.find((x) => x.id === hol('id'))
    if (!v || erledigt.has(v.id)) {
      plan.fehler.push(`„${name}“ ist nicht mehr offen.`)
      continue
    }
    if (v.geaendert !== hol('stand')) {
      plan.fehler.push(`„${name}“ wurde nach dem Herunterladen geändert, bitte neu prüfen.`)
      continue
    }
    erledigt.add(v.id)
    if (!ja) {
      plan.ablehnen.push(v)
      continue
    }

    const wert = (s: Spalte, alt: number | undefined) => {
      const t = hol(s)
      return t === undefined ? alt : t === '' ? undefined : zahl(t)
    }
    const passt = (n: number | undefined, max: number) => n === undefined || (n >= 0 && n <= max)
    const kcal = wert('kcal100', undefined)
    const [e100, f100, kh100] = [
      wert('eiweiss100', v.lm.e100),
      wert('fett100', v.lm.f100),
      wert('kohlenhydrate100', v.lm.kh100),
    ]
    const u = hol('einheiten')
    const einheiten = u === undefined ? v.lm.einheiten : einheitenLesen(u)
    const basis = hol('basis') ?? v.lm.basis
    if (
      !name ||
      kcal === undefined ||
      !passt(kcal, 1000) ||
      ![e100, f100, kh100].every((n) => passt(n, 100)) ||
      !einheiten ||
      (basis !== 'g' && basis !== 'ml')
    ) {
      plan.fehler.push(`„${name || v.lm.name}“: Ein Wert ist ungültig.`)
      continue
    }
    const marke = hol('marke')
    plan.uebernehmen.push({
      v,
      lm: { ...v.lm, name, marke: marke === undefined ? v.lm.marke : marke || undefined, basis, kcal100: kcal, e100, f100, kh100, einheiten },
    })
  }
  return plan
}
