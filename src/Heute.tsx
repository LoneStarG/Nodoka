import { useState } from 'react'
import { GruppeEditor, gruppeAusEintraegen } from './Favoriten'
import { montagVon, ueberFarbe, wochendepot } from './depot'
import { SpeicherHinweis } from './Konto'
import { MahlzeitenAnpassen } from './MahlzeitenAnpassen'
import { tagesAbschnitte } from './mahlzeiten'
import { Menge, optionenVon } from './Menge'
import { Sport } from './Sport'
import { gewichtSetzen, sportKcal, useDaten } from './store'
import { MAHLZEITEN } from './types'
import type { Eintrag, Gruppe, Lebensmittel, Mahlzeit, SportEintrag, SportFavorit } from './types'
import { alsDatum, datumAnzeige, fmt, ganz, heute, tagVerschieben, zahl } from './util'
import { zielAm, zielwerteAm } from './zielzeit'

interface Props {
  datum: string
  setDatum: (d: string) => void
  onHinzu: (m: Mahlzeit) => void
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
  const [text, setText] = useState(wert === undefined ? '' : fmt(wert, 2))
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
    const rund = Math.round(kg * 100) / 100
    gewichtSetzen(datum, rund)
    setText(fmt(rund, 2))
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
      <label htmlFor="gewicht">
        Gewicht <small>kg</small>
      </label>
      <span className={fehler ? 'gewicht-info fehler' : 'gewicht-info'}>
        {fehler
          ? 'z. B. 82,45'
          : wert !== undefined && zahl(text) === wert
            ? 'gespeichert'
            : davor
              ? `zuletzt ${fmt(daten.gewichte[davor], 2)}`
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
    </form>
  )
}

/** Was in dieser Woche (Mo–So) noch zusätzlich frei ist, siehe depot.ts */
function DepotKarte({ datum }: { datum: string }) {
  const d = wochendepot(useDaten(), datum)
  const h = heute()
  const montag = montagVon(datum)
  const sonntag = tagVerschieben(montag, 6)
  const vorbei = sonntag < h
  const seite = d.zunehmen ? 'über' : 'unter'
  const wtag = (t: string) => alsDatum(t).toLocaleDateString('de-DE', { weekday: 'long' })

  let text: string
  if (montag > h) text = 'Diese Woche startet mit einem frischen Depot.'
  else if (d.kcal > 0) {
    if (vorbei && datum === sonntag) text = d.zunehmen ? 'So viel Vorsprung hattest du am Ende der Woche.' : 'So viel blieb am Ende der Woche übrig.'
    else if (datum < h) text = `Stand nach ${wtag(datum)}`
    else if (d.heuteGenutzt > 0) text = `Heute kamen ${fmt(d.heuteGenutzt, 0)} kcal aus dem Depot. Deine Woche ist weiter im grünen Bereich.`
    else if (d.zunehmen) text = 'Vorsprung: So viel weniger darf es bis Sonntag noch sein.'
    else text = 'Bis Sonntag extra frei, z.\u00a0B. für einen Kaffee oder Snack.'
  } else if (vorbei) text = 'Neue Woche, neues Depot.'
  else if (datum < h) text = `Stand nach ${wtag(datum)}`
  else if (!d.ausgeglichen) text = `Gerade ist nichts extra frei. Es füllt sich, sobald deine Woche insgesamt ${seite} dem Ziel liegt.`
  else if (d.heuteGenutzt > 0) text = 'Heute hast du dein Depot genau aufgebraucht. Deine Woche liegt im Ziel.'
  else text = `Isst du ${d.zunehmen ? 'mehr' : 'weniger'} als dein Tagesziel, sammelt sich der Unterschied hier bis Sonntag.`

  return (
    <div className="karte depot">
      <span>
        Wochendepot
        <small>{text}</small>
        {d.lueckenhaft.length > 0 && (
          <small>
            {d.lueckenhaft.map((t) => alsDatum(t).toLocaleDateString('de-DE', { weekday: 'short' }).slice(0, 2)).join(', ')}{' '}
            {d.lueckenhaft.length > 1 ? 'zählen' : 'zählt'} nicht mit, weil wenig eingetragen ist.
          </small>
        )}
      </span>
      <b className={d.kcal > 0 ? 'frei' : undefined}>{fmt(d.kcal, 0)} kcal</b>
    </div>
  )
}

