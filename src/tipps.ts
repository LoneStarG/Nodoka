// Ideen für Lebensmittel, die einen Nährstoff liefern (docs/naehrstoffe.md, Abschnitt 9).
// Bevorzugt Lebensmittel, die man schon isst. Mengen kommen aus BLS 4.0, nicht aus dieser Liste.
// Keine Algen (zu viel Jod möglich), Spinat nicht als Calciumquelle.
import type { Bericht, Ergebnis } from './auswertung'
import { blsWerte, werteFuer } from './mikro'
import type { NId, Person } from './naehrstoffe'
import type { Lebensmittel } from './types'

type Merkmal = 'fleisch' | 'fisch' | 'tierisch'

interface Vorschlag {
  /** Anzeigename */
  name: string
  /** Name im BLS 4.0 */
  bls: string
  /** Übliche Portion in g/ml und ihr Name */
  gramm: number
  portion: string
  m?: Merkmal
}

const v = (name: string, bls: string, gramm: number, portion: string, m?: Merkmal): Vorschlag => ({
  name,
  bls,
  gramm,
  portion,
  m,
})

const HAFER = v('Haferflocken', 'Hafer Flocken', 50, '5 EL')
const VOLLKORN = v('Vollkornbrot', 'Vollkornbrot', 50, '1 Scheibe')
const LINSEN = v('Linsen', 'Linse reif, gekocht', 150, '1 Portion gekocht')
const KUERBIS = v('Kürbiskerne', 'Kürbiskern', 20, '1 Handvoll')
const SONNE = v('Sonnenblumenkerne', 'Sonnenblumenkern', 20, '1 Handvoll')
const MANDELN = v('Mandeln', 'Mandel süß', 25, '1 Handvoll')
const KICHER = v('Kichererbsen', 'Kichererbse reif, Konserve, abgetropft', 120, '½ Dose')
const JOGHURT = v('Joghurt', 'Joghurt mild, mind. 3,5 % Fett', 150, '1 Becher', 'tierisch')
const MILCH = v('Milch', 'Vollmilch frisch, 3,5 % Fett, pasteurisiert', 200, '1 Glas', 'tierisch')
const EMMENTALER = v('Emmentaler', 'Emmentaler mind. 45 % Fett i. Tr.', 30, '1 Scheibe', 'tierisch')
const GRUENKOHL = v('Grünkohl', 'Grünkohl gekocht', 150, '1 Portion')
const BROCCOLI = v('Brokkoli', 'Broccoli gekocht', 150, '1 Portion')
const PAPRIKA = v('Paprika', 'Gemüsepaprika rot, roh', 100, '½ Schote')
const ORANGE = v('Orange', 'Orange roh', 150, '1 Stück')
const ERDBEEREN = v('Erdbeeren', 'Erdbeere roh', 150, '1 Schale')
const FELDSALAT = v('Feldsalat', 'Feldsalat/Rapunzel, roh', 50, '1 Portion')
const ERBSEN = v('Erbsen', 'Erbse grün, Konserve, abgetropft', 100, '1 Portion')
const KARTOFFEL = v('Kartoffeln', 'Kartoffel geschält, gekocht', 200, '3 mittlere')
const BANANE = v('Banane', 'Banane roh', 120, '1 Stück')
const TOMATE = v('Tomaten', 'Tomate roh', 120, '2 Stück')
const HIRSE = v('Hirse', 'Hirse gekocht', 150, '1 Portion gekocht')
const RIND = v('Rindfleisch', 'Rind Hüfte, roh', 120, '1 Portion', 'fleisch')
const SEELACHS = v('Seelachs', 'Köhler/Seelachs, roh', 125, '1 Filet', 'fisch')
const KABELJAU = v('Kabeljau', 'Dorsch/Kabeljau, roh', 125, '1 Filet', 'fisch')
const EI = v('Ei', 'Hühnerei gekocht', 60, '1 Stück', 'tierisch')
const HERING = v('Hering', 'Hering roh', 100, '1 Filet', 'fisch')
const MAKRELE = v('Makrele', 'Makrele geräuchert', 100, '1 Filet', 'fisch')
const LACHS = v('Lachs', 'Lachs roh', 125, '1 Filet', 'fisch')
const RAPSOEL = v('Rapsöl', 'Rapsöl/Rüböl', 10, '1 EL')
const LEINOEL = v('Leinöl', 'Leinöl', 10, '1 EL')
const WALNUSS = v('Walnüsse', 'Walnuss', 20, '1 Handvoll')
const LEINSAMEN = v('Leinsamen', 'Leinsamen', 10, '1 EL')
const CHIA = v('Chiasamen', 'Chia-Samen', 10, '1 EL')
const HIMBEEREN = v('Himbeeren', 'Himbeere roh', 125, '1 Schale')
const APFEL = v('Apfel', 'Apfel roh', 150, '1 Stück')
const SONNENOEL = v('Sonnenblumenöl', 'Sonnenblumenöl', 10, '1 EL')
const HASELNUSS = v('Haselnüsse', 'Haselnuss', 20, '1 Handvoll')
const TOFU = v('Tofu', 'Tofu', 100, '1 Portion')
const ERDNUSS = v('Erdnüsse', 'Erdnuss geröstet', 25, '1 Handvoll')

