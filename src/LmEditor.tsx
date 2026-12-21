import { useState } from 'react'
import { Blatt } from './Blatt'
import { produktTeilen } from './gemeinsam'
import type { Einheit, Lebensmittel } from './types'
import { fmt, zahl } from './util'

interface Props {
  lm: Lebensmittel
  titel: string
  hinweis?: string
  /** Beim Prüfen von Vorschlägen: nicht selbst wieder als Vorschlag einreichen */
  nichtTeilen?: boolean
  onSpeichern: (lm: Lebensmittel) => void
  onLoeschen?: () => void
  onZurueck: () => void
}

function txt(n: number | undefined, stellen = 1): string {
  return n === undefined || !Number.isFinite(n) ? '' : fmt(n, stellen)
}

/** Lebensmittel anlegen/bearbeiten: kcal, Nährwerte und eigene Einheiten */
export function LmEditor(props: Props) {
  /** Speichern und – mit Konto – für die gemeinsame Produktdatenbank vorschlagen */
  const fertig = (lm: Lebensmittel) => {
    if (!props.nichtTeilen) produktTeilen(lm)
    props.onSpeichern(lm)
  }
  const { lm } = props
  const ersteE = lm.einheiten[0]
  const [proPortion, setProPortion] = useState(Boolean(lm.nurPortion || (lm.proPortion && ersteE)))
  const [name, setName] = useState(lm.name)
  const [marke, setMarke] = useState(lm.marke ?? '')
  const [basis, setBasis] = useState(lm.basis)
  const [kcal100, setKcal100] = useState(lm.nurPortion ? '' : txt(lm.kcal100, 0))
  const [e, setE] = useState(txt(lm.e100))
  const [f, setF] = useState(txt(lm.f100))
  const [kh, setKh] = useState(txt(lm.kh100))
  const [barcode, setBarcode] = useState(lm.barcode ?? '')
  // Angabe pro Portion
  const [pName, setPName] = useState(ersteE?.name ?? 'Portion')
  const [pKcal, setPKcal] = useState(
    lm.nurPortion ? txt(lm.kcal100, 0) : ersteE ? txt((lm.kcal100 * ersteE.gramm) / 100, 0) : '',
  )
  const [pGramm, setPGramm] = useState(lm.nurPortion || !ersteE ? '' : txt(ersteE.gramm))
  // Einheiten (im Portions-Modus: alle außer der ersten)
  const [einheiten, setEinheiten] = useState<{ name: string; gramm: string }[]>(
    lm.einheiten.map((u) => ({ name: u.name, gramm: txt(u.gramm) })),
  )
  const [fehler, setFehler] = useState('')

  const weitere = proPortion && ersteE ? einheiten.slice(1) : einheiten
  const setWeitere = (neu: { name: string; gramm: string }[]) =>
    setEinheiten(proPortion && ersteE ? [einheiten[0], ...neu] : neu)

  const speichern = () => {
    if (!name.trim()) return setFehler('Bitte einen Namen eingeben.')
    const sauber: Einheit[] = []
    for (const u of weitere) {
      const gr = zahl(u.gramm)
      if (!u.name.trim() && !u.gramm.trim()) continue
      if (!u.name.trim() || !(gr > 0)) return setFehler('Jede Einheit braucht einen Namen und ein Gewicht.')
      if (u.name.trim() === 'g' || u.name.trim() === 'ml') return setFehler('„g" und „ml" gibt es schon als Einheit.')
      sauber.push({ name: u.name.trim(), gramm: gr })
    }
    const gemeinsam = {
      ...lm,
      name: name.trim(),
      marke: marke.trim() || undefined,
      barcode: barcode.replace(/\D/g, '') || undefined,
      basis,
    }
    if (proPortion) {
      const k = zahl(pKcal)
      if (!(k >= 0)) return setFehler('Bitte die kcal pro Portion eingeben.')
      const gr = zahl(pGramm)
      const pn = pName.trim() || 'Portion'
      if (gr > 0) {
        fertig({
          ...gemeinsam,
          kcal100: (k / gr) * 100,
          einheiten: [{ name: pn, gramm: gr }, ...sauber.filter((u) => u.name !== pn)],
          nurPortion: false,
          proPortion: true,
        })
      } else {
        // Gewicht unbekannt → nur portionsweise eintragbar
        fertig({
          ...gemeinsam,
          kcal100: k,
          e100: undefined,
          f100: undefined,
          kh100: undefined,
          einheiten: [{ name: pn, gramm: 100 }],
          nurPortion: true,
          proPortion: true,
        })
      }
      return
    }
    const k = zahl(kcal100)
    if (!(k >= 0)) return setFehler(`Bitte die kcal pro 100 ${basis} eingeben.`)
    const opt = (s: string) => {
      const n = zahl(s)
      return n >= 0 ? n : undefined
    }
    fertig({
      ...gemeinsam,
      kcal100: k,
      e100: opt(e),
      f100: opt(f),
      kh100: opt(kh),
      einheiten: sauber,
      nurPortion: false,
      proPortion: false,
    })
  }

  const k100 = proPortion ? (zahl(pKcal) / zahl(pGramm)) * 100 : zahl(kcal100)

  return (
    <Blatt titel={props.titel} onZurueck={props.onZurueck}>
      {props.hinweis && <p className="hinweis kasten">{props.hinweis}</p>}
      <label className="feld">
        <span>Name</span>
        <input value={name} onChange={(ev) => setName(ev.target.value)} placeholder="z. B. Salami" />
      </label>
      <label className="feld">
        <span>Marke (optional)</span>
        <input value={marke} onChange={(ev) => setMarke(ev.target.value)} />
      </label>

      <div className="umschalter">
        <button className={!proPortion ? 'an' : ''} onClick={() => setProPortion(false)}>
          kcal pro 100 {basis}
        </button>
        <button className={proPortion ? 'an' : ''} onClick={() => setProPortion(true)}>
          kcal pro Portion
        </button>
      </div>

      {proPortion ? (
        <>
          <div className="reihe">
            <label className="feld">
              <span>Bezeichnung</span>
              <input value={pName} onChange={(ev) => setPName(ev.target.value)} placeholder="Portion" />
            </label>
            <label className="feld">
              <span>kcal</span>
              <input inputMode="decimal" value={pKcal} onChange={(ev) => setPKcal(ev.target.value)} />
            </label>
          </div>
          <label className="feld">
            <span>Gewicht der Portion in {basis} (optional)</span>
            <input inputMode="decimal" value={pGramm} onChange={(ev) => setPGramm(ev.target.value)} />
          </label>
        </>
      ) : (
        <>
          <div className="reihe">
            <label className="feld">
              <span>kcal pro 100 {basis}</span>
              <input inputMode="decimal" value={kcal100} onChange={(ev) => setKcal100(ev.target.value)} />
            </label>
            <label className="feld schmal">
              <span>Gemessen in</span>
              <select value={basis} onChange={(ev) => setBasis(ev.target.value as 'g' | 'ml')}>
                <option value="g">Gramm</option>
                <option value="ml">Milliliter</option>
              </select>
            </label>
          </div>
          <div className="reihe">
            <label className="feld">
              <span>Eiweiß (g)</span>
              <input inputMode="decimal" value={e} onChange={(ev) => setE(ev.target.value)} placeholder="optional" />
            </label>
            <label className="feld">
              <span>Fett (g)</span>
              <input inputMode="decimal" value={f} onChange={(ev) => setF(ev.target.value)} placeholder="optional" />
            </label>
            <label className="feld">
              <span>Kohlenh. (g)</span>
              <input inputMode="decimal" value={kh} onChange={(ev) => setKh(ev.target.value)} placeholder="optional" />
            </label>
          </div>
        </>
      )}

      <h3>{proPortion ? 'Weitere Einheiten' : 'Eigene Einheiten'}</h3>
      <p className="hinweis">Zum Beispiel „Scheibe" = 12 {basis} oder „Stück" = 9 {basis}.</p>
      {weitere.map((u, i) => {
        const gr = zahl(u.gramm)
        return (
          <div className="reihe einheit-zeile" key={i}>
            <input
              value={u.name}
              placeholder="Name"
              onChange={(ev) => setWeitere(weitere.map((x, j) => (j === i ? { ...x, name: ev.target.value } : x)))}
            />
            <input
              className="kurz"
              inputMode="decimal"
              value={u.gramm}
              placeholder={basis}
              onChange={(ev) => setWeitere(weitere.map((x, j) => (j === i ? { ...x, gramm: ev.target.value } : x)))}
            />
            <span className="einheit-kcal">
              {gr > 0 && k100 >= 0 && Number.isFinite(k100) ? `${fmt((k100 * gr) / 100, 0)} kcal` : `${basis}`}
            </span>
            <button className="mini" onClick={() => setWeitere(weitere.filter((_, j) => j !== i))} aria-label="Einheit entfernen">
              ✕
            </button>
          </div>
        )
      })}
      <button className="knopf zweit" onClick={() => setWeitere([...weitere, { name: '', gramm: '' }])}>
        + Einheit hinzufügen
      </button>

      <label className="feld">
        <span>Strichcode-Nummer (optional)</span>
        <input inputMode="numeric" value={barcode} onChange={(ev) => setBarcode(ev.target.value)} />
      </label>

      {fehler && <p className="fehler">{fehler}</p>}
      <button className="knopf gross" onClick={speichern}>
        Speichern
      </button>
      {props.onLoeschen && (
        <button className="knopf gefahr" onClick={props.onLoeschen}>
          Löschen
        </button>
      )}
    </Blatt>
  )
}
