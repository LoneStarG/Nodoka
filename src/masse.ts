// Haushaltsmaße (EL, TL, Tasse …) mit dem Gewicht, das zum Lebensmittel passt.
// Gestrichene Löffel (EL 15 ml, TL 5 ml), Tasse = 200 ml. Quellen und Sicherheit je Regel:
// wissen/masse.json. Sie werden nur berechnet und nicht am Lebensmittel gespeichert; eine eigene
// Einheit mit gleichem Namen geht vor.
import { kategorieZuBls } from './mikro'
import type { Einheit, Lebensmittel } from './types'

export interface Masse {
  einheiten: Einheit[]
  /** false = Lebensmittel nicht erkannt, Gewichte nur grob geschätzt */
  sicher: boolean
}

interface Regel {
  /** Muss auf ein einzelnes Wort des Namens passen */
  wort: RegExp
  /** Zusätzlich: muss auf den ganzen Namen passen */
  ganz?: RegExp
  /** Steht oft nur als Geschmack im Namen („Hüttenkäse Schnittlauch"): daneben sind nur Wörter aus BEIWORT erlaubt */
  allein?: boolean
  /** kcal je 100 g/ml müssen dazu passen, sonst ist es nur eine Geschmacksrichtung („Skyr Himbeere") oder gekocht statt roh */
  kcal: [min: number, max: number]
  masse: Partial<Record<'EL' | 'TL' | 'Tasse' | 'Prise' | 'Handvoll', number>>
  /** Abweichende Werte, wenn das Lebensmittel in ml gemessen wird */
  ml?: Regel['masse']
}

const FLUESSIG = { EL: 15, TL: 5, Tasse: 200 }

