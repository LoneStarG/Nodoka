import { useState } from 'react'
import { Blatt, LmZeile } from './Blatt'
import { Hinzufuegen, leeresLm } from './Hinzufuegen'
import { LmEditor } from './LmEditor'
import { lmLoeschen, lmSpeichern, useDaten } from './store'
import type { Lebensmittel, Zutat } from './types'
import { fmt, heute, neueId, passt, zahl } from './util'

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

function rezeptSummen(zutaten: Zutat[]) {
  const s = { gramm: 0, kcal: 0, e: 0, f: 0, kh: 0 }
  for (const z of zutaten) {
    s.gramm += z.gramm
    s.kcal += (z.gramm * z.kcal100) / 100
    s.e += (z.gramm * (z.e100 ?? 0)) / 100
    s.f += (z.gramm * (z.f100 ?? 0)) / 100
    s.kh += (z.gramm * (z.kh100 ?? 0)) / 100
  }
  return s
}

/** Reiter „Rezepte" */
export function Rezepte() {
  const daten = useDaten()
  const [offen, setOffen] = useState<{ lm: Lebensmittel; neu: boolean } | null>(null)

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
      {!liste.length && (
        <p className="hinweis">
          Lege ein Rezept mit seinen Zutaten an. Die App rechnet die kcal pro Portion aus, und du findest das Rezept
          danach beim Hinzufügen über die Suche.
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
    // Nährwerte nur angeben, wenn mindestens eine Zutat welche hat
    const hatMakros = zutaten.some((z) => z.e100 !== undefined || z.f100 !== undefined || z.kh100 !== undefined)
    const pro100 = (wert: number) => (hatMakros ? Math.round((wert / s.gramm) * 1000) / 10 : undefined)
    lmSpeichern({
      ...lm,
      id: lm.id || neueId(),
      name: name.trim(),
      basis: 'g',
      kcal100: (s.kcal / s.gramm) * 100,
      e100: pro100(s.e),
      f100: pro100(s.f),
      kh100: pro100(s.kh),
      einheiten: [{ name: 'Portion', gramm: Math.round((s.gramm / portionen) * 10) / 10 }],
      quelle: 'rezept',
      proPortion: false,
      rezept: { portionen, zutaten },
      letzteMenge: undefined,
    })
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
