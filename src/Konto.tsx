import { useRef, useState } from 'react'
import {
  abmelden,
  anmelden,
  kontoLoeschen,
  offeneNachAbgleich,
  passwortHinweisSchliessen,
  passwortSetzen,
  passwortVergessen,
  registrieren,
  abgleichen,
  useSync,
} from './sync'
import type { SyncInfo } from './sync'
import { Blatt } from './Blatt'

function zeitText(ms: number | null): string {
  if (!ms) return 'noch nie'
  const min = Math.round((Date.now() - ms) / 60000)
  if (min < 1) return 'gerade eben'
  if (min < 60) return `vor ${min} min`
  return new Date(ms).toLocaleString('de-DE', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })
}

/** Stand des Abgleichs in einem Satz */
export function syncText(sync: SyncInfo): string {
  if (sync.laeuft) return 'Gleicht ab …'
  if (sync.fehler) return sync.fehler
  if (sync.offen > 0) return `${sync.offen} Änderungen warten aufs Hochladen.`
  return `Alles gesichert · letzter Abgleich ${zeitText(sync.zuletzt)}`
}

/** Startseite im Reiter „Konto“: anmelden oder Konto erstellen */
export function Anmelden() {
  const [neu, setNeu] = useState(false)
  const [email, setEmail] = useState('')
  const [passwort, setPasswort] = useState('')
  const [meldung, setMeldung] = useState('')
  const [fehler, setFehler] = useState('')
  const [warte, setWarte] = useState(false)
  // Werte direkt aus den Feldern lesen: Passwort-Manager füllen sie manchmal aus,
  // ohne dass die App davon erfährt
  const mailFeld = useRef<HTMLInputElement>(null)
  const pwFeld = useRef<HTMLInputElement>(null)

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

  /** Prüft die Eingaben; gibt die Werte zurück oder zeigt, was fehlt */
  const eingaben = (pwPflicht: boolean): { mail: string; pw: string } | null => {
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
    if (pwPflicht && neu && pw.length < 8) {
      setFehler('Das Passwort braucht mindestens 8 Zeichen.')
      return null
    }
    return { mail, pw }
  }

  const wechseln = (n: boolean) => {
    setNeu(n)
    setFehler('')
    setMeldung('')
  }

  return (
    <section className="karte">
      <div className="umschalter">
        <button type="button" className={neu ? '' : 'an'} onClick={() => wechseln(false)}>
          Anmelden
        </button>
        <button type="button" className={neu ? 'an' : ''} onClick={() => wechseln(true)}>
          Konto erstellen
        </button>
      </div>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          const w = eingaben(true)
          if (w) void los(() => (neu ? registrieren(w.mail, w.pw) : anmelden(w.mail, w.pw)))
        }}
      >
        <label className="feld">
          <span>E-Mail</span>
          <input ref={mailFeld} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="feld">
          <span>{neu ? 'Passwort (mind. 8 Zeichen)' : 'Passwort'}</span>
          <input
            ref={pwFeld}
            type="password"
            autoComplete={neu ? 'new-password' : 'current-password'}
            value={passwort}
            onChange={(e) => setPasswort(e.target.value)}
          />
        </label>
        {fehler && <p className="fehler">{fehler}</p>}
        {meldung && <p className="hinweis kasten">{meldung}</p>}
        <button className="knopf gross" disabled={warte}>
          {neu ? 'Konto erstellen' : 'Anmelden'}
        </button>
      </form>
      {neu ? (
        <p className="hinweis">
          Deine Daten werden im Konto gesichert und auf allen deinen Geräten abgeglichen. Was du schon eingetragen hast, wird
          übernommen. Selbst angelegte Lebensmittel gehen ohne deinen Namen als Vorschlag an die gemeinsame Datenbank.
        </p>
      ) : (
        <button
          className="text-knopf mittig"
          disabled={warte}
          onClick={() => {
            const w = eingaben(false)
            if (w)
              void los(
                () => passwortVergessen(w.mail),
                'Falls es das Konto gibt, kommt gleich eine E-Mail mit einem Link zum Zurücksetzen.',
              )
          }}
        >
          Passwort vergessen
        </button>
      )}
    </section>
  )
}

/** Unterseite „Konto verwalten“ */
export function KontoVerwalten(props: { onZurueck: () => void; onWeg: (text: string) => void }) {
  const sync = useSync()
  const [fehler, setFehler] = useState('')
  const [warte, setWarte] = useState(false)

  const los = async (fn: () => Promise<string | null>, ok: string) => {
    setWarte(true)
    setFehler('')
    const r = await fn()
    setWarte(false)
    if (r) setFehler(r)
    else props.onWeg(ok)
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
    void los(abmelden, 'Abgemeldet.')
  }

  const loeschen = () => {
    if (!confirm('Konto wirklich löschen? Alle Daten im Konto werden endgültig gelöscht. Auf diesem Gerät bleiben sie erhalten.'))
      return
    void los(kontoLoeschen, 'Das Konto wurde gelöscht. Deine Daten liegen jetzt nur noch auf diesem Gerät.')
  }

  return (
    <Blatt titel="Konto verwalten" onZurueck={props.onZurueck}>
      <section className="karte">
        <p>
          Angemeldet als <b className="konto-name">{sync.konto}</b>
        </p>
        <p className="hinweis">{syncText(sync)}</p>
        {fehler && <p className="fehler">{fehler}</p>}
        <button className="knopf zweit" disabled={sync.laeuft} onClick={() => void abgleichen()}>
          Jetzt abgleichen
        </button>
        <button className="knopf zweit" disabled={warte} onClick={raus}>
          Abmelden
        </button>
      </section>
      <button className="knopf gefahr" disabled={warte} onClick={loeschen}>
        Konto löschen
      </button>
    </Blatt>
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