/** Die erste passende Regel gilt */
export const REGELN: Regel[] = [
  // Aufstriche vor „Butter" und „Creme"
  { wort: /^(erdnussbutter|nutella|tahini?|nougatcreme|(erdnuss|haselnuss|cashew|cashewnuss|mandel|nuss|sesam)mus)$/, kcal: [450, 720], masse: { EL: 17, TL: 6 } },
  { wort: /^(creme|crème|butter|mus)$/, ganz: /nougat|nuss|peanut|mandel|cashew/, kcal: [450, 720], masse: { EL: 17, TL: 6 } },
  { wort: /(marmelade|konfitüre|fruchtaufstrich|gelee|pflaumenmus)$/, kcal: [120, 300], masse: { EL: 20, TL: 7 } },
  { wort: /(honig|sirup|dicksaft)$/, kcal: [230, 420], masse: { EL: 20, TL: 7, Tasse: 280 }, ml: FLUESSIG },
  // Fette
  { wort: /(öl|schmalz)$/, kcal: [780, 930], masse: { EL: 14, TL: 4.5, Tasse: 180 }, ml: FLUESSIG },
  { wort: /^(.*margarine|butter|.*rahmbutter|butterschmalz|ghee|kräuterbutter)$/, kcal: [340, 780], masse: { EL: 15, TL: 5, Tasse: 190 } },
  // Backen
  { wort: /^(backpulver|natron)$/, kcal: [0, 250], masse: { EL: 12, TL: 4, Prise: 0.5 } },
  { wort: /^(puderzucker|staubzucker)$/, kcal: [370, 410], masse: { EL: 8, TL: 2.5, Tasse: 100 } },
  { wort: /^(erythrit|xylit|xucker)$/, kcal: [0, 410], masse: { EL: 15, TL: 5, Tasse: 170 } },
  { wort: /zucker$/, kcal: [300, 410], masse: { EL: 13, TL: 4, Tasse: 170, Prise: 0.5 } },
  { wort: /(stärke|speisestärke)$/, kcal: [320, 390], masse: { EL: 8, TL: 3, Tasse: 110 } },
  { wort: /(mehl|semmelbrösel|kleie)$/, kcal: [150, 480], masse: { EL: 8, TL: 2.5, Tasse: 105 } },
  { wort: /^(kakao|kakaopulver|backkakao|trinkschokoladenpulver)$/, kcal: [230, 450], masse: { EL: 5, TL: 2, Tasse: 70 } },
  { wort: /^(.*(protein|eiweiß|eiweiss|molken|milch)pulver|whey)$/, kcal: [300, 520], masse: { EL: 7, TL: 2.5 } },
  { wort: /^(instantkaffee|instantkaffeepulver)$/, kcal: [0, 480], masse: { EL: 5, TL: 2 } },
  // Würzen
  { wort: /^(salz|(meer|stein|speise|jod|kräuter|gewürz|koch)salz)$/, kcal: [0, 40], masse: { EL: 18, TL: 6, Prise: 0.5 } },
  { wort: /^(pfeffer|zimt|currypulver|kurkuma|kreuzkümmel|paprikapulver|muskat|oregano|thymian|basilikum)$/, allein: true, kcal: [0, 420], masse: { EL: 7, TL: 2, Prise: 0.5 } },
  { wort: /^(petersilie|schnittlauch|dill|koriander)$/, allein: true, kcal: [0, 330], masse: { EL: 4, TL: 1 } },
  { wort: /(ketchup|mayonnaise|mayo|remoulade|senf|pesto|tomatenmark|hummus|dressing|sojasauce|sojasoße|aioli|ajvar)$/, kcal: [30, 780], masse: { EL: 15, TL: 5 } },
  // Milchprodukte
  { wort: /(quark|frischkäse|fraîche|fraiche|schmand|mascarpone|ricotta|hüttenkäse)$/, kcal: [40, 480], masse: { EL: 15, TL: 5, Tasse: 200 }, ml: FLUESSIG },
  { wort: /(joghurt|jogurt|skyr|kefir)$/, kcal: [30, 180], masse: FLUESSIG },
  { wort: /^(parmesan|reibekäse|grana|pecorino)$/, kcal: [330, 480], masse: { EL: 6, TL: 2, Tasse: 80 } },
  // Körner und Samen
  { wort: /^(.*haferflocken|flocken|mehrkornflocken|(dinkel|hirse|schmelz)flocken)$/, kcal: [320, 420], masse: { EL: 6, TL: 2, Tasse: 80 } },
  { wort: /(müsli|müslimischung|granola)$/, kcal: [300, 520], masse: { EL: 7, Tasse: 95 } },
  { wort: /^(leinsamen|chiasamen|chia|sesam|mohn|hanfsamen|flohsamen|flohsamenschalen)$/, allein: true, kcal: [170, 620], masse: { EL: 10, TL: 3 } },
  { wort: /^(sonnenblumenkerne?|kürbiskerne?|pinienkerne?)$/, kcal: [480, 680], masse: { EL: 10, TL: 3, Handvoll: 25 } },
  { wort: /^(grieß|.*weizengrieß|polenta)$/, kcal: [50, 220], masse: { EL: 15, Tasse: 200 } },
  { wort: /^(couscous|bulgur|quinoa|hirse|amaranth)$/, kcal: [50, 220], masse: { EL: 12, Tasse: 150 } },
  { wort: /^(grieß|.*weizengrieß|couscous|bulgur|polenta|quinoa|hirse|amaranth)$/, kcal: [300, 400], masse: { EL: 10, TL: 3.5, Tasse: 135 } },
  { wort: /^(reis|(basmati|langkorn|jasmin|risotto|rundkorn|natur|wild|vollkorn)reis)$/, kcal: [80, 220], masse: { EL: 15, Tasse: 150 } },
  { wort: /^(reis|(basmati|langkorn|jasmin|risotto|rundkorn|natur|wild|vollkorn)reis)$/, kcal: [300, 400], masse: { EL: 13, TL: 4, Tasse: 170 } },
  { wort: /^((berg|teller|beluga)?linsen?|(kicher)?erbsen?|(kidney|augen|garten|mung|soja)?bohnen?|(zucker|gemüse)?mais)$/, kcal: [30, 380], masse: { EL: 15, Tasse: 160 } },
  // Nüsse und Obst
  { wort: /^(.*nuss|.*nüsse|.*nusskerne|mandeln?|pistazien?|nussmischung|studentenfutter)$/, ganz: /gemahlen|gehackt|gehobelt/, kcal: [480, 750], masse: { EL: 7, TL: 2.5, Tasse: 90 } },
  { wort: /^((erd|hasel|wal|para|pekan|cashew|macadamia|kokos)?(nuss|nüsse|nusskerne)|mandeln?|pistazien?|nussmischung|studentenfutter)$/, kcal: [430, 750], masse: { Handvoll: 25, EL: 10 } },
  { wort: /^kokosraspeln?$/, kcal: [550, 720], masse: { EL: 6, TL: 2, Tasse: 70 } },
  { wort: /^(rosinen?|sultaninen?|cranberries|cranberry)$/, kcal: [250, 380], masse: { EL: 10, Handvoll: 25 } },
  { wort: /^(heidelbeeren?|blaubeeren?|himbeeren?|brombeeren?|johannisbeeren?|beerenmischung)$/, allein: true, kcal: [20, 90], masse: { Handvoll: 50, EL: 9, Tasse: 120 } },
  { wort: /^(apfelmus|apfelmark|.*kompott)$/, kcal: [30, 130], masse: FLUESSIG },
  // Flüssiges
  { wort: /(milch|sahne|cuisine|essig|wasser|saft|brühe|(hafer|soja|mandel|reis|kokos)drink)$/, kcal: [0, 380], masse: FLUESSIG },
]