export function Heute(props: Props) {
  const daten = useDaten()
  const [bearbeite, setBearbeite] = useState<Eintrag | null>(null)
  const [sport, setSport] = useState<{ eintrag?: SportEintrag; favorit?: SportFavorit; favoritAendern?: boolean } | null>(null)
  const [favorit, setFavorit] = useState<Gruppe | null>(null)
  const [gespeichert, setGespeichert] = useState('')
  const [anpassen, setAnpassen] = useState(false)
  const { datum } = props
  const sportHeute = daten.sport.filter((x) => x.datum === datum).sort((a, b) => a.zeit - b.zeit)
  const sportPlus = sportKcal(daten, datum)
  // Sport erhöht das Ziel des Tages
  const ziel = zielAm(daten, datum) + sportPlus

  const tag = daten.eintraege.filter((e) => e.datum === datum).sort((a, b) => a.zeit - b.zeit)
  const summe = tag.reduce((s, e) => s + e.kcal, 0)
  const rest = ziel - summe
  const anteil = Math.min(1, summe / ziel)
  const makro = (k: 'e' | 'f' | 'kh') => tag.reduce((s, e) => s + (e[k] ?? 0), 0)
  const hatMakros = tag.some((e) => e.e !== undefined || e.f !== undefined || e.kh !== undefined)
  // Aufteilung der Energie auf die drei Makros (Eiweiß und Kohlenhydrate 4 kcal/g, Fett 9 kcal/g)
  const makroKcal = makro('e') * 4 + makro('f') * 9 + makro('kh') * 4
  const anteilText = (kcal: number) => (makroKcal > 0 ? ` · ${Math.round((kcal / makroKcal) * 100)} %` : '')

  // Woche (Mo–So) des angezeigten Tages
  const montag = montagVon(datum)
  const woche = Array.from({ length: 7 }, (_, i) => {
    const d = tagVerschieben(montag, i)
    const kcal = daten.eintraege.reduce((s, e) => (e.datum === d ? s + e.kcal : s), 0)
    const werte = zielwerteAm(daten, d)
    const zielDesTages = werte.ziel + sportKcal(daten, d)
    return { d, kcal, ziel: zielDesTages, farbe: ueberFarbe(kcal, zielDesTages, werte.plan) }
  })

  if (anpassen) return <MahlzeitenAnpassen onZurueck={() => setAnpassen(false)} />

  if (favorit)
    return (
      <GruppeEditor
        gruppe={favorit}
        neu
        onZurueck={() => setFavorit(null)}
        onGespeichert={(g) => {
          setFavorit(null)
          setGespeichert(`Favorit „${g.name}" gespeichert. Du findest ihn beim Hinzufügen unter „★ Favoriten".`)
        }}
      />
    )

  if (sport)
    return (
      <Sport
        key={sport.favoritAendern ? 'aendern' : (sport.favorit?.id ?? 'eintragen')}
        datum={datum}
        bearbeite={sport.eintrag}
        favorit={sport.favorit}
        favoritAendern={sport.favoritAendern}
        onFavorit={(f) => setSport({ favorit: f })}
        onFavoritAendern={() => setSport({ ...sport, favoritAendern: true })}
        onZurUebersicht={() => setSport({})}
        onFertig={() => setSport(null)}
      />
    )

  if (bearbeite) {
    const lm = daten.lebensmittel.find((x) => x.id === bearbeite.lmId) ?? ersatzLm(bearbeite)
    // Wurde der Eintrag mit einer Einheit gemacht, die es nicht mehr gibt → Ersatz nehmen
    const passtNoch =
      lm.nurPortion || optionenVon(lm).some((u) => u.name === bearbeite.einheit)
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
      <SpeicherHinweis />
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
            className="ring-wert"
            style={{ stroke: ueberFarbe(summe, ziel, zielwerteAm(daten, datum).plan) }}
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
            <span>{sportPlus ? `Tagesziel inkl. ${fmt(sportPlus, 0)} Sport` : 'Tagesziel'}</span>
          </div>
          {hatMakros && (
            <div className="makros">
              <span>Eiweiß {fmt(makro('e'), 0)} g{anteilText(makro('e') * 4)}</span>
              <span>Fett {fmt(makro('f'), 0)} g{anteilText(makro('f') * 9)}</span>
              <span>Kohlenh. {fmt(makro('kh'), 0)} g{anteilText(makro('kh') * 4)}</span>
            </div>
          )}
        </div>
      </div>

      <div className="woche">
        {woche.map((w) => (
          <button key={w.d} className={w.d === datum ? 'wtag an' : 'wtag'} onClick={() => props.setDatum(w.d)}>
            <span className="balken">
              <span
                className="fuellung"
                style={{ height: `${Math.min(100, (w.kcal / w.ziel) * 100)}%`, background: w.farbe }}
              />
            </span>
            <span>{alsDatum(w.d).toLocaleDateString('de-DE', { weekday: 'short' }).slice(0, 2)}</span>
          </button>
        ))}
      </div>

      <DepotKarte datum={datum} />

      <div className="halb">
        <GewichtKarte key={datum} datum={datum} />
        <button className="karte mz-anpassen" onClick={() => setAnpassen(true)}>
          Mahlzeiten anpassen
        </button>
      </div>

      {daten.schritte[datum] !== undefined && (
        <div className="karte schritte-karte">
          <span>
            Schritte
            <small>ändern das Tagesziel nicht</small>
          </span>
          <b>{ganz(daten.schritte[datum])}</b>
        </div>
      )}

      {gespeichert && (
        <button className="kasten g-hinweis" onClick={() => setGespeichert('')}>
          ✓ {gespeichert}
        </button>
      )}

      {tagesAbschnitte(daten, datum, tag).map(({ m, aktiv, liste }) => {
        const kcal = liste.reduce((s, e) => s + e.kcal, 0)
        return (
          <section className="karte mahlzeit" key={m.id}>
            <header>
              <h3>{m.name}</h3>
              <span className="mahlzeit-kcal">{kcal ? `${fmt(kcal, 0)} kcal` : ''}</span>
              {aktiv && (
                <button className="plus" onClick={() => props.onHinzu(m.id)} aria-label={`${m.name}: hinzufügen`}>
                  +
                </button>
              )}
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
            {liste.length > 0 && (
              <button
                className="text-knopf favorit-knopf"
                onClick={() => setFavorit(gruppeAusEintraegen(liste, liste.length === 1 ? liste[0].name : MAHLZEITEN.some((v) => v.name === m.name) ? `Mein ${m.name}` : m.name, m.id))}
              >
                ☆ Als Favorit speichern
              </button>
            )}
          </section>
        )
      })}

      <section className="karte mahlzeit">
        <header>
          <h3>Sport</h3>
          <span className="mahlzeit-kcal">{sportPlus ? `+${fmt(sportPlus, 0)} kcal` : ''}</span>
          <button className="plus" onClick={() => setSport({})} aria-label="Sport eintragen">
            +
          </button>
        </header>
        {sportHeute.map((x) => (
          <button className="eintrag" key={x.id} onClick={() => setSport({ eintrag: x })}>
            <span className="eintrag-name">
              {x.name}
              <small>{x.details}</small>
            </span>
            <span className="eintrag-kcal">+{fmt(x.kcal, 0)}</span>
          </button>
        ))}
      </section>
    </div>
  )
}
