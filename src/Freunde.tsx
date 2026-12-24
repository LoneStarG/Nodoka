import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Blatt } from './Blatt'
import './freunde.css'
import {
  benutzernameSetzen,
  codeAnzeige,
  freundAnfragen,
  freundAnnehmen,
  freundEntfernen,
  freigabeNamen,
  freundeListe,
  gelesen,
  FREIGABEN,
  freundName as name,
  meinProfil,
  mitteilungLoeschen,
  posteingang,
} from './freunde'
import type { Freund, MeinProfil, Mitteilung } from './freunde'
import { FreundAnsicht } from './Freundesprofil'
import { RezeptEmpfangen } from './RezeptTeilen'

function wann(iso: string): string {
  const d = new Date(iso)
  const min = Math.round((Date.now() - d.getTime()) / 60000)
  if (min < 1) return 'gerade eben'
  if (min < 60) return `vor ${min} min`
  if (min < 24 * 60) return `vor ${Math.round(min / 60)} h`
  return d.toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })
}

/** Hauptseite „Freunde“ */
export function Freunde(props: { onZurueck: () => void }) {
  const [profil, setProfil] = useState<MeinProfil | null>(null)
  const [liste, setListe] = useState<Freund[]>([])
  const [post, setPost] = useState<Mitteilung[]>([])
  const [fehler, setFehler] = useState('')
  const [laedt, setLaedt] = useState(true)
  const [offen, setOffen] = useState<Freund | null>(null)
  const [rezept, setRezept] = useState<string | null>(null)
  const [verlauf, setVerlauf] = useState(false)

  const laden = useCallback(async () => {
    const [p, l, m] = await Promise.all([meinProfil(), freundeListe(), posteingang()])
    setLaedt(false)
    if (!p.ok) return setFehler(p.fehler)
    setFehler('')
    setProfil(p.wert)
    if (l.ok) setListe(l.wert ?? [])
    if (m.ok) {
      const alle = m.wert ?? []
      setPost(alle)
      // Anfragen gelten als gelesen, sobald man sie sieht: Sie stehen bis zur Antwort
      // unter „Freundschaftsanfragen“. Alles andere hakt man selbst mit dem Auge ab.
      const anfragen = alle.filter((x) => x.art === 'anfrage' && !x.gelesen).map((x) => x.id)
      if (anfragen.length) void gelesen(anfragen)
    }
  }, [])

  useEffect(() => {
    // Daten nach dem Öffnen laden
    void laden()
  }, [laden])

  if (rezept)
    return (
      <RezeptEmpfangen
        code={rezept}
        ohneLinkHinweis
        onFertig={() => {
          setRezept(null)
        }}
      />
    )

  if (offen)
    return (
      <FreundAnsicht
        freund={offen}
        onZurueck={() => {
          setOffen(null)
          void laden()
        }}
      />
    )

  const aktion = async (p: Promise<{ ok: boolean; fehler?: string }>) => {
    const r = await p
    await laden()
    if (!r.ok && r.fehler) setFehler(r.fehler)
  }

  /** null = alle. Verschwindet sofort aus der Liste und steht dann nur noch im Verlauf. */
  const abhaken = (ids: string[] | null) => {
    setPost((alt) => alt.map((m) => (!ids || ids.includes(m.id) ? { ...m, gelesen: true } : m)))
    void aktion(gelesen(ids))
  }

  if (verlauf)
    return (
      <MitteilungsVerlauf
        post={post}
        fehler={fehler}
        onRezept={setRezept}
        onLoeschen={(id) => aktion(mitteilungLoeschen(id))}
        onZurueck={() => setVerlauf(false)}
      />
    )

  const freunde = liste.filter((f) => f.status === 'freund')
  const eingehend = liste.filter((f) => f.status === 'eingehend')
  const ausgehend = liste.filter((f) => f.status === 'ausgehend')
  // Anfragen stehen unten bei „Freundschaftsanfragen“, solange sie offen sind
  const neue = post.filter((m) => m.art !== 'anfrage' && !m.gelesen)

  return (
    <Blatt titel="Freunde & Mitteilungen" onZurueck={props.onZurueck}>
      {fehler && <p className="fehler">{fehler}</p>}
      {laedt && <p className="hinweis mitte">Lädt …</p>}

      {profil && !profil.benutzername && <NameWaehlen onFertig={setProfil} />}

      {profil?.benutzername && (
        <>
          <div className="titel-zeile">
            <h3>Neue Mitteilungen</h3>
            <button className="text-knopf" onClick={() => setVerlauf(true)}>
              Verlauf
            </button>
          </div>
          <div className="karte liste-karte">
            {neue.length === 0 && <p className="hinweis">Nichts Neues. Ältere Mitteilungen findest du im Verlauf.</p>}
            {neue.map((m) => (
              <MitteilungZeile key={m.id} m={m} onRezept={setRezept}>
                <button
                  className="mini auge"
                  aria-label="Als gelesen markieren"
                  title="Als gelesen markieren"
                  onClick={() => abhaken([m.id])}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                </button>
              </MitteilungZeile>
            ))}
            {neue.length > 1 && (
              <button className="text-knopf mittig" onClick={() => abhaken(null)}>
                Alle als gelesen markieren
              </button>
            )}
          </div>

          {eingehend.length > 0 && (
            <>
              <h3>Freundschaftsanfragen</h3>
              <div className="karte liste-karte">
                {eingehend.map((f) => (
                  <div className="eintrag fest" key={f.id}>
                    <span className="eintrag-name">
                      {name(f.benutzername)}
                      <small>möchte mit dir befreundet sein</small>
                    </span>
                    <button className="text-knopf rot" onClick={() => aktion(freundEntfernen(f.id))}>
                      Ablehnen
                    </button>
                    <button className="knopf klein" onClick={() => aktion(freundAnnehmen(f.id))}>
                      Annehmen
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          <h3>Deine Freunde</h3>
          <div className="karte liste-karte">
            {freunde.length === 0 && (
              <p className="hinweis">Noch keine Freunde. Schick deinen Namen oder Code weiter oder frag jemanden unten an.</p>
            )}
            {freunde.map((f) => {
              const sieht = freigabeNamen(f.ich_sehe)
              const zeigt = freigabeNamen(f.ich_teile).length
              return (
                <button className="zeile" key={f.id} onClick={() => setOffen(f)}>
                  <span className="zeile-name">{name(f.benutzername)}</span>
                  <span className="zeile-info">
                    {sieht.length > 3
                      ? `teilt ${sieht.length} Bereiche mit dir`
                      : sieht.length
                        ? `teilt: ${sieht.join(', ')}`
                        : 'teilt noch nichts mit dir'}
                    <br />
                    Du teilst: {zeigt ? `${zeigt} von ${FREIGABEN.length}` : 'nichts'}
                  </span>
                </button>
              )
            })}
          </div>

          <FreundHinzufuegen profil={profil} onGeschickt={laden} />

          {ausgehend.length > 0 && (
            <>
              <h3>Gesendete Anfragen</h3>
              <div className="karte liste-karte">
                {ausgehend.map((f) => (
                  <div className="eintrag fest" key={f.id}>
                    <span className="eintrag-name">
                      {name(f.benutzername)}
                      <small>wartet auf Antwort</small>
                    </span>
                    <button className="text-knopf" onClick={() => aktion(freundEntfernen(f.id))}>
                      Zurückziehen
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          <p className="hinweis">
            Deine Freunde sehen nur deinen Benutzernamen, nie deine E-Mail-Adresse. Deine Daten bleiben privat, bis du sie
            bei einem Freund einzeln freigibst.
          </p>
        </>
      )}
    </Blatt>
  )
}

/** Alle Mitteilungen, neueste zuerst; noch nicht abgehakte mit rotem Punkt */
function MitteilungsVerlauf(props: {
  post: Mitteilung[]
  fehler: string
  onRezept: (code: string) => void
  onLoeschen: (id: string) => void
  onZurueck: () => void
}) {
  return (
    <Blatt titel="Verlauf der Mitteilungen" onZurueck={props.onZurueck}>
      {props.fehler && <p className="fehler">{props.fehler}</p>}
      {props.post.length === 0 ? (
        <p className="hinweis mitte">Noch keine Mitteilungen.</p>
      ) : (
        <>
          <div className="karte liste-karte">
            {props.post.map((m) => (
              <MitteilungZeile key={m.id} m={m} onRezept={props.onRezept}>
                <button className="mini" aria-label="Mitteilung löschen" onClick={() => props.onLoeschen(m.id)}>
                  ✕
                </button>
              </MitteilungZeile>
            ))}
          </div>
          <p className="hinweis">
            Hier stehen deine letzten 200 Mitteilungen. Gelesene werden nach etwa sechs Monaten automatisch gelöscht.
          </p>
        </>
      )}
    </Blatt>
  )
}

/** children: Knopf am Ende der Zeile (abhaken oder löschen) */
function MitteilungZeile(props: { m: Mitteilung; onRezept: (code: string) => void; children: ReactNode }) {
  const { m } = props
  const wer = name(m.von_name)
  let text: string
  let knopf: ReactNode = null
  switch (m.art) {
    case 'rezept':
      text = `${wer} hat dir das Rezept „${m.inhalt.name ?? 'Rezept'}“ geschickt`
      if (m.inhalt.code)
        knopf = (
          <button className="knopf klein" onClick={() => props.onRezept(m.inhalt.code as string)}>
            Ansehen
          </button>
        )
      break
    case 'anfrage':
      text = `${wer} hat dir eine Freundschaftsanfrage geschickt`
      break
    case 'angenommen':
      text = `${wer} hat deine Freundschaftsanfrage angenommen`
      break
    case 'freigabe':
      text = `${wer} teilt jetzt mit dir: ${FREIGABEN.filter((x) => m.inhalt.neu?.includes(x.id))
        .map((x) => x.name)
        .join(', ')}`
      break
    default:
      text = 'Neue Mitteilung'
  }
  return (
    <div className={m.gelesen ? 'eintrag fest' : 'eintrag fest neu'}>
      <span className="eintrag-name">
        {text}
        <small>{wann(m.erstellt)}</small>
      </span>
      {knopf}
      {props.children}
    </div>
  )
}

function NameWaehlen(props: { onFertig: (p: MeinProfil) => void }) {
  const [n, setN] = useState('')
  const [fehler, setFehler] = useState('')
  const [warte, setWarte] = useState(false)
  const los = async () => {
    setWarte(true)
    const r = await benutzernameSetzen(n)
    setWarte(false)
    if (r.ok) props.onFertig(r.wert)
    else setFehler(r.fehler)
  }
  return (
    <section className="karte">
      <h3>Benutzername wählen</h3>
      <p className="hinweis">
        Unter diesem Namen finden dich deine Freunde, und sie sehen ihn statt deiner E-Mail-Adresse. 3 bis 20 Zeichen,
        groß und klein, auch mit Ziffern und Sonderzeichen wie . _ - ! (keine Leerzeichen oder Emojis).
      </p>
      <div className="reihe">
        <input
          value={n}
          onChange={(e) => setN(e.target.value.replace(/\s/g, ''))}
          placeholder="z. B. Koch-Fan_92"
          autoCapitalize="none"
          autoCorrect="off"
          maxLength={20}
          aria-label="Benutzername"
        />
        <button className="knopf" disabled={warte || n.length < 3} onClick={los}>
          Speichern
        </button>
      </div>
      {fehler && <p className="fehler">{fehler}</p>}
    </section>
  )
}

function FreundHinzufuegen(props: { profil: MeinProfil; onGeschickt: () => void }) {
  const [suche, setSuche] = useState('')
  const [meldung, setMeldung] = useState('')
  const [fehler, setFehler] = useState('')
  const [warte, setWarte] = useState(false)
  const code = codeAnzeige(props.profil.freundescode)

  const anfragen = async () => {
    setWarte(true)
    setFehler('')
    setMeldung('')
    const r = await freundAnfragen(suche)
    setWarte(false)
    if (!r.ok) return setFehler(r.fehler)
    setSuche('')
    setMeldung(r.wert === 'freunde' ? 'Ihr seid jetzt Freunde.' : 'Anfrage geschickt. Sobald sie angenommen wird, seid ihr Freunde.')
    props.onGeschickt()
  }

  const teilen = async () => {
    const text = `Füg mich in Nodoka als Freund hinzu: Benutzername ${props.profil.benutzername} oder Code ${code}`
    try {
      if (navigator.share) return await navigator.share({ text })
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return
    }
    try {
      await navigator.clipboard.writeText(text)
      setMeldung('Text kopiert.')
    } catch {
      setMeldung(text)
    }
  }

  return (
    <>
      <h3>Freund hinzufügen</h3>
      <section className="karte">
        <div className="reihe">
          <input
            value={suche}
            onChange={(e) => setSuche(e.target.value)}
            placeholder="Benutzername oder Code"
            autoCapitalize="none"
            autoCorrect="off"
            aria-label="Benutzername oder Freundescode"
            onKeyDown={(e) => e.key === 'Enter' && suche.trim() && anfragen()}
          />
          <button className="knopf" disabled={warte || !suche.trim()} onClick={anfragen}>
            Anfragen
          </button>
        </div>
        {fehler && <p className="fehler">{fehler}</p>}
        {meldung && <p className="hinweis kasten">{meldung}</p>}
        <p className="hinweis">
          Du: <b>{props.profil.benutzername}</b> · Code <b className="code">{code}</b>
        </p>
        <button className="knopf zweit" onClick={teilen}>
          Meinen Namen und Code weitergeben
        </button>
      </section>
    </>
  )
}