const VORSCHLAEGE: Partial<Record<NId, Vorschlag[]>> = {
  FIBT: [VOLLKORN, HAFER, LINSEN, KICHER, LEINSAMEN, HIMBEEREN, APFEL, GRUENKOHL],
  MG: [HAFER, VOLLKORN, KUERBIS, SONNE, MANDELN, LINSEN, HASELNUSS],
  CA: [JOGHURT, MILCH, EMMENTALER, GRUENKOHL, BROCCOLI, TOFU],
  FE: [LINSEN, KICHER, HAFER, HIRSE, KUERBIS, RIND],
  ZN: [RIND, EMMENTALER, HAFER, KUERBIS, LINSEN],
  ID: [SEELACHS, KABELJAU, MILCH, JOGHURT, EI],
  FOL: [FELDSALAT, ERBSEN, GRUENKOHL, BROCCOLI, PAPRIKA, HAFER, ERDBEEREN, ORANGE],
  K: [KARTOFFEL, LINSEN, BANANE, TOMATE, MANDELN],
  VITC: [PAPRIKA, BROCCOLI, ORANGE, ERDBEEREN, KARTOFFEL],
  VITB12: [MILCH, JOGHURT, EMMENTALER, EI, LACHS, RIND],
  EPADHA: [HERING, MAKRELE, LACHS],
  ALA: [RAPSOEL, LEINOEL, WALNUSS, LEINSAMEN, CHIA],
  VITE: [RAPSOEL, SONNENOEL, HASELNUSS, MANDELN],
  VITAA: [v('Karotte', 'Karotte/Möhre, roh', 100, '1 Stück'), v('Grünkohl', 'Grünkohl gekocht', 150, '1 Portion'), EI],
  THIA: [HAFER, VOLLKORN, ERBSEN, SONNE],
  RIBF: [MILCH, JOGHURT, EI, EMMENTALER],
  NIAEQ: [v('Hähnchenbrust', 'Hähnchen Brustfilet, roh', 120, '1 Portion', 'fleisch'), LACHS, ERDNUSS],
  VITB6: [BANANE, KARTOFFEL, LACHS, KICHER],
}

/** Hinweise, die zu einem Nährstoff dazugehören */
export const TIPP_ZUSATZ: Partial<Record<NId, string>> = {
  FE: 'Mit Vitamin C kombiniert (Paprika, Orange, Beeren) wird Eisen besser aufgenommen. Tee und Kaffee lieber mit etwas Abstand zur Mahlzeit.',
  ZN: 'Einweichen, Keimen und Sauerteig verbessern die Aufnahme aus Getreide und Hülsenfrüchten.',
  FOL: 'Folat ist hitzeempfindlich: Gemüse lieber dünsten als lange kochen.',
  CA: 'Calciumreiches Mineralwasser (über 150 mg/l) hilft ebenfalls.',
  MG: 'Magnesiumreiches Mineralwasser (über 50 mg/l) hilft ebenfalls.',
  ID: 'Jodsalz im Haushalt ist die einfachste Jodquelle. Algen lieber nicht, sie können sehr viel Jod enthalten.',
  VITB12: 'Bei veganer Ernährung kommt Vitamin B12 nur aus Präparaten oder angereicherten Produkten (DGE).',
  EPADHA: 'Vegan liefert Algenöl EPA und DHA. Leinöl und Walnüsse liefern nur ALA.',
}

