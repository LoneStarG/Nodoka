// Konto → „Schritte vom Handy“: Verbindung einrichten, prüfen und trennen
import { useCallback, useEffect, useState } from 'react'
import { Blatt } from './Blatt'
import {
  ADRESSE_ANDROID,
  ADRESSE_IPHONE,
  API_SCHLUESSEL,
  KURZBEFEHL,
  trennen,
  verbinden,
  verbindungHolen,
  type Verbindung,
} from './schritte'
import { schritteLoeschen, useDaten } from './store'
import { abgleichen } from './sync'

function Kopierfeld(props: { name: string; wert: string }) {
  const [text, setText] = useState('Kopieren')
  const kopieren = async () => {
    try {
      await navigator.clipboard.writeText(props.wert)
      setText('Kopiert ✓')
    } catch {
      setText('Bitte markieren')
    }
    setTimeout(() => setText('Kopieren'), 2000)
  }
  return (
    <div className="kopierfeld">
      <code>
        <small>{props.name}</small>
        {props.wert}
      </code>
      <button className="text-knopf" onClick={kopieren} aria-label={`${props.name} kopieren`}>
        {text}
      </button>
    </div>
  )
}

function Iphone({ code }: { code: string }) {
  return (
    <>
      <section className="karte">
        <h3>1. Kurzbefehl anlegen</h3>
        <p className="hinweis">Einmalig, etwa 5 Minuten. Die App „Kurzbefehle“ ist von Apple und kostenlos.</p>
        <ol className="anleitung">
          <li>
            In „Kurzbefehle“ oben auf + tippen und den Kurzbefehl genau so nennen:
            <Kopierfeld name="Name" wert={KURZBEFEHL} />
          </li>
          <li>
            Aktion <b>Health-Messungen suchen</b> hinzufügen und einstellen:
            <br />
            Typ ist <b>Schritte</b>
            <br />
            Startdatum ist in den letzten <b>3 Tagen</b>
            <br />
            Sortieren nach <b>Startdatum</b>, neueste zuerst
            <br />
            Gruppieren nach <b>Tag</b>
          </li>
          <li>
            Aktion <b>Inhalte von URL abrufen</b> hinzufügen, als URL:
            <Kopierfeld name="URL" wert={ADRESSE_IPHONE} />
          </li>
          <li>
            Bei dieser Aktion die Details aufklappen und die Methode auf <b>POST</b> stellen. Dann einen Header hinzufügen:
            <Kopierfeld name="Schlüssel" wert="apikey" />
            <Kopierfeld name="Text" wert={API_SCHLUESSEL} />
          </li>
          <li>
            Darunter für den Inhalt der Anfrage <b>JSON</b> wählen und drei Felder vom Typ <b>Text</b> hinzufügen:
            <Kopierfeld name="Feld „code“" wert={code} />
            Feld <b>schritte</b>: Variable <b>Health-Messungen</b> einsetzen, antippen und <b>Wert</b> wählen
            <br />
            Feld <b>tage</b>: noch einmal <b>Health-Messungen</b> einsetzen, antippen und <b>Startdatum</b> wählen
          </li>
          <li>Einmal auf ▶ tippen und erlauben, dass Kurzbefehle deine Schritte liest und an den Server schickt.</li>
        </ol>
        <a className="text-knopf" href={`shortcuts://run-shortcut?name=${encodeURIComponent(KURZBEFEHL)}`}>
          Kurzbefehl jetzt starten
        </a>
        <p className="hinweis">
          Vergleiche danach einmal einen ganzen Tag mit der Health-App. Ist die Zahl mit Apple Watch zu hoch, füge beim
          Suchen den Filter „Quelle ist“ mit deiner Uhr hinzu.
        </p>
      </section>
      <section className="karte">
        <h3>2. Automatisch übertragen</h3>
        <ol className="anleitung">
          <li>
            In „Kurzbefehle“ unten auf <b>Automation</b>, dann auf + tippen und <b>App</b> wählen.
          </li>
          <li>
            Eine App nehmen, die du morgens und abends öffnest, zum Beispiel WhatsApp. Dazu <b>Wird geöffnet</b> und{' '}
            <b>Sofort ausführen</b> wählen.
          </li>
          <li>
            Als Kurzbefehl <b>{KURZBEFEHL}</b> auswählen.
          </li>
        </ol>
        <p className="hinweis">
          Eine feste Uhrzeit klappt oft nicht: Bei gesperrtem iPhone gibt Apple die Health-Daten nicht heraus. Nodoka selbst
          steht nicht zur Auswahl, weil es eine Web-App ist. Fehlende Tage werden bei der nächsten Übertragung bis vorgestern
          nachgeholt.
        </p>
      </section>
    </>
  )
}

