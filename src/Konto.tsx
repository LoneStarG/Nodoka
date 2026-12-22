import { useRef, useState } from 'react'
import {
  abmelden,
  anmelden,
  bestaetigungErneut,
  kontoLoeschen,
  LINK_GUELTIG,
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
import { PasswortFeld } from './PasswortFeld'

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

/** Steht überall dort, wo die App eine E-Mail verschickt */
const SPAM_HINWEIS =
  'Nichts da? Die E-Mail kommt von „Nodoka“ und landet leider oft im Spam-Ordner. Markiere sie dort als „Kein Spam“, dann kommen die nächsten eher richtig an.'

/** Startseite im Reiter „Konto“: anmelden oder Konto erstellen */
export function Anmelden() {
  const [neu, setNeu] = useState(false)
  const [email, setEmail] = useState('')
  const [passwort, setPasswort] = useState('')
  const [wiederholt, setWiederholt] = useState('')
  /** Adresse, deren Bestätigung noch aussteht */
  const [offeneMail, setOffeneMail] = useState('')
  const { linkAbgelaufen } = useSync()
  const [meldung, setMeldung] = useState('')
  const [fehler, setFehler] = useState('')
  const [warte, setWarte] = useState(false)
  // Werte direkt aus den Feldern lesen: Passwort-Manager füllen sie manchmal aus,
  // ohne dass die App davon erfährt
  const mailFeld = useRef<HTMLInputElement>(null)
  const pwFeld = useRef<HTMLInputElement>(null)
  const pw2Feld = useRef<HTMLInputElement>(null)

  const los = async (mail: string, fn: () => Promise<string | null | 'bestaetigen' | 'unbestaetigt'>, ok?: string) => {
    setWarte(true)
    setFehler('')
    setMeldung('')
    const r = await fn()
    setWarte(false)
    if (r === 'bestaetigen') {
      setOffeneMail(mail)
      setMeldung(
        `Fast fertig: Wir haben eine E-Mail an ${mail} geschickt. Tippe innerhalb von ${LINK_GUELTIG} auf den Link darin und melde dich danach hier an. ${SPAM_HINWEIS}`,
      )
    } else if (r === 'unbestaetigt') {
      setOffeneMail(mail)
      setFehler(
        `Bitte bestätige zuerst deine E-Mail-Adresse über den Link in der E-Mail. Er gilt ${LINK_GUELTIG}. Ist er abgelaufen, lass dir einen neuen schicken.`,
      )
    } else if (r) setFehler(r)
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
    if (pwPflicht && neu && pw !== (pw2Feld.current?.value ?? wiederholt)) {
      setFehler('Die beiden Passwörter stimmen nicht überein.')
      return null
    }
    return { mail, pw }
  }

  const wechseln = (n: boolean) => {
    setNeu(n)
    setWiederholt('')
    setOffeneMail('')
    setFehler('')
    setMeldung('')
  }

  return (
    <section className="karte">
      {linkAbgelaufen && (
        <p className="hinweis kasten">
          Der Link aus der E-Mail ist abgelaufen oder wurde schon benutzt. Links gelten {LINK_GUELTIG} und nur einmal. Melde
          dich einfach an: Ist deine Adresse noch nicht bestätigt, kannst du dir danach einen neuen Link schicken lassen.
        </p>
      )}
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
          if (w) void los(w.mail, () => (neu ? registrieren(w.mail, w.pw) : anmelden(w.mail, w.pw)))
        }}
      >
        <label className="feld">
          <span>E-Mail</span>
          <input ref={mailFeld} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <PasswortFeld
          name={neu ? 'Passwort (mind. 8 Zeichen)' : 'Passwort'}
          art={neu ? 'new-password' : 'current-password'}
          feld={pwFeld}
          wert={passwort}
          onWert={setPasswort}
        />
        {neu && (
          <>
            <PasswortFeld
              name="Passwort wiederholen"
              art="new-password"
              feld={pw2Feld}
              wert={wiederholt}
              onWert={setWiederholt}
            />
            <p className="hinweis">
              Du bekommst gleich eine E-Mail mit einem Bestätigungslink. Er gilt {LINK_GUELTIG}, danach kannst du dir einen
              neuen schicken lassen.
            </p>
          </>
        )}
        {fehler && <p className="fehler">{fehler}</p>}
        {meldung && <p className="hinweis kasten">{meldung}</p>}
        <button className="knopf gross" disabled={warte}>
          {neu ? 'Konto erstellen' : 'Anmelden'}
        </button>
      </form>
      {offeneMail && (
        <button
          className="text-knopf mittig"
          disabled={warte}
          onClick={() =>
            void los(
              offeneMail,
              () => bestaetigungErneut(offeneMail),
              `Neue E-Mail an ${offeneMail} ist unterwegs. Der Link gilt ${LINK_GUELTIG}. Nimm den aus der neuesten E-Mail. ${SPAM_HINWEIS}`,
            )
          }
        >
          Bestätigungs-Mail erneut senden
        </button>
      )}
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
                w.mail,
                () => passwortVergessen(w.mail),
                `Falls es das Konto gibt, kommt gleich eine E-Mail mit einem Link zum Zurücksetzen. Er gilt ${LINK_GUELTIG}. ${SPAM_HINWEIS}`,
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
  const [wiederholt, setWiederholt] = useState('')
  const [fehler, setFehler] = useState('')
  const [warte, setWarte] = useState(false)
  return (
    <Blatt titel="Neues Passwort" onZurueck={passwortHinweisSchliessen}>
      <PasswortFeld name="Neues Passwort (mind. 8 Zeichen)" art="new-password" wert={pw} onWert={setPw} autoFocus />
      <PasswortFeld name="Passwort wiederholen" art="new-password" wert={wiederholt} onWert={setWiederholt} />
      {fehler && <p className="fehler">{fehler}</p>}
      <button
        className="knopf gross"
        disabled={warte}
        onClick={async () => {
          if (pw.length < 8) return setFehler('Das Passwort braucht mindestens 8 Zeichen.')
          if (pw !== wiederholt) return setFehler('Die beiden Passwörter stimmen nicht überein.')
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