const REIS = /\b(basmati|langkorn|jasmin|risotto|rundkorn|natur|wild|vollkorn)?reis\b/g

/** Fertiges Essen, dessen Name nur nach einer Zutat klingt */
const GERICHT =
  /kuchen|torte|gebäck|brot|brötchen|toast|keks|plätzchen|cookie|waffel|schokolade|schoko-|riegel|praline|bonbon|fruchtgummi|eis\b|suppe|eintopf|salat|wurst|chips|flips|pizza|auflauf|teig|biskuit|krokant|dragiert|brei|porridge|pudding|bratling|schnitzel|nudeln|spätzle|schorle|limonade|likör|wein\b|püree|snack|cracker|kräcker|kapsel|tablette|plunder|schnecke|schnitte|donut|stange|brezel|sticks|bällchen|burger|bohnen? ?kaffee|würfelzucker|gepufft|pops|minis|bar\b|whip|spray/

const BEIWORT =
  /^(bio|getrocknet|gefriergetrocknet|gehackt|gemahlen|geschrotet|geröstet|geschält|gezuckert|ungesüßt|gedünstet|tiefgefroren|frisch|roh|fein|mild|samen|kulturen?|wald|(schwarz|weiß|rot|bunt|grün|frisch|fein|gemahlen|gehackt)e?[rs]?)$/

/** Grobe Schätzung, wenn das Lebensmittel nicht erkannt wird */
const GROB: Regel['masse'] = { EL: 15, TL: 5, Tasse: 150 }

export function regelFuer(name: string, kcal: number): Regel | undefined {
  const ganz = name.toLowerCase()
  // „Kürbissuppe mit Kokosmilch" ist keine Kokosmilch: nur der Teil vor „mit", „in", Komma … zählt
  const kopf = ganz.split(/\s(?:mit|in|aus|von|für|auf|und|ohne|weniger)\s|[,(]/)[0]
  // „Reis" endet auf „eis", ist aber keins
  if (GERICHT.test(kopf.replace(REIS, ''))) return undefined
  const woerter = kopf.split(/[^\p{L}]+/u).filter(Boolean)
  return REGELN.find(
    (r) =>
      kcal >= r.kcal[0] &&
      kcal <= r.kcal[1] &&
      woerter.some((w) => r.wort.test(w)) &&
      (!r.ganz || r.ganz.test(ganz)) &&
      (!r.allein || woerter.every((w) => r.wort.test(w) || BEIWORT.test(w))),
  )
}

const LANG: Record<string, string> = { esslöffel: 'el', teelöffel: 'tl' }

/** „Esslöffel" und „EL" sind dasselbe */
function gleich(a: string, b: string): boolean {
  const k = (s: string) => LANG[s.trim().toLowerCase()] ?? s.trim().toLowerCase()
  return k(a) === k(b)
}

/** Haushaltsmaße, die zu den eigenen Einheiten des Lebensmittels dazukommen */
export function haushaltsmasse(lm: Lebensmittel): Masse {
  if (lm.nurPortion) return { einheiten: [], sicher: true }
  let regel = lm.quelle === 'rezept' ? undefined : regelFuer(lm.name, lm.kcal100)
  if (!regel && lm.quelle !== 'rezept') {
    const bls = kategorieZuBls(lm.kategorien)
    if (bls && bls.g < 3) regel = regelFuer(bls.name, lm.kcal100)
  }
  const ml = lm.basis === 'ml'
  const masse = regel ? ((ml && regel.ml) || regel.masse) : ml ? FLUESSIG : GROB
  return {
    einheiten: Object.entries(masse)
      .map(([name, gramm]) => ({ name, gramm }))
      .filter((m) => !lm.einheiten.some((u) => gleich(u.name, m.name))),
    sicher: regel !== undefined,
  }
}
