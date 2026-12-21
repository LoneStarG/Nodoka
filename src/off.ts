// Anbindung an Open Food Facts (https://world.openfoodfacts.org) – offene
// Lebensmittel-Datenbank, Lizenz ODbL. Kein Konto und kein Schlüssel nötig.
import { kategorienKuerzen, offMikro } from './offwerte'
import type { Einheit, Lebensmittel } from './types'

const FELDER =
  'code,product_name,product_name_de,brands,nutriments,serving_size,serving_quantity,quantity,product_quantity,categories_tags'

interface OffProdukt {
  code?: string
  product_name?: string
  product_name_de?: string
  brands?: string
  nutriments?: Record<string, number | string | undefined>
  serving_size?: string
  serving_quantity?: number | string
  quantity?: string
  product_quantity?: number | string
  categories_tags?: string[]
}

function num(v: unknown): number | undefined {
  const n = typeof v === 'string' ? Number(v) : typeof v === 'number' ? v : NaN
  return Number.isFinite(n) ? n : undefined
}

function runde(n: number | undefined): number | undefined {
  return n === undefined ? undefined : Math.round(n * 10) / 10
}

/** Wandelt ein OFF-Produkt um. kcal100 = NaN, wenn die Angabe fehlt. */
function umwandeln(p: OffProdukt): Lebensmittel | null {
  const name = (p.product_name_de || p.product_name || '').trim()
  if (!name) return null
  const n = p.nutriments ?? {}
  let kcal = num(n['energy-kcal_100g'])
  if (kcal === undefined) {
    const kj = num(n['energy-kj_100g']) ?? num(n['energy_100g'])
    if (kj !== undefined) kcal = kj / 4.184
  }
  const fluessig = /\d\s*(ml|cl|l)\b/i.test(`${p.quantity ?? ''} ${p.serving_size ?? ''}`)
  const einheiten: Einheit[] = []
  const portion = num(p.serving_quantity)
  if (portion && portion > 0 && portion !== 100) einheiten.push({ name: 'Portion', gramm: portion })
  const packung = num(p.product_quantity)
  if (packung && packung > 0 && packung !== portion) einheiten.push({ name: 'Packung', gramm: packung })
  return {
    id: `off:${p.code ?? name}`,
    name,
    marke: p.brands?.split(',')[0]?.trim() || undefined,
    barcode: p.code,
    basis: fluessig ? 'ml' : 'g',
    kcal100: kcal === undefined ? NaN : Math.round(kcal),
    e100: runde(num(n['proteins_100g'])),
    f100: runde(num(n['fat_100g'])),
    kh100: runde(num(n['carbohydrates_100g'])),
    einheiten,
    mikro: offMikro(n),
    kategorien: kategorienKuerzen(p.categories_tags),
    quelle: 'scan',
    genutzt: 0,
    zuletzt: 0,
  }
}

/** Produkt zum Strichcode. null = nicht in der Datenbank. Wirft bei Netzfehler. */
export async function produktPerCode(code: string): Promise<Lebensmittel | null> {
  const r = await fetch(
    `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${FELDER}&lc=de`,
  )
  if (r.status === 404) return null
  if (!r.ok) throw new Error(`Fehler ${r.status}`)
  const j = (await r.json()) as { status?: number; product?: OffProdukt }
  if (j.status !== 1 || !j.product) return null
  return umwandeln({ ...j.product, code: j.product.code ?? code })
}

/** Textsuche in der Online-Datenbank (nur Produkte mit kcal-Angabe). */
export async function produktSuche(text: string): Promise<Lebensmittel[]> {
  const url =
    'https://world.openfoodfacts.org/cgi/search.pl?action=process&json=1&search_simple=1&page_size=30' +
    `&lc=de&cc=de&fields=${FELDER}&search_terms=${encodeURIComponent(text)}`
  const r = await fetch(url)
  if (!r.ok) throw new Error(`Fehler ${r.status}`)
  const j = (await r.json()) as { products?: OffProdukt[] }
  const liste: Lebensmittel[] = []
  for (const p of j.products ?? []) {
    const lm = umwandeln(p)
    if (lm && Number.isFinite(lm.kcal100)) liste.push(lm)
  }
  return liste
}
