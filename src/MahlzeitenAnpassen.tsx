// Mahlzeiten anpassen (Tagebuch) und Auswahl der Mahlzeit beim Eintragen
import { useState } from 'react'
import { Blatt } from './Blatt'
import { aktiveMahlzeiten, alleMahlzeiten, giltAm, mitNamen } from './mahlzeiten'
import { mahlzeitEntfernen, mahlzeitenSpeichern, useDaten } from './store'
import type { Mahlzeit, MahlzeitDef } from './types'
import { alsDatum, heute, neueId } from './util'

const MAX_NAME = 40

/** Auswahl beim Eintragen: Mahlzeiten dieses Tages; eine gelöschte Mahlzeit erscheint nur, wenn der Eintrag noch darin steht */
export function MahlzeitWahl(props: { datum: string; wert: Mahlzeit; onWahl: (m: Mahlzeit) => void }) {
  const liste = alleMahlzeiten(useDaten()).filter((m) => giltAm(m, props.datum) || m.id === props.wert)
  return (
    <>
      <h3>Mahlzeit</h3>
      <div className="chips">
        {liste.map((m) => (
          <button key={m.id} className={m.id === props.wert ? 'chip an' : 'chip'} onClick={() => props.onWahl(m.id)}>
            {m.name}
          </button>
        ))}
      </div>
    </>
  )
}

/** Namensfeld; speichert beim Tippen, ein leeres Feld behält den alten Namen */
function NameFeld({ m }: { m: MahlzeitDef }) {
  const [text, setText] = useState(m.name)
  return (
    <input
      value={text}
      maxLength={MAX_NAME}
      aria-label={`Name von ${m.name}`}
      onChange={(e) => {
        setText(e.target.value)
        const name = e.target.value.trim()
        if (name && name !== m.name) mahlzeitenSpeichern([{ ...m, name }])
      }}
      onBlur={() => setText(m.name)}
    />
  )
}

export function MahlzeitenAnpassen(props: { onZurueck: () => void }) {
  const daten = useDaten()
  const [neu, setNeu] = useState('')
  const [fehler, setFehler] = useState('')
  const alle = alleMahlzeiten(daten)
  const aktive = aktiveMahlzeiten(daten, heute())
  const entfernte = alle.filter((m) => !aktive.includes(m))
  const hinten = () => Math.max(...alle.map((m) => m.pos)) + 1

  const schieben = (i: number, richtung: number) => {
    const liste = [...aktive]
    const [m] = liste.splice(i, 1)
    liste.splice(i + richtung, 0, m)
    mahlzeitenSpeichern(liste.flatMap((x, pos) => (x.pos === pos ? [] : [{ ...x, pos }])))
  }

  const zurueckholen = (m: MahlzeitDef) => mahlzeitenSpeichern([{ id: m.id, name: m.name, pos: hinten() }])

  const hinzufuegen = () => {
    const name = neu.trim()
    if (!name) return setFehler('Bitte einen Namen eingeben.')
    if (mitNamen(aktive, name)) return setFehler(`„${name}" gibt es schon.`)
    const alt = mitNamen(entfernte, name)
    if (alt) zurueckholen(alt)
    else mahlzeitenSpeichern([{ id: neueId(), name, pos: hinten() }])
    setNeu('')
    setFehler('')
  }

  return (
    <Blatt titel="Mahlzeiten anpassen" onZurueck={props.onZurueck}>
      <p className="hinweis">Namen antippen zum Ändern. Alles wird sofort gespeichert.</p>
      {aktive.map((m, i) => (
        <div className="mz-zeile" key={m.id}>
          <NameFeld m={m} />
          <button className="mini" onClick={() => schieben(i, -1)} disabled={i === 0} aria-label={`${m.name} nach oben`}>
            ↑
          </button>
          <button
            className="mini"
            onClick={() => schieben(i, 1)}
            disabled={i === aktive.length - 1}
            aria-label={`${m.name} nach unten`}
          >
            ↓
          </button>
          <button
            className="mini"
            onClick={() => mahlzeitEntfernen(m)}
            disabled={aktive.length === 1}
            aria-label={`${m.name} löschen`}
          >
            ✕
          </button>
        </div>
      ))}

      <h3>Neue Mahlzeit</h3>
      <form
        className="reihe"
        onSubmit={(e) => {
          e.preventDefault()
          hinzufuegen()
        }}
      >
        <input
          value={neu}
          maxLength={MAX_NAME}
          onChange={(e) => {
            setNeu(e.target.value)
            setFehler('')
          }}
          placeholder="z. B. Vor dem Training"
          aria-label="Name der neuen Mahlzeit"
        />
        <button className="knopf">Hinzufügen</button>
      </form>
      {fehler && <p className="fehler">{fehler}</p>}

      {entfernte.length > 0 && (
        <>
          <h3>Gelöscht</h3>
          <p className="hinweis">
            Gilt ab dem Löschtag. Frühere Tage zeigen die Mahlzeit und deine Einträge weiter wie bisher.
          </p>
          {entfernte.map((m) => (
            <div className="mz-zeile" key={m.id}>
              <span className="mz-weg">
                {m.name}
                {m.weg && <small>seit {alsDatum(m.weg).toLocaleDateString('de-DE')}</small>}
              </span>
              <button className="text-knopf" onClick={() => zurueckholen(m)} aria-label={`${m.name} zurückholen`}>
                Zurückholen
              </button>
            </div>
          ))}
        </>
      )}
    </Blatt>
  )
}
