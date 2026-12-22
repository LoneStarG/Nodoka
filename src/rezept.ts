// Rezept-Rechnung und Teilen von Rezepten zwischen Handys.
// Ohne Server: das ganze Rezept steckt im Link (nach dem #, wird also an
// keinen Server geschickt). Der Empfänger rechnet die kcal selbst nach.
import type { Einheit, Lebensmittel, Zutat } from './types'
import { neueId } from './util'

export function rezeptSummen(zutaten: Zutat[]) {
  const s = { gramm: 0, kcal: 0, e: 0, f: 0, kh: 0 }
  for (const z of zutaten) {
    s.gramm += z.gramm
    s.kcal += (z.gramm * z.kcal100) / 100
    s.e += (z.gramm * (z.e100 ?? 0)) / 100
    s.f += (z.gramm * (z.f100 ?? 0)) / 100
    s.kh += (z.gramm * (z.kh100 ?? 0)) / 100
  }
  return s
}

/** Baut aus Name, Portionen und Zutaten ein Rezept-Lebensmittel */
export function rezeptAlsLm(lm: Lebensmittel, name: string, portionen: number, zutaten: Zutat[]): Lebensmittel {
  const s = rezeptSummen(zutaten)
  // Nährwerte nur angeben, wenn mindestens eine Zutat welche hat
  const hatMakros = zutaten.some((z) => z.e100 !== undefined || z.f100 !== undefined || z.kh100 !== undefined)
  const pro100 = (wert: number) => (hatMakros ? Math.round((wert / s.gramm) * 1000) / 10 : undefined)
  const portion: Einheit = { name: 'Portion', gramm: Math.round((s.gramm / portionen) * 10) / 10 }
  // Selbst angelegte Einheiten (z. B. „Stück" = 120 g) bleiben erhalten
  const andere = lm.einheiten.filter((u) => u.name !== 'Portion')
  return {
    ...lm,
    id: lm.id || neueId(),
    name: name.trim(),
    basis: 'g',
    kcal100: (s.kcal / s.gramm) * 100,
    e100: pro100(s.e),
    f100: pro100(s.f),
    kh100: pro100(s.kh),
    einheiten: [portion, ...andere],
    quelle: 'rezept',
    proPortion: false,
    rezept: { portionen, zutaten },
    letzteMenge: undefined,
  }
}

// ── Teilen ──

/** Was im Link steckt (kurze Schlüssel, damit der Link kurz bleibt) */
interface Paket {
  v: 1
  /** Name */
  n: string
  /** Portionen */
  p: number
  /** Zutaten: [name, gramm, kcal100, e100, f100, kh100] – fehlende Werte als null */
  z: (string | number | null)[][]
  /** Eigene Einheiten außer „Portion": [name, gramm] */
  u?: (string | number)[][]
}

export interface GeteiltesRezept {
  name: string
  portionen: number
  zutaten: Zutat[]
  einheiten: Einheit[]
}

const MARKE = 'rezept='

