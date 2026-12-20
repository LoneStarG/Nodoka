import { useState } from 'react'
import { Menge } from './Menge'
import { gewichtSetzen, useDaten } from './store'
import { MAHLZEITEN } from './types'
import type { Eintrag, Lebensmittel, Mahlzeit } from './types'
import { alsDatum, datumAnzeige, fmt, heute, tagVerschieben, zahl } from './util'

interface Props {
  datum: string
  setDatum: (d: string) => void
  onHinzu: (m?: Mahlzeit) => void
}

/** Falls das Lebensmittel gelöscht wurde: Ersatz aus dem Eintrag bauen */
function ersatzLm(e: Eintrag): Lebensmittel {
  const anzahl = e.anzahl && e.anzahl > 0 ? e.anzahl : 1
  return {
    id: e.lmId ?? `eintrag:${e.id}`,
    name: e.name,
    basis: 'g',
    kcal100: e.kcal / anzahl,
    einheiten: [{ name: e.einheit ?? 'Portion', gramm: 100 }],
    quelle: 'schnell',
    nurPortion: true,
    proPortion: true,
    genutzt: 0,
    zuletzt: 0,
  }
}

/** Gewicht des angezeigten Tages; speichert beim Verlassen des Felds oder mit Enter */
function GewichtKarte({ datum }: { datum: string }) {
  const daten = useDaten()
  const wert = daten.gewichte[datum]
  const [text, setText] = useState(wert === undefined ? '' : fmt(wert))
  const [fehler, setFehler] = useState(false)
  // letzter früherer Wert als Orientierung
  const davor = Object.keys(daten.gewichte)
    .filter((d) => d < datum)
    .sort()
    .pop()

  const speichern = () => {
    if (!text.trim()) {
      if (wert !== undefined) gewichtSetzen(datum, null)
      return setFehler(false)
    }
    const kg = zahl(text)
    if (!(kg >= 20 && kg <= 400)) return setFehler(true)
    setFehler(false)
    const rund = Math.round(kg * 10) / 10
    gewichtSetzen(datum, rund)
    setText(fmt(rund))
  }

  return (
    <form
      className="karte gewicht"
      onSubmit={(e) => {
        e.preventDefault()
        speichern()
        ;(document.activeElement as HTMLElement | null)?.blur()
      }}
    >
      <label htmlFor="gewicht">Gewicht</label>
      <span className={fehler ? 'gewicht-info fehler' : 'gewicht-info'}>
        {fehler
          ? 'Bitte kg eingeben, z. B. 82,4'
          : wert !== undefined && zahl(text) === wert
            ? 'gespeichert'
            : davor
              ? `zuletzt ${fmt(daten.gewichte[davor])} kg`
              : ''}
      </span>
      <input
        id="gewicht"
        inputMode="decimal"
        value={text}
        placeholder="–"
        onChange={(e) => setText(e.target.value)}
        onBlur={speichern}
      />
      <span>kg</span>
    </form>
  )
}

