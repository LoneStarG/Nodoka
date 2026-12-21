import type { Mahlzeit } from './types'

export function neueId(): string {
  // crypto.randomUUID gibt es nur über HTTPS/localhost
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10)
}

export function datumStr(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const t = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${t}`
}

export function heute(): string {
  return datumStr(new Date())
}

export function alsDatum(s: string): Date {
  const [j, m, t] = s.split('-').map(Number)
  return new Date(j, m - 1, t)
}

export function tagVerschieben(s: string, tage: number): string {
  const d = alsDatum(s)
  d.setDate(d.getDate() + tage)
  return datumStr(d)
}

export function datumAnzeige(s: string): string {
  const h = heute()
  if (s === h) return 'Heute'
  if (s === tagVerschieben(h, -1)) return 'Gestern'
  if (s === tagVerschieben(h, 1)) return 'Morgen'
  return alsDatum(s).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })
}

/** Text als Datei herunterladen */
export function dateiSpeichern(name: string, inhalt: string, typ = 'application/json') {
  const url = URL.createObjectURL(new Blob([inhalt], { type: typ }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

/** Zahl aus Eingabe lesen, Komma erlaubt. Ungültig → NaN */
export function zahl(s: string): number {
  const t = s.trim().replace(',', '.')
  if (t === '') return NaN
  return Number(t)
}

/** Zahl ohne unnötige Nachkommastellen, mit Komma */
export function fmt(n: number, stellen = 1): string {
  const f = 10 ** stellen
  return String(Math.round(n * f) / f).replace('.', ',')
}

export function mahlzeitJetzt(): Mahlzeit {
  const h = new Date().getHours()
  if (h < 10) return 'frueh'
  if (h < 15) return 'mittag'
  if (h < 17) return 'snack'
  if (h < 22) return 'abend'
  return 'snack'
}

/** Für die Suche: klein, ohne Akzente, ß→ss */
export function normal(s: string): string {
  return s
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

export function passt(text: string, suche: string): boolean {
  const t = normal(text)
  return normal(suche)
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => t.includes(w))
}