function Android({ code }: { code: string }) {
  return (
    <section className="karte">
      <h3>Einrichten</h3>
      <p className="hinweis">
        Android sammelt Schritte in „Health Connect“. Weitergeben kann sie die App „HC Webhook“ (quelloffen, von einem
        anderen Entwickler, ab Android 12).
      </p>
      <ol className="anleitung">
        <li>
          <a href="https://play.google.com/store/apps/details?id=com.hcwebhook.app" target="_blank" rel="noreferrer">
            HC Webhook im Play Store
          </a>{' '}
          installieren und nur den Zugriff auf <b>Schritte</b> erlauben.
        </li>
        <li>
          Bei den Datentypen nur <b>Schritte</b> einschalten und die Auflösung auf <b>Täglich</b> stellen.
        </li>
        <li>
          Diese Webhook-Adresse hinzufügen, Format JSON:
          <Kopierfeld name="URL" wert={ADRESSE_ANDROID} />
        </li>
        <li>
          Für die Adresse zwei Kopfzeilen (Header) hinzufügen:
          <Kopierfeld name="Schlüssel 1" wert="apikey" />
          <Kopierfeld name="Wert 1" wert={API_SCHLUESSEL} />
          <Kopierfeld name="Schlüssel 2" wert="x-nodoka-code" />
          <Kopierfeld name="Wert 2" wert={code} />
        </li>
        <li>Als Intervall 60 Minuten einstellen, speichern und einmal von Hand synchronisieren.</li>
      </ol>
      <p className="hinweis">
        Fehlen in Health Connect Schritte, muss deine Schritte-App (zum Beispiel Samsung Health oder Google Fit) dort erst
        freigeschaltet werden.
      </p>
    </section>
  )
}

export function SchritteSeite(props: { onZurueck: () => void }) {
  const hatSchritte = Object.keys(useDaten().schritte).length > 0
  /** undefined = wird noch geladen */
  const [v, setV] = useState<Verbindung | null | undefined>(undefined)
  const [fehler, setFehler] = useState('')
  const [warte, setWarte] = useState(false)
  const [handy, setHandy] = useState<'iphone' | 'android'>(/android/i.test(navigator.userAgent) ? 'android' : 'iphone')

  const laden = useCallback(async () => {
    const r = await verbindungHolen()
    if (!r.ok) return setFehler(r.fehler)
    setFehler('')
    setV(r.wert)
    if (r.wert?.zuletzt) void abgleichen()
  }, [])

  // Auch beim Zurückkommen aus „Kurzbefehle“ nachsehen, ob etwas angekommen ist
  useEffect(() => {
    const nachsehen = () => {
      if (document.visibilityState === 'visible') void laden()
    }
    nachsehen()
    document.addEventListener('visibilitychange', nachsehen)
    return () => document.removeEventListener('visibilitychange', nachsehen)
  }, [laden])

  const einrichten = async () => {
    setWarte(true)
    const r = await verbinden()
    setWarte(false)
    if (!r.ok) return setFehler(r.fehler)
    setFehler('')
    setV(r.wert)
  }

  const beenden = async () => {
    if (!confirm('Verbindung trennen? Dein Handy kann dann keine Schritte mehr schicken. Bisherige Schritte bleiben.')) return
    setWarte(true)
    const r = await trennen()
    setWarte(false)
    if (!r.ok) return setFehler(r.fehler)
    setFehler('')
    setV(null)
  }

  return (
    <Blatt titel="Schritte vom Handy" onZurueck={props.onZurueck}>
      {fehler && <p className="fehler">{fehler}</p>}
      {v === undefined && !fehler && <p className="hinweis mitte">Lädt …</p>}

      {v === null && (
        <section className="karte">
          <p>
            Dein Handy kann deine täglichen Schritte an Nodoka schicken. Du siehst sie dann im Tagebuch und im Verlauf.
          </p>
          <p className="hinweis">
            Eine Web-App darf Apple Health und Health Connect nicht selbst lesen. Deshalb richtest du einmal auf dem Handy ein,
            dass es die Schritte schickt. Übertragen wird nur die Schrittzahl pro Tag.
          </p>
          <button className="knopf zweit" disabled={warte} onClick={einrichten}>
            Einrichten
          </button>
        </section>
      )}

      {v && (
        <>
          <section className="karte">
            <h3>Letzte Übertragung</h3>
            {v.zuletzt ? (
              <p className={v.ok ? 'hinweis kasten' : 'fehler'}>
                {new Date(v.zuletzt).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })}: {v.meldung}
              </p>
            ) : (
              <p className="hinweis">Noch keine. Richte dein Handy mit der Anleitung unten ein.</p>
            )}
            <button className="text-knopf" onClick={() => void laden()}>
              Neu nachsehen
            </button>
          </section>
          <div className="umschalter">
            <button className={handy === 'iphone' ? 'an' : ''} onClick={() => setHandy('iphone')}>
              iPhone
            </button>
            <button className={handy === 'android' ? 'an' : ''} onClick={() => setHandy('android')}>
              Android
            </button>
          </div>
          {handy === 'iphone' ? <Iphone code={v.code} /> : <Android code={v.code} />}
        </>
      )}

      <section className="karte">
        <h3>Schritte und Tagesziel</h3>
        <p className="hinweis">
          Schritte ändern dein Tagesziel nicht. Dein Alltag steckt schon im Bedarf, sonst würde er doppelt zählen. Läufe und
          längere Spaziergänge trägst du wie bisher unter „Sport“ ein.
        </p>
      </section>

      {v && (
        <>
          <button
            className="knopf zweit"
            disabled={warte}
            onClick={() => {
              if (confirm('Neuen Code erzeugen? Der alte gilt dann nicht mehr und muss auf dem Handy ersetzt werden.')) void einrichten()
            }}
          >
            Neuen Code erzeugen
          </button>
          <button className="knopf gefahr" disabled={warte} onClick={beenden}>
            Verbindung trennen
          </button>
        </>
      )}
      {hatSchritte && (
        <button
          className="knopf gefahr"
          onClick={() => {
            if (confirm('Alle übertragenen Schritte löschen?')) schritteLoeschen()
          }}
        >
          Alle Schritte löschen
        </button>
      )}
    </Blatt>
  )
}