export function Heute(props: Props) {
  const daten = useDaten()
  const [bearbeite, setBearbeite] = useState<Eintrag | null>(null)
  const { datum } = props
  const ziel = daten.einstellungen.ziel

  const tag = daten.eintraege.filter((e) => e.datum === datum).sort((a, b) => a.zeit - b.zeit)
  const summe = tag.reduce((s, e) => s + e.kcal, 0)
  const rest = ziel - summe
  const anteil = Math.min(1, summe / ziel)
  const makro = (k: 'e' | 'f' | 'kh') => tag.reduce((s, e) => s + (e[k] ?? 0), 0)
  const hatMakros = tag.some((e) => e.e !== undefined || e.f !== undefined || e.kh !== undefined)

  // Woche (Mo–So) des angezeigten Tages
  const wochentag = (alsDatum(datum).getDay() + 6) % 7
  const montag = tagVerschieben(datum, -wochentag)
  const woche = Array.from({ length: 7 }, (_, i) => {
    const d = tagVerschieben(montag, i)
    const kcal = daten.eintraege.reduce((s, e) => (e.datum === d ? s + e.kcal : s), 0)
    return { d, kcal }
  })

  if (bearbeite) {
    const lm = daten.lebensmittel.find((x) => x.id === bearbeite.lmId) ?? ersatzLm(bearbeite)
    // Wurde der Eintrag mit einer Einheit gemacht, die es nicht mehr gibt → Ersatz nehmen
    const passtNoch =
      lm.nurPortion || bearbeite.einheit === lm.basis || lm.einheiten.some((u) => u.name === bearbeite.einheit)
    return (
      <Menge
        lm={passtNoch ? lm : ersatzLm(bearbeite)}
        modus="eintrag"
        datum={datum}
        mahlzeit={bearbeite.mahlzeit}
        bearbeite={bearbeite}
        onZurueck={() => setBearbeite(null)}
        onFertig={() => setBearbeite(null)}
      />
    )
  }

  const R = 52
  const U = 2 * Math.PI * R

  return (
    <div className="seite">
      <div className="datumleiste">
        <button onClick={() => props.setDatum(tagVerschieben(datum, -1))} aria-label="Tag zurück">
          ‹
        </button>
        <button className="datum" onClick={() => props.setDatum(heute())}>
          {datumAnzeige(datum)}
        </button>
        <button onClick={() => props.setDatum(tagVerschieben(datum, 1))} aria-label="Tag vor">
          ›
        </button>
      </div>

      <div className="karte uebersicht">
        <svg viewBox="0 0 120 120" className="ring" role="img" aria-label={`${summe} von ${ziel} kcal`}>
          <circle cx="60" cy="60" r={R} className="ring-bahn" />
          <circle
            cx="60"
            cy="60"
            r={R}
            className={rest < 0 ? 'ring-wert drueber' : 'ring-wert'}
            strokeDasharray={`${U * anteil} ${U}`}
            transform="rotate(-90 60 60)"
          />
          <text x="60" y="58" className="ring-zahl">
            {fmt(Math.abs(rest), 0)}
          </text>
          <text x="60" y="76" className="ring-text">
            {rest < 0 ? 'kcal drüber' : 'kcal übrig'}
          </text>
        </svg>
        <div className="zahlen">
          <div>
            <b>{fmt(summe, 0)}</b>
            <span>gegessen</span>
          </div>
          <div>
            <b>{fmt(ziel, 0)}</b>
            <span>Tagesziel</span>
          </div>
          {hatMakros && (
            <div className="makros">
              <span>Eiweiß {fmt(makro('e'), 0)} g</span>
              <span>Fett {fmt(makro('f'), 0)} g</span>
              <span>Kohlenh. {fmt(makro('kh'), 0)} g</span>
            </div>
          )}
        </div>
      </div>

      <div className="woche">
        {woche.map((w) => (
          <button key={w.d} className={w.d === datum ? 'wtag an' : 'wtag'} onClick={() => props.setDatum(w.d)}>
            <span className="balken">
              <span
                className={w.kcal > ziel ? 'fuellung drueber' : 'fuellung'}
                style={{ height: `${Math.min(100, (w.kcal / ziel) * 100)}%` }}
              />
            </span>
            <span>{alsDatum(w.d).toLocaleDateString('de-DE', { weekday: 'short' }).slice(0, 2)}</span>
          </button>
        ))}
      </div>

      <GewichtKarte key={datum} datum={datum} />

      {MAHLZEITEN.map((m) => {
        const liste = tag.filter((e) => e.mahlzeit === m.id)
        const kcal = liste.reduce((s, e) => s + e.kcal, 0)
        return (
          <section className="karte mahlzeit" key={m.id}>
            <header>
              <h3>{m.name}</h3>
              <span className="mahlzeit-kcal">{kcal ? `${fmt(kcal, 0)} kcal` : ''}</span>
              <button className="plus" onClick={() => props.onHinzu(m.id)} aria-label={`${m.name}: hinzufügen`}>
                +
              </button>
            </header>
            {liste.map((e) => (
              <button className="eintrag" key={e.id} onClick={() => setBearbeite(e)}>
                <span className="eintrag-name">
                  {e.name}
                  <small>{e.menge}</small>
                </span>
                <span className="eintrag-kcal">{fmt(e.kcal, 0)}</span>
              </button>
            ))}
          </section>
        )
      })}

      <button className="fab" onClick={() => props.onHinzu()} aria-label="Essen hinzufügen">
        +
      </button>
    </div>
  )
}