export interface Tipp {
  id: NId
  ideen: { name: string; text: string; schonGegessen: boolean }[]
  zusatz?: string
}

function passtZuErnaehrung(x: Vorschlag, p: Person | null): boolean {
  const e = p?.gp.ernaehrung
  if (e === 'vegan') return !x.m
  if (e === 'vegetarisch') return x.m !== 'fleisch' && x.m !== 'fisch'
  return true
}

function mengeText(wert: number, einheit: string): string {
  const r = wert >= 10 ? Math.round(wert) : Math.round(wert * 10) / 10
  return `${String(r).replace('.', ',')} ${einheit}`
}

/**
 * Höchstens zwei Nährstoffe mit „öfter einbauen“ (sonst „im Blick behalten“), je bis zu drei Ideen.
 * Zuerst Lebensmittel, die schon im Tagebuch stehen und viel davon liefern.
 */
export function tipps(b: Bericht, p: Person | null, eigene: Map<string, Lebensmittel>, einheit: (id: NId) => string): Tipp[] {
  const kandidaten = b.ergebnisse
    .filter((e) => (e.status === 'oefter' || e.status === 'blick') && e.ref && VORSCHLAEGE[e.id])
    .sort((a, b2) => rang(a) - rang(b2))
    .slice(0, 2)
  return kandidaten.map((e) => {
    const ref = e.ref!.wert
    const ideen: Tipp['ideen'] = []
    // 1) schon gegessen: durchschnittliche Portion, mindestens 10 % des Referenzwerts
    // nach Gehalt pro kcal, damit nicht das größte Gericht gewinnt; grobe Schätzungen nicht vorschlagen
    const dicht = (lm: Lebensmittel) => {
      const w = werteFuer(lm, eigene).werte[e.id]
      return w && w.r[1] < 1 ? w.v / Math.max(lm.kcal100, 20) : 0
    }
    for (const h of [...b.haeufig].sort((x, y) => dicht(y.lm) - dicht(x.lm))) {
      if (ideen.length >= 2) break
      const w = werteFuer(h.lm, eigene).werte[e.id]
      if (!w || w.r[1] >= 1) continue
      const portion = h.gramm / h.anzahl
      const menge = (portion * w.v) / 100
      if (menge < ref * 0.1) continue
      ideen.push({
        name: h.lm.name,
        text: `${Math.round(portion)} ${h.lm.basis} bringen etwa ${mengeText(menge, einheit(e.id))}`,
        schonGegessen: true,
      })
    }
    // 2) allgemeine Ideen
    for (const x of VORSCHLAEGE[e.id] ?? []) {
      if (ideen.length >= 3) break
      if (!passtZuErnaehrung(x, p) || ideen.some((i) => i.name === x.name)) continue
      const w = blsWerte(x.bls)?.[e.id]
      ideen.push({
        name: x.name,
        text: w ? `${x.portion} (${x.gramm} g) bringt etwa ${mengeText((x.gramm * w.v) / 100, einheit(e.id))}` : x.portion,
        schonGegessen: false,
      })
    }
    return { id: e.id, ideen, zusatz: TIPP_ZUSATZ[e.id] }
  })
}

function rang(e: Ergebnis): number {
  // „öfter einbauen“ vor „im Blick behalten“, dann nach Abstand zum Referenzwert
  return (e.status === 'oefter' ? 0 : 10) + e.mitte / (e.ref?.wert ?? 1)
}
