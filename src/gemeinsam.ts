// Gemeinsame Produktdatenbank (Supabase-Tabelle „produkte“), nur mit Konto.
// Was jemand mit Konto selbst anlegt oder korrigiert, landet hier und ist dann
// für alle angemeldeten Konten bei Suche und Scan zu finden.
import { angemeldeterClient } from './sync'
import type { Einheit, Lebensmittel } from './types'

interface ProduktZeile {
  id: string
  barcode: string | null
  name: string
  marke: string | null
  basis: 'g' | 'ml'
  kcal100: number
  e100: number | null
  f100: number | null
  kh100: number | null
  einheiten: Einheit[] | null
}

const FELDER = 'id,barcode,name,marke,basis,kcal100,e100,f100,kh100,einheiten'

function alsLm(p: ProduktZeile): Lebensmittel {
  return {
    id: `p:${p.id}`,
    name: p.name,
    marke: p.marke ?? undefined,
    barcode: p.barcode ?? undefined,
    basis: p.basis === 'ml' ? 'ml' : 'g',
    kcal100: p.kcal100,
    e100: p.e100 ?? undefined,
    f100: p.f100 ?? undefined,
    kh100: p.kh100 ?? undefined,
    einheiten: Array.isArray(p.einheiten) ? p.einheiten.filter((u) => u && u.name && u.gramm > 0) : [],
    quelle: p.barcode ? 'scan' : 'eigen',
    genutzt: 0,
    zuletzt: 0,
  }
}

/** Suche nach Name/Marke; alle Wörter müssen vorkommen. Leer, wenn nicht angemeldet. */
export async function gemeinsameSuche(text: string): Promise<Lebensmittel[]> {
  const sb = await angemeldeterClient()
  if (!sb) return []
  const woerter = text
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/[%_\\,()]/g, ''))
    .filter((w) => w.length > 0)
    .slice(0, 5)
  if (!woerter.length) return []
  let q = sb.from('produkte').select(FELDER).limit(30)
  for (const w of woerter) q = q.ilike('suchtext', `%${w}%`)
  const { data, error } = await q
  if (error) throw error
  return ((data ?? []) as ProduktZeile[]).map(alsLm)
}

/** Produkt zum Strichcode; null = nicht vorhanden oder nicht angemeldet */
export async function gemeinsamPerCode(code: string): Promise<Lebensmittel | null> {
  const sb = await angemeldeterClient()
  if (!sb) return null
  const { data, error } = await sb.from('produkte').select(FELDER).eq('barcode', code).maybeSingle()
  if (error) throw error
  return data ? alsLm(data as ProduktZeile) : null
}

/** Soll dieses Lebensmittel in die gemeinsame Datenbank? */
function teilbar(lm: Lebensmittel): boolean {
  if (lm.nurPortion || lm.rezept || !Number.isFinite(lm.kcal100) || !lm.name.trim()) return false
  if (lm.quelle === 'rezept' || lm.quelle === 'schnell') return false
  if (lm.barcode) return true
  // ohne Strichcode nur selbst angelegte Lebensmittel, keine Kopien aus Listen
  return lm.quelle === 'eigen' && !/^(p|bls|liste|off):/.test(lm.id)
}

/** Nach dem Speichern im Editor aufrufen. Fehler werden nur protokolliert. */
export function produktTeilen(lm: Lebensmittel) {
  if (!teilbar(lm)) return
  void (async () => {
    try {
      const sb = await angemeldeterClient()
      if (!sb) return
      const r1 = (n: number | undefined) => (n === undefined || !Number.isFinite(n) ? null : Math.round(n * 10) / 10)
      const { error } = await sb.rpc('produkt_teilen', {
        p: {
          barcode: lm.barcode ?? null,
          name: lm.name.trim().slice(0, 200),
          marke: lm.marke?.trim().slice(0, 100) || null,
          basis: lm.basis,
          kcal100: r1(lm.kcal100),
          e100: r1(lm.e100),
          f100: r1(lm.f100),
          kh100: r1(lm.kh100),
          einheiten: lm.einheiten.slice(0, 20),
          lokale_id: lm.id,
        },
      })
      if (error) console.warn('Produkt nicht geteilt', error.message)
    } catch (e) {
      console.warn('Produkt nicht geteilt', e)
    }
  })()
}
