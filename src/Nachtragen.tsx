import { useState } from 'react'
import { Blatt } from './Blatt'
import { produktTeilen } from './gemeinsam'
import { hinweisFuer } from './mikro'
import { NAEHRSTOFFE, NDEF, type NId } from './naehrstoffe'
import { lmSpeichern } from './store'
import type { Lebensmittel, Mikro } from './types'
import { fmt, zahl } from './util'

/** Felder bei Wasser: so wie auf dem Etikett, in mg pro Liter */
const WASSER_FELDER: { id: NId | 'NA'; name: string; warnAb: number }[] = [
  { id: 'MG', name: 'Magnesium', warnAb: 500 },
  { id: 'CA', name: 'Calcium', warnAb: 700 },
  { id: 'NA', name: 'Natrium', warnAb: 1500 },
  { id: 'K', name: 'Kalium', warnAb: 200 },
]

const OFT: NId[] = ['FIBT', 'NACL', 'CA', 'MG', 'FE', 'ZN', 'VITC', 'VITD', 'VITB12', 'FOL', 'ID']

/** Wert pro 100 g/ml → Anzeige im Formular */
function anzeige(lm: Lebensmittel, id: NId | 'NA', proLiter: boolean): string {
  if (id === 'NA') {
    const salz = lm.mikro?.NACL?.[0]
    // g Salz pro 100 ml → mg Natrium pro Liter
    return salz === undefined ? '' : fmt((salz / 2.5) * 10000, 1)
  }
  const w = lm.mikro?.[id]?.[0]
  if (w === undefined) return ''
  return fmt(proLiter ? w * 10 : w, 3)
}

/** Nährstoffe vom Etikett nachtragen. Landet beim Lebensmittel und (mit Konto) in der gemeinsamen Datenbank. */
export function Nachtragen(props: { lm: Lebensmittel; onFertig: () => void }) {
  const { lm } = props
  const hinweis = hinweisFuer(lm)
  const proLiter = !!hinweis?.proLiter
  const felder: { id: NId | 'NA'; name: string; einheit: string; warnAb: number }[] = proLiter
    ? WASSER_FELDER.map((f) => ({ ...f, einheit: 'mg/l' }))
    : NAEHRSTOFFE.filter((d) => d.art !== 'info' || d.id === 'VITD').map((d) => ({
        id: d.id,
        name: d.name,
        einheit: `${d.einheit}/100 ${lm.basis}`,
        warnAb: d.max100,
      }))
  const [alle, setAlle] = useState(proLiter)
  const [text, setText] = useState<Record<string, string>>(() =>
    Object.fromEntries(felder.map((f) => [f.id, anzeige(lm, f.id, proLiter)])),
  )
  const [warnung, setWarnung] = useState<string | null>(null)
  const sichtbar = alle ? felder : felder.filter((f) => OFT.includes(f.id as NId) || text[f.id])

  const speichern = (trotzdem = false) => {
    const neu: Mikro = { ...lm.mikro }
    const hoch: string[] = []
    for (const f of felder) {
      const t = text[f.id]?.trim() ?? ''
      const id: NId = f.id === 'NA' ? 'NACL' : f.id
      if (t === '') {
        // geleert → eigenen Wert entfernen
        if (neu[id]?.[1] === 'n') delete neu[id]
        continue
      }
      const v = zahl(t)
      if (!(v >= 0)) return setWarnung(`Bei ${f.name} steht keine gültige Zahl.`)
      if (v > f.warnAb) hoch.push(`${f.name} ${fmt(v)} ${f.einheit}`)
      // in „pro 100 g/ml“ umrechnen
      const pro100 = f.id === 'NA' ? ((v / 1000) * 2.5) / 10 : proLiter ? v / 10 : v
      if (pro100 > NDEF[id].max100) return setWarnung(`${f.name}: ${fmt(v)} ${f.einheit} ist nicht möglich. Bitte die Einheit prüfen.`)
      neu[id] = [Math.round(pro100 * 10000) / 10000, 'n']
    }
    if (hoch.length && !trotzdem)
      return setWarnung(`Ungewöhnlich hoch: ${hoch.join(', ')}. Stimmt die Einheit? Dann noch einmal auf Speichern tippen.`)
    const neuLm: Lebensmittel = { ...lm, mikro: Object.keys(neu).length ? neu : undefined }
    lmSpeichern(neuLm)
    produktTeilen(neuLm)
    props.onFertig()
  }

  return (
    <Blatt titel="Werte nachtragen" onZurueck={props.onFertig}>
      <div className="menge-kopf">
        <div className="menge-name">{lm.name}</div>
        {lm.marke && <div className="marke">{lm.marke}</div>}
      </div>
      <p className="hinweis">
        {hinweis ? `${hinweis.text} ` : ''}
        Trag ein, was auf der Packung steht. Leere Felder bleiben „unbekannt“.
        {lm.barcode ? ' Mit Konto hilft dein Eintrag auch allen anderen, die das Produkt scannen.' : ''}
      </p>
      {sichtbar.map((f) => (
        <label className="feld" key={f.id}>
          <span>
            {f.name} ({f.einheit})
          </span>
          <input
            inputMode="decimal"
            value={text[f.id] ?? ''}
            onChange={(e) => {
              setWarnung(null)
              setText({ ...text, [f.id]: e.target.value })
            }}
          />
        </label>
      ))}
      {!alle && (
        <button className="text-knopf" onClick={() => setAlle(true)}>
          Weitere Nährstoffe zeigen
        </button>
      )}
      {warnung && <p className="fehler">{warnung}</p>}
      <button className="knopf gross" onClick={() => speichern(!!warnung?.startsWith('Ungewöhnlich'))}>
        Speichern
      </button>
    </Blatt>
  )
}
