import { useState } from 'react'
import { Blatt, LmZeile } from './Blatt'
import { portionEintragen, RezeptZeile } from './Favoriten'
import { Hinzufuegen, leeresLm } from './Hinzufuegen'
import { LmEditor } from './LmEditor'
import { lmLoeschen, lmSpeichern, useDaten } from './store'
import type { Lebensmittel, Zutat } from './types'
import { rezeptAlsLm, rezeptSummen } from './rezept'
import { RezeptEinfuegen, RezeptEmpfangen, TeilenKnopf } from './RezeptTeilen'
import { datumAnzeige, fmt, heute, mahlzeitJetzt, passt, zahl } from './util'
import { MAHLZEITEN } from './types'

/** Reiter „Lebensmittel": alles, was schon einmal eingetragen oder angelegt wurde */
export function MeineLebensmittel() {
  const daten = useDaten()
  const [suche, setSuche] = useState('')
  const [offen, setOffen] = useState<{ lm: Lebensmittel; neu: boolean } | null>(null)

  if (offen)
    return (
      <LmEditor
        lm={offen.lm}
        titel={offen.neu ? 'Neues Lebensmittel' : 'Lebensmittel bearbeiten'}
        onZurueck={() => setOffen(null)}
        onSpeichern={(lm) => {
          lmSpeichern(lm)
          setOffen(null)
        }}
        onLoeschen={
          offen.neu
            ? undefined
            : () => {
                if (confirm(`„${offen.lm.name}" löschen? Bereits eingetragene Tage bleiben erhalten.`)) {
                  lmLoeschen(offen.lm.id)
                  setOffen(null)
                }
              }
        }
      />
    )

  const liste = daten.lebensmittel
    .filter((x) => x.quelle !== 'rezept' && (!suche.trim() || passt(`${x.name} ${x.marke ?? ''}`, suche)))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'))

  return (
    <div className="seite">
      <h1>Meine Lebensmittel</h1>
      <input className="suche" type="search" placeholder="Filtern" value={suche} onChange={(e) => setSuche(e.target.value)} />
      <button className="knopf zweit" onClick={() => setOffen({ lm: leeresLm(), neu: true })}>
        + Neues Lebensmittel
      </button>
      {!liste.length && (
        <p className="hinweis">
          Hier landet alles, was du einmal gescannt, gesucht oder selbst angelegt hast. Tippe einen Eintrag an, um kcal
          oder Einheiten (z. B. „Scheibe" = 12 g) zu ändern.
        </p>
      )}
      <div className="liste">
        {liste.map((lm) => (
          <LmZeile key={lm.id} lm={lm} onClick={() => setOffen({ lm, neu: false })} />
        ))}
      </div>
    </div>
  )
}

/** Reiter „Rezepte" */
export function Rezepte(props: { datum: string }) {
  const daten = useDaten()
  const [eingetragen, setEingetragen] = useState('')
  const [offen, setOffen] = useState<{ lm: Lebensmittel; neu: boolean } | null>(null)
  const [code, setCode] = useState<string | null>(null)

  if (code) return <RezeptEmpfangen code={code} onFertig={() => setCode(null)} />
  if (offen) return <RezeptEditor lm={offen.lm} neu={offen.neu} onZurueck={() => setOffen(null)} />

  const liste = daten.lebensmittel.filter((x) => x.quelle === 'rezept').sort((a, b) => a.name.localeCompare(b.name, 'de'))

  return (
    <div className="seite">
      <h1>Meine Rezepte</h1>
      <button
        className="knopf zweit"
        onClick={() =>
          setOffen({ lm: leeresLm({ quelle: 'rezept', rezept: { portionen: 1, zutaten: [] } }), neu: true })
        }
      >
        + Neues Rezept
      </button>
      <RezeptEinfuegen onCode={setCode} />
      {eingetragen && (
        <button className="kasten g-hinweis" onClick={() => setEingetragen('')}>
          ✓ {eingetragen} Antippen zum Ausblenden.
        </button>
      )}
      {!liste.length && (
        <p className="hinweis">
          Lege ein Rezept mit seinen Zutaten an. Die App rechnet die kcal pro Portion aus, und du findest das Rezept
          danach beim Hinzufügen unter „♨ Rezepte". Mit „+ 1 Portion" trägst du es mit einem Tipp ins Tagebuch ein. Über „Rezept teilen" kannst du es per Link an ein anderes Handy
          schicken.
        </p>
      )}
      <div className="liste">
        {liste.map((lm) => (
          <RezeptZeile
            key={lm.id}
            lm={lm}
            onClick={() => setOffen({ lm, neu: false })}
            onPortion={() => {
              const mz = mahlzeitJetzt()
              portionEintragen(lm, props.datum, mz)
              const name = MAHLZEITEN.find((m) => m.id === mz)?.name ?? ''
              setEingetragen(`1 Portion „${lm.name}" ist im Tagebuch (${datumAnzeige(props.datum)}, ${name}).`)
            }}
          />
        ))}
      </div>
    </div>
  )
}

function RezeptEditor(props: { lm: Lebensmittel; neu: boolean; onZurueck: () => void }) {
  const { lm } = props
  const [name, setName] = useState(lm.name)
  const [portionenText, setPortionenText] = useState(fmt(lm.rezept?.portionen ?? 1, 2))
  const [zutaten, setZutaten] = useState<Zutat[]>(lm.rezept?.zutaten ?? [])
  const [waehlen, setWaehlen] = useState(false)
  const [fehler, setFehler] = useState('')

  if (waehlen)
    return (
      <Hinzufuegen
        modus="zutat"
        datum={heute()}
        mahlzeit="mittag"
        onZurueck={() => setWaehlen(false)}
        onZutat={(z) => {
          setZutaten([...zutaten, z])
          setWaehlen(false)
        }}
      />
    )

  const portionen = zahl(portionenText)
  const s = rezeptSummen(zutaten)

  const speichern = () => {
    if (!name.trim()) return setFehler('Bitte einen Namen eingeben.')
    if (!(portionen > 0)) return setFehler('Bitte die Anzahl der Portionen eingeben.')
    if (!zutaten.length || !(s.gramm > 0)) return setFehler('Bitte mindestens eine Zutat hinzufügen.')
    lmSpeichern(rezeptAlsLm(lm, name, portionen, zutaten))
    props.onZurueck()
  }

  return (
    <Blatt titel={props.neu ? 'Neues Rezept' : 'Rezept bearbeiten'} onZurueck={props.onZurueck}>
      <label className="feld">
        <span>Name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Chili con Carne" />
      </label>
      <label className="feld">
        <span>Ergibt wie viele Portionen?</span>
        <input inputMode="decimal" value={portionenText} onChange={(e) => setPortionenText(e.target.value)} />
      </label>

      <h3>Zutaten</h3>
      {zutaten.map((z, i) => (
        <div className="eintrag fest" key={i}>
          <span className="eintrag-name">
            {z.name}
            <small>{fmt(z.gramm, 0)} g</small>
          </span>
          <span className="eintrag-kcal">{fmt((z.gramm * z.kcal100) / 100, 0)}</span>
          <button className="mini" onClick={() => setZutaten(zutaten.filter((_, j) => j !== i))} aria-label="Zutat entfernen">
            ✕
          </button>
        </div>
      ))}
      <button className="knopf zweit" onClick={() => setWaehlen(true)}>
        + Zutat hinzufügen
      </button>

      {zutaten.length > 0 && (
        <div className="karte summe">
          <div>
            <span>Gesamt</span>
            <b>
              {fmt(s.kcal, 0)} kcal · {fmt(s.gramm, 0)} g
            </b>
          </div>
          {portionen > 0 && (
            <div>
              <span>Pro Portion</span>
              <b>
                {fmt(s.kcal / portionen, 0)} kcal · {fmt(s.gramm / portionen, 0)} g
              </b>
            </div>
          )}
        </div>
      )}

      {fehler && <p className="fehler">{fehler}</p>}
      <button className="knopf gross" onClick={speichern}>
        Rezept speichern
      </button>
      {!props.neu && <TeilenKnopf lm={lm} />}
      {!props.neu && (
        <button
          className="knopf gefahr"
          onClick={() => {
            if (confirm(`Rezept „${lm.name}" löschen? Bereits eingetragene Tage bleiben erhalten.`)) {
              lmLoeschen(lm.id)
              props.onZurueck()
            }
          }}
        >
          Rezept löschen
        </button>
      )}
    </Blatt>
  )
}
