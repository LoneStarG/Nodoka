import { useRef, useState } from 'react'
import {
  abmelden,
  anmelden,
  backendAktiv,
  kontoLoeschen,
  offeneNachAbgleich,
  passwortHinweisSchliessen,
  passwortSetzen,
  passwortVergessen,
  registrieren,
  abgleichen,
  useSync,
} from './sync'
import { Blatt } from './Blatt'

function zeitText(ms: number | null): string {
  if (!ms) return 'noch nie'
  const min = Math.round((Date.now() - ms) / 60000)
  if (min < 1) return 'gerade eben'
  if (min < 60) return `vor ${min} min`
  return new Date(ms).toLocaleString('de-DE', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })
}

/** Karte „Konto“ im Reiter „Mehr“ */
export function KontoKarte() {
  const sync = useSync()
  const [email, setEmail] = useState('')
  const [passwort, setPasswort] = useState('')
  const [meldung, setMeldung] = useState('')
  const [fehler, setFehler] = useState('')
  const [warte, setWarte] = useState(false)
  // Werte direkt aus den Feldern lesen: Passwort-Manager füllen sie manchmal aus,
  // ohne dass die App davon erfährt
  const mailFeld = useRef<HTMLInputElement>(null)
  const pwFeld = useRef<HTMLInputElement>(null)

  if (!backendAktiv) return null

  const los = async (fn: () => Promise<string | null | 'bestaetigen'>, ok?: string) => {
    setWarte(true)
    setFehler('')
    setMeldung('')
    const r = await fn()
    setWarte(false)
    if (r === 'bestaetigen')
      setMeldung('Fast fertig: Wir haben dir eine E-Mail geschickt. Tippe auf den Link darin und melde dich danach hier an.')
    else if (r) setFehler(r)
    else if (ok) setMeldung(ok)
  }

  if (sync.startet)
    return (
      <section className="karte">
        <h3>Konto</h3>
        <p className="hinweis">Lädt …</p>
      </section>
    )

  if (!sync.konto) {
    /** Prüft die Eingaben; gibt die Werte zurück oder zeigt, was fehlt */
    const eingaben = (pwPflicht: boolean, neu = false): { mail: string; pw: string } | null => {
      const mail = (mailFeld.current?.value ?? email).trim()
      const pw = pwFeld.current?.value ?? passwort
      setMeldung('')
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) {
        setFehler('Bitte eine gültige E-Mail-Adresse eingeben.')
        return null
      }
      if (pwPflicht && !pw) {
        setFehler('Bitte das Passwort eingeben.')
        return null
      }
      if (neu && pw.length < 8) {
        setFehler('Das Passwort braucht mindestens 8 Zeichen.')
        return null
      }
      return { mail, pw }
    }
    return (
      <section className="karte">
        <h3>Konto</h3>
        <p className="hinweis">
          Mit einem Konto werden Tagebuch, Gewicht, Rezepte und eigene Lebensmittel gesichert und auf allen deinen Geräten
          abgeglichen. Was du schon eingetragen hast, wird beim ersten Anmelden übernommen. Selbst angelegte Produkte kommen
          in die gemeinsame Datenbank, damit alle sie finden. Die App geht auch ohne Internet weiter.
        </p>
        <label className="feld">
          <span>E-Mail</span>
          <input ref={mailFeld} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="feld">
          <span>Passwort (mind. 8 Zeichen)</span>
          <input
            ref={pwFeld}
            type="password"
            autoComplete="current-password"
            value={passwort}
            onChange={(e) => setPasswort(e.target.value)}
          />
        </label>
        {fehler && <p className="fehler">{fehler}</p>}
        {meldung && <p className="hinweis kasten">{meldung}</p>}
        <div className="reihe">
          <button
            className="knopf"
            disabled={warte}
            onClick={() => {
              const w = eingaben(true)
              if (w) los(() => anmelden(w.mail, w.pw))
            }}
          >
            Anmelden
          </button>
          <button
            className="knopf zweit"
            disabled={warte}
            onClick={() => {
              const w = eingaben(true, true)
              if (w) los(() => registrieren(w.mail, w.pw))
            }}
          >
            Konto erstellen
          </button>
        </div>
        <button
          className="knopf zweit"
          disabled={warte}
          onClick={() => {
            const w = eingaben(false)
            if (w)
              los(() => passwortVergessen(w.mail), 'Falls es das Konto gibt, kommt gleich eine E-Mail mit einem Link zum Zurücksetzen.')
          }}
        >
          Passwort vergessen
        </button>
      </section>
    )
  }

  const raus = async () => {
    setWarte(true)
    const offen = await offeneNachAbgleich()
    setWarte(false)
    if (
      offen > 0 &&
      !confirm(`${offen} Änderungen sind noch nicht hochgeladen (keine Verbindung?) und gehen beim Abmelden verloren. Trotzdem abmelden?`)
    )
      return
    if (!confirm('Abmelden? Die Daten werden von diesem Gerät entfernt und liegen weiter in deinem Konto.')) return
    los(abmelden, 'Abgemeldet.')
  }

  const loeschen = () => {
    if (!confirm('Konto wirklich löschen? Alle Daten im Konto werden endgültig gelöscht. Auf diesem Gerät bleiben sie erhalten.'))
      return
    los(kontoLoeschen, 'Das Konto wurde gelöscht. Deine Daten liegen jetzt nur noch auf diesem Gerät.')
  }

  return (
    <section className="karte">
      <h3>Konto</h3>
      <p>
        Angemeldet als <b>{sync.konto}</b>
      </p>
      <p className="hinweis">
        {sync.laeuft
          ? 'Gleicht ab …'
          : sync.fehler
            ? sync.fehler
            : sync.offen > 0
              ? `${sync.offen} Änderungen warten aufs Hochladen.`
              : `Alles gesichert · letzter Abgleich ${zeitText(sync.zuletzt)}`}
      </p>
      {fehler && <p className="fehler">{fehler}</p>}
      {meldung && <p className="hinweis kasten">{meldung}</p>}
      <div className="reihe">
        <button className="knopf zweit" disabled={sync.laeuft} onClick={() => void abgleichen()}>
          Jetzt abgleichen
        </button>
        <button className="knopf zweit" disabled={warte} onClick={raus}>
          Abmelden
        </button>
      </div>
      <button className="knopf zweit" disabled={warte} onClick={loeschen}>
        Konto löschen
      </button>
    </section>
  )
}

/** Wird gezeigt, wenn die App über den Link aus „Passwort vergessen“ geöffnet wurde */
export function PasswortNeu() {
  const [pw, setPw] = useState('')
  const [fehler, setFehler] = useState('')
  const [warte, setWarte] = useState(false)
  return (
    <Blatt titel="Neues Passwort" onZurueck={passwortHinweisSchliessen}>
      <label className="feld">
        <span>Neues Passwort (mind. 8 Zeichen)</span>
        <input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
      </label>
      {fehler && <p className="fehler">{fehler}</p>}
      <button
        className="knopf gross"
        disabled={warte}
        onClick={async () => {
          if (pw.length < 8) return setFehler('Das Passwort braucht mindestens 8 Zeichen.')
          setWarte(true)
          const r = await passwortSetzen(pw)
          setWarte(false)
          if (r) setFehler(r)
        }}
      >
        Speichern
      </button>
    </Blatt>
  )
}
