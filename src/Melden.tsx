import { useCallback, useEffect, useState } from 'react'
import { Blatt } from './Blatt'
import { alsText, geraetText, MELDUNG_ARTEN, MELDUNG_MAX, meldungenListe, meldungErledigen, problemMelden } from './meldungen'
import type { Meldung, MeldungArt } from './meldungen'

/** Unterseite „Problem/Idee melden“ */
export function ProblemMelden(props: { onZurueck: () => void }) {
  const [art, setArt] = useState<MeldungArt>('fehler')
  const [text, setText] = useState('')
  const [fehler, setFehler] = useState('')
  const [warte, setWarte] = useState(false)
  const [fertig, setFertig] = useState(false)
  const geraet = geraetText()

  const senden = async () => {
    if (!text.trim()) return setFehler('Bitte schreib kurz, worum es geht.')
    setWarte(true)
    setFehler('')
    const r = await problemMelden(art, text, geraet)
    setWarte(false)
    if (!r.ok) return setFehler(`${r.fehler} Dein Text bleibt hier stehen, solange du die Seite offen lässt.`)
    setText('')
    setFertig(true)
  }

  if (fertig)
    return (
      <Blatt titel="Problem/Idee melden" onZurueck={props.onZurueck}>
        <p className="hinweis kasten" role="status">
          Danke! Deine Meldung ist angekommen und hilft beim nächsten Update.
        </p>
        <button className="knopf zweit" onClick={() => setFertig(false)}>
          Noch etwas melden
        </button>
      </Blatt>
    )

  return (
    <Blatt titel="Problem/Idee melden" onZurueck={props.onZurueck}>
      <div className="umschalter">
        {(Object.keys(MELDUNG_ARTEN) as MeldungArt[]).map((a) => (
          <button key={a} className={a === art ? 'an' : ''} aria-pressed={a === art} onClick={() => setArt(a)}>
            {a === 'fehler' ? 'Etwas geht nicht' : 'Idee oder Hinweis'}
          </button>
        ))}
      </div>
      <label className="feld">
        <span>{art === 'fehler' ? 'Was ist passiert, und wo in der App?' : 'Was wünschst du dir oder was ist dir aufgefallen?'}</span>
        <textarea
          rows={7}
          maxLength={MELDUNG_MAX}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            art === 'fehler'
              ? 'Zum Beispiel: Im Tagebuch auf „+“ getippt, danach blieb die Seite leer.'
              : 'Zum Beispiel: Ich hätte gern …'
          }
        />
      </label>
      {fehler && (
        <p className="fehler" role="alert">
          {fehler}
        </p>
      )}
      <button className="knopf gross" disabled={warte} onClick={() => void senden()}>
        {warte ? 'Sendet …' : 'Abschicken'}
      </button>
      <p className="hinweis">
        Dein Name steht nicht dabei. Möchtest du eine Antwort, schreib deinen Benutzernamen dazu. Mitgeschickt wird nur:{' '}
        {geraet}.
      </p>
    </Blatt>
  )
}

/** Nur für die Verwaltung: was über „Problem/Idee melden“ angekommen ist */
export function Meldungen(props: { onZurueck: () => void }) {
  const [erledigte, setErledigte] = useState(false)
  const [liste, setListe] = useState<Meldung[] | null>(null)
  const [fehler, setFehler] = useState('')
  const [warte, setWarte] = useState(false)
  const [kopiert, setKopiert] = useState('')

  const laden = useCallback(async () => {
    const r = await meldungenListe(erledigte)
    return () => {
      if (r.ok) setListe(r.wert)
      else setFehler(r.fehler)
    }
  }, [erledigte])

  useEffect(() => {
    let aktiv = true
    void laden().then((zeigen) => aktiv && zeigen())
    return () => {
      aktiv = false
    }
  }, [laden])

  const wechseln = (e: boolean) => {
    if (e === erledigte) return
    setListe(null)
    setFehler('')
    setKopiert('')
    setErledigte(e)
  }

  const abhaken = async (m: Meldung) => {
    setWarte(true)
    setFehler('')
    setKopiert('')
    const r = await meldungErledigen(m.id, !erledigte)
    if (r.ok) setListe((l) => l && l.filter((x) => x.id !== m.id))
    else setFehler(r.fehler)
    setWarte(false)
  }

  const kopieren = async () => {
    if (!liste) return
    try {
      await navigator.clipboard.writeText(alsText(liste))
      setKopiert('Kopiert.')
    } catch {
      setKopiert('Kopieren hat nicht geklappt.')
    }
  }

  return (
    <Blatt titel="Meldungen" onZurueck={props.onZurueck}>
      <div className="umschalter">
        <button className={erledigte ? '' : 'an'} aria-pressed={!erledigte} disabled={warte} onClick={() => wechseln(false)}>
          Offen
        </button>
        <button className={erledigte ? 'an' : ''} aria-pressed={erledigte} disabled={warte} onClick={() => wechseln(true)}>
          Erledigt
        </button>
      </div>
      {fehler && <p className="fehler">{fehler}</p>}
      {!liste && !fehler && <p className="hinweis mitte">Lädt …</p>}
      {liste && !liste.length && (
        <p className="hinweis kasten">{erledigte ? 'Noch nichts erledigt.' : 'Gerade ist nichts offen.'}</p>
      )}
      {liste?.map((m) => (
        <section className="karte" key={m.id}>
          <h3>{MELDUNG_ARTEN[m.art]}</h3>
          <p className="meldung-text">{m.nachricht}</p>
          <p className="hinweis">
            {new Date(m.erstellt).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })}
            {m.geraet && ` · ${m.geraet}`}
          </p>
          <button className="knopf zweit" disabled={warte} onClick={() => void abhaken(m)}>
            {erledigte ? 'Wieder öffnen' : 'Erledigt'}
          </button>
        </section>
      ))}
      {liste && liste.length > 0 && (
        <button className="knopf zweit" onClick={() => void kopieren()}>
          Alle als Text kopieren
        </button>
      )}
      {kopiert && <p className="hinweis kasten">{kopiert}</p>}
    </Blatt>
  )
}