function b64url(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function ausB64url(text: string): Uint8Array {
  const s = atob(text.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(s, (c) => c.charCodeAt(0))
}

async function durchStrom(bytes: Uint8Array, strom: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const antwort = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(strom))
  return new Uint8Array(await antwort.arrayBuffer())
}

const r1 = (n: number) => Math.round(n * 10) / 10

/** Erzeugt den Code für den Link. „z…" = gepackt, „j…" = ungepackt (alte Browser) */
export async function rezeptCode(lm: Lebensmittel): Promise<string> {
  const zutaten = lm.rezept?.zutaten ?? []
  const paket: Paket = {
    v: 1,
    n: lm.name,
    p: lm.rezept?.portionen ?? 1,
    z: zutaten.map((z) => {
      const w = [z.name, r1(z.gramm), r1(z.kcal100), z.e100 ?? null, z.f100 ?? null, z.kh100 ?? null]
      while (w.length > 3 && w[w.length - 1] === null) w.pop()
      return w
    }),
  }
  const andere = lm.einheiten.filter((u) => u.name !== 'Portion')
  if (andere.length) paket.u = andere.map((u) => [u.name, u.gramm])
  const bytes = new TextEncoder().encode(JSON.stringify(paket))
  if (typeof CompressionStream !== 'undefined') {
    try {
      return 'z' + b64url(await durchStrom(bytes, new CompressionStream('deflate-raw')))
    } catch {
      // weiter ungepackt
    }
  }
  return 'j' + b64url(bytes)
}

/** Ganzer Link zum Verschicken */
export async function rezeptLink(lm: Lebensmittel): Promise<string> {
  return `${location.href.split('#')[0]}#${MARKE}${await rezeptCode(lm)}`
}

/** Sucht in einem Text (Link, WhatsApp-Nachricht …) den Rezept-Code */
export function codeAusText(text: string): string | null {
  const i = text.indexOf(MARKE)
  if (i < 0) return null
  const m = /^[A-Za-z0-9_-]+/.exec(text.slice(i + MARKE.length))
  return m ? m[0] : null
}

function text(x: unknown, max: number): string | null {
  return typeof x === 'string' && x.trim() ? x.trim().slice(0, max) : null
}

function nummer(x: unknown, max: number): number | null {
  return typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= max ? x : null
}

function optional(x: unknown): number | undefined {
  return nummer(x, 100) ?? undefined
}

/** Liest einen Code. Gibt null zurück, wenn er kaputt oder unvollständig ist. */
export async function rezeptLesen(code: string): Promise<GeteiltesRezept | null> {
  try {
    const roh = ausB64url(code.slice(1))
    let bytes: Uint8Array
    if (code[0] === 'z') bytes = await durchStrom(roh, new DecompressionStream('deflate-raw'))
    else if (code[0] === 'j') bytes = roh
    else return null
    const p = JSON.parse(new TextDecoder().decode(bytes)) as Partial<Paket>
    if (!p || p.v !== 1 || !Array.isArray(p.z)) return null
    const name = text(p.n, 120)
    const portionen = nummer(p.p, 10000)
    if (!name || !portionen) return null
    const zutaten: Zutat[] = []
    for (const z of p.z.slice(0, 300)) {
      if (!Array.isArray(z)) return null
      const zn = text(z[0], 160)
      const gramm = nummer(z[1], 1e6)
      const kcal100 = nummer(z[2], 1000)
      if (!zn || gramm === null || kcal100 === null) return null
      zutaten.push({ name: zn, gramm, kcal100, e100: optional(z[3]), f100: optional(z[4]), kh100: optional(z[5]) })
    }
    if (!zutaten.length || !(zutaten.reduce((a, z) => a + z.gramm, 0) > 0)) return null
    const einheiten: Einheit[] = []
    for (const u of Array.isArray(p.u) ? p.u.slice(0, 20) : []) {
      const un = Array.isArray(u) ? text(u[0], 40) : null
      const ug = Array.isArray(u) ? nummer(u[1], 1e6) : null
      if (un && ug && un !== 'Portion' && un !== 'g' && un !== 'ml') einheiten.push({ name: un, gramm: ug })
    }
    return { name, portionen, zutaten, einheiten }
  } catch {
    return null
  }
}

/** Code aus der aktuellen Adresse (wenn die App über einen Rezept-Link geöffnet wurde) */
export function codeAusAdresse(): string | null {
  return codeAusText(location.hash)
}

const WARTET_SCHLUESSEL = 'kcal-tracker-rezept-wartet'

/**
 * Rezept-Code bis nach dem Anmelden aufheben. Im Speicher statt nur in der Adresse,
 * weil der Bestätigungslink aus der E-Mail die App in einem neuen Tab öffnet.
 */
export function rezeptMerken(code: string) {
  try {
    localStorage.setItem(WARTET_SCHLUESSEL, code)
  } catch {
    // dann eben nur über die Adresse
  }
}

/** Code aus der Adresse oder einer, der noch aufs Anmelden gewartet hat */
export function wartendesRezept(): string | null {
  try {
    return codeAusAdresse() ?? localStorage.getItem(WARTET_SCHLUESSEL)
  } catch {
    return codeAusAdresse()
  }
}

/** Rezept ist erledigt: Code vergessen, damit er beim Neuladen nicht wiederkommt */
export function rezeptErledigt() {
  try {
    localStorage.removeItem(WARTET_SCHLUESSEL)
  } catch {
    // nichts gemerkt
  }
  if (location.hash.includes(MARKE)) history.replaceState(null, '', location.href.split('#')[0])
}
