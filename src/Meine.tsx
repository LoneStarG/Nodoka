import { useState } from 'react'
import { Blatt } from './Blatt'
import { portionEintragen, RezeptZeile } from './Favoriten'
import { Hinzufuegen, leeresLm } from './Hinzufuegen'
import { GERICHTE } from './gerichte'
import { alleMahlzeiten, mahlzeitJetzt } from './mahlzeiten'
import { Menge, mengeText } from './Menge'
import { lmLoeschen, lmSpeichern, useDaten } from './store'
import type { Lebensmittel, Zutat } from './types'
import { rezeptAlsLm, rezeptSummen } from './rezept'
import { RezeptEinfuegen, RezeptEmpfangen, TeilenKnopf } from './RezeptTeilen'
import { datumAnzeige, fmt, heute, zahl } from './util'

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
              const mz = mahlzeitJetzt(daten, props.datum)
              portionEintragen(lm, props.datum, mz)
              const name = alleMahlzeiten(daten).find((m) => m.id === mz)?.name ?? ''
              setEingetragen(`1 Portion „${lm.name}" ist im Tagebuch (${datumAnzeige(props.datum)}, ${name}).`)
            }}
          />
        ))}
      </div>
    </div>
  )
}

/**
 * Lebensmittel zu einer Zutat, um ihre Menge zu ändern. Ist es nicht (mehr) unter den eigenen
 * Lebensmitteln (Listen, geteilte Rezepte, gelöscht), reichen die Werte, die im Rezept stehen.
 */
function lmZurZutat(z: Zutat, eigene: Lebensmittel[]): Lebensmittel {
  const meins = z.lmId ? eigene.find((x) => x.id === z.lmId) : undefined
  if (meins) return meins
  const gericht = z.lmId ? GERICHTE.find((x) => x.id === z.lmId) : undefined
  const basis = gericht?.basis ?? (z.einheit === 'ml' ? 'ml' : 'g')
  const einheiten =
    z.einheit && z.anzahl && z.einheit !== 'g' && z.einheit !== 'ml' ? [{ name: z.einheit, gramm: z.gramm / z.anzahl }] : []
  return leeresLm({
    id: z.lmId ?? '',
    name: z.name,
    basis,
    kcal100: z.kcal100,
    e100: z.e100,
    f100: z.f100,
    kh100: z.kh100,
    einheiten: [...einheiten, ...(gericht?.einheiten ?? []).filter((u) => u.name !== z.einheit)],
    quelle: 'liste',
  })
}

function RezeptEditor(props: { lm: Lebensmittel; neu: boolean; onZurueck: () => void }) {
  const { lm } = props
  const daten = useDaten()
  const [name, setName] = useState(lm.name)
  const [portionenText, setPortionenText] = useState(fmt(lm.rezept?.portionen ?? 1, 2))
  const [zutaten, setZutaten] = useState<Zutat[]>(lm.rezept?.zutaten ?? [])
  const [waehlen, setWaehlen] = useState(false)
  const [aendere, setAendere] = useState<{ i: number; lm: Lebensmittel } | null>(null)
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

  if (aendere)
    return (
      <Menge
        lm={aendere.lm}
        modus="zutat"
        datum={heute()}
        mahlzeit="mittag"
        bearbeiteZutat={zutaten[aendere.i]}
        onZurueck={() => setAendere(null)}
        onFertig={() => setAendere(null)}
        onZutat={(z) => {
          setZutaten(zutaten.map((x, j) => (j === aendere.i ? z : x)))
          setAendere(null)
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
      {zutaten.length > 0 && <p className="hinweis">Tippe auf eine Zutat, um ihre Menge zu ändern.</p>}
      {zutaten.map((z, i) => (
        <div className="eintrag fest" key={i}>
          <button
            className="eintrag-name g-text"
            onClick={() => setAendere({ i, lm: lmZurZutat(z, daten.lebensmittel) })}
            aria-label={`${z.name}: Menge ändern`}
          >
            {z.name}
            <small>
              {z.einheit && z.anzahl
                ? mengeText(z.anzahl, z.einheit, z.gramm, z.einheit === 'ml' ? 'ml' : 'g')
                : `${fmt(z.gramm, 0)} g`}
            </small>
          </button>
          <span className="eintrag-kcal">{fmt((z.gramm * z.kcal100) / 100, 0)}</span>
          <button className="mini" onClick={() => setZutaten(zutaten.filter((_, j) => j !== i))} aria-label={`${z.name} entfernen`}>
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
