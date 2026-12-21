import { useEffect, useState } from 'react'
import { Blatt } from './Blatt'
import { Menge } from './Menge'
import { codeAusText, rezeptAlsLm, rezeptLesen, rezeptLink, rezeptSummen } from './rezept'
import type { GeteiltesRezept } from './rezept'
import { lmSpeichern, useDaten } from './store'
import type { Lebensmittel } from './types'
import { fmt, heute, mahlzeitJetzt } from './util'
import { leeresLm } from './Hinzufuegen'

/** Läuft die App vom Home-Bildschirm (eigener Speicher auf dem iPhone)? */
function alsApp(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

/** Knopf „Rezept teilen" im Rezept-Editor */
export function TeilenKnopf(props: { lm: Lebensmittel }) {
  const [meldung, setMeldung] = useState('')
  const [link, setLink] = useState('')

  const teilen = async () => {
    setMeldung('')
    const url = await rezeptLink(props.lm)
    const text = `Rezept „${props.lm.name}" für den Kcal-Tracker – Link öffnen und übernehmen:`
    try {
      if (navigator.share) {
        await navigator.share({ title: props.lm.name, text, url })
        return
      }
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return
    }
    try {
      await navigator.clipboard.writeText(url)
      setMeldung('Link wurde kopiert. Schick ihn z. B. per WhatsApp.')
    } catch {
      setLink(url)
      setMeldung('Kopiere diesen Link und schick ihn weiter:')
    }
  }

  return (
    <>
      <button className="knopf zweit" onClick={teilen}>
        Rezept teilen
      </button>
      {meldung && <p className="hinweis kasten">{meldung}</p>}
      {link && <textarea className="link-feld" readOnly value={link} onFocus={(e) => e.target.select()} />}
    </>
  )
}

/** Feld zum Einfügen eines Rezept-Links (Reiter „Rezepte") */
export function RezeptEinfuegen(props: { onCode: (code: string) => void }) {
  const [offen, setOffen] = useState(false)
  const [text, setText] = useState('')
  const [fehler, setFehler] = useState('')

  if (!offen)
    return (
      <button className="knopf zweit" onClick={() => setOffen(true)}>
        Geteiltes Rezept einfügen
      </button>
    )

  const los = () => {
    const code = codeAusText(text)
    if (!code) return setFehler('In dem Text steckt kein Rezept-Link.')
    setFehler('')
    setText('')
    setOffen(false)
    props.onCode(code)
  }

  return (
    <div className="karte">
      <h3>Geteiltes Rezept einfügen</h3>
      <p className="hinweis">Füge hier den Link ein, den du bekommen hast (lange auf das Feld tippen → Einfügen).</p>
      <textarea className="link-feld" value={text} onChange={(e) => setText(e.target.value)} placeholder="https://…#rezept=…" />
      {fehler && <p className="fehler">{fehler}</p>}
      <div className="reihe">
        <button className="knopf zweit" onClick={() => setOffen(false)}>
          Abbrechen
        </button>
        <button className="knopf" onClick={los}>
          Weiter
        </button>
      </div>
    </div>
  )
}

/** Vorschau eines geteilten Rezepts mit „Übernehmen" */
export function RezeptEmpfangen(props: { code: string; onFertig: () => void }) {
  const daten = useDaten()
  const [rezept, setRezept] = useState<GeteiltesRezept | null | undefined>(undefined)
  const [gespeichert, setGespeichert] = useState<Lebensmittel | null>(null)
  const [eintragen, setEintragen] = useState(false)

  useEffect(() => {
    let aktiv = true
    rezeptLesen(props.code).then((r) => aktiv && setRezept(r))
    return () => {
      aktiv = false
    }
  }, [props.code])

  if (eintragen && gespeichert)
    return (
      <Menge
        lm={gespeichert}
        modus="eintrag"
        datum={heute()}
        mahlzeit={mahlzeitJetzt()}
        onFertig={props.onFertig}
        onZurueck={() => setEintragen(false)}
      />
    )

  if (rezept === undefined)
    return (
      <Blatt titel="Geteiltes Rezept" onZurueck={props.onFertig}>
        <p className="hinweis mitte">Wird gelesen …</p>
      </Blatt>
    )

  if (rezept === null)
    return (
      <Blatt titel="Geteiltes Rezept" onZurueck={props.onFertig}>
        <p className="fehler">
          Der Link ist unvollständig oder beschädigt. Bitte lass dir das Rezept noch einmal schicken und achte darauf,
          dass der ganze Link kopiert wird.
        </p>
      </Blatt>
    )

  const s = rezeptSummen(rezept.zutaten)
  const gleich = daten.lebensmittel.find((x) => x.quelle === 'rezept' && x.name === rezept.name)

  const speichern = (ersetzen: boolean) => {
    const basis = ersetzen && gleich ? gleich : leeresLm({ quelle: 'rezept' })
    const einheiten = [...rezept.einheiten]
    // eigene Einheiten des vorhandenen Rezepts behalten, falls der Absender sie nicht hat
    for (const u of basis.einheiten) if (!einheiten.some((x) => x.name === u.name)) einheiten.push(u)
    const name = !ersetzen && gleich ? `${rezept.name} (geteilt)` : rezept.name
    const lm = rezeptAlsLm({ ...basis, einheiten }, name, rezept.portionen, rezept.zutaten)
    lmSpeichern(lm)
    setGespeichert(lm)
  }

  if (gespeichert)
    return (
      <Blatt titel="Rezept übernommen" onZurueck={props.onFertig}>
        <p className="hinweis kasten">
          „{gespeichert.name}" ist jetzt in deinen Rezepten und beim Hinzufügen über die Suche zu finden.
        </p>
        <button className="knopf gross" onClick={() => setEintragen(true)}>
          Jetzt eine Portion eintragen
        </button>
        <button className="knopf zweit" onClick={props.onFertig}>
          Fertig
        </button>
      </Blatt>
    )

  return (
    <Blatt titel="Geteiltes Rezept" onZurueck={props.onFertig}>
      <h2 className="rezept-titel">{rezept.name}</h2>
      <div className="karte summe">
        <div>
          <span>Gesamt</span>
          <b>
            {fmt(s.kcal, 0)} kcal · {fmt(s.gramm, 0)} g
          </b>
        </div>
        <div>
          <span>Pro Portion ({fmt(rezept.portionen, 2)} Portionen)</span>
          <b>
            {fmt(s.kcal / rezept.portionen, 0)} kcal · {fmt(s.gramm / rezept.portionen, 0)} g
          </b>
        </div>
        {rezept.einheiten.map((u) => (
          <div key={u.name}>
            <span>
              1 {u.name} ({fmt(u.gramm, 0)} g)
            </span>
            <b>{fmt((u.gramm * s.kcal) / s.gramm, 0)} kcal</b>
          </div>
        ))}
      </div>

      <h3>Zutaten</h3>
      {rezept.zutaten.map((z, i) => (
        <div className="eintrag fest" key={i}>
          <span className="eintrag-name">
            {z.name}
            <small>{fmt(z.gramm, 0)} g</small>
          </span>
          <span className="eintrag-kcal">{fmt((z.gramm * z.kcal100) / 100, 0)}</span>
        </div>
      ))}

      {gleich ? (
        <>
          <p className="hinweis">Du hast schon ein Rezept „{rezept.name}".</p>
          <button className="knopf gross" onClick={() => speichern(true)}>
            Vorhandenes ersetzen
          </button>
          <button className="knopf zweit" onClick={() => speichern(false)}>
            Zusätzlich speichern
          </button>
        </>
      ) : (
        <button className="knopf gross" onClick={() => speichern(false)}>
          Rezept übernehmen
        </button>
      )}

      {!alsApp() && (
        <p className="hinweis">
          Nutzt du den Kcal-Tracker als App vom Home-Bildschirm? Auf dem iPhone hat die App einen eigenen Speicher. Dann
          kopiere den Link und füge ihn in der App unter „Rezepte" → „Geteiltes Rezept einfügen" ein.
        </p>
      )}
    </Blatt>
  )
}
