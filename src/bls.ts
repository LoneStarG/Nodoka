// Bundeslebensmittelschlüssel (BLS) 4.0 – deutsche Nährwertdatenbank mit rund
// 7.000 Lebensmitteln und Gerichten. Herausgeber: Max Rubner-Institut,
// Lizenz CC BY 4.0, https://blsdb.de. Die Datei public/bls.json enthält daraus
// nur Name, kcal, Eiweiß, Fett und Kohlenhydrate je 100 g.
import type { Lebensmittel } from './types'
import { normal } from './util'

type Zeile = [name: string, kcal: number, e: number | null, f: number | null, kh: number | null]

let eintraege: { lm: Lebensmittel; such: string }[] | null = null
let laeuft: Promise<void> | null = null

/** Lädt die Daten einmal (danach aus dem Zwischenspeicher, auch offline). */
export function blsLaden(): Promise<void> {
  laeuft ??= fetch(`${import.meta.env.BASE_URL}bls.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`Fehler ${r.status}`)
      return r.json() as Promise<Zeile[]>
    })
    .then((zeilen) => {
      eintraege = zeilen.map(([name, kcal, e, f, kh]) => ({
        such: normal(name),
        lm: {
          id: `bls:${name}`,
          name,
          basis: 'g',
          kcal100: kcal,
          e100: e ?? undefined,
          f100: f ?? undefined,
          kh100: kh ?? undefined,
          einheiten: [],
          quelle: 'liste',
          genutzt: 0,
          zuletzt: 0,
        },
      }))
    })
    .catch((e) => {
      laeuft = null // beim nächsten Öffnen neu versuchen
      throw e
    })
  return laeuft
}

/** Sucht in den geladenen Daten; alle Wörter müssen vorkommen. */
export function blsSuche(text: string, ohne: Set<string>, max = 40): Lebensmittel[] {
  if (!eintraege) return []
  const woerter = normal(text).split(/\s+/).filter(Boolean)
  if (!woerter.length) return []
  const treffer = eintraege.filter((x) => !ohne.has(x.lm.id) && woerter.every((w) => x.such.includes(w)))
  // Treffer am Namensanfang zuerst, dann kurze (= allgemeinere) Namen
  const rang = (x: { such: string }) => (x.such.startsWith(woerter[0]) ? 0 : 1000) + x.such.length
  return treffer
    .sort((a, b) => rang(a) - rang(b))
    .slice(0, max)
    .map((x) => x.lm)
}
