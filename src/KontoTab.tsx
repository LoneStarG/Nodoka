import { useEffect, useRef, useState } from 'react'
import { Bedarf } from './Bedarf'
import { Blatt } from './Blatt'
import { Einrichtung, EinrichtungKarte, type Umfang } from './Einrichtung'
import { EigeneLebensmittel } from './EigeneLebensmittel'
import { Freunde } from './Freunde'
import { useUngelesen } from './freunde'
import { vorschlaegeAnzahl } from './gemeinsam'
import { Anmelden, KontoVerwalten, syncText } from './Konto'
import { gesundheitSichtbar } from './naehrstoffe'
import { PRODUKTE_STAND } from './produkte'
import { exportText, gesundheitSetzen, importText, useDaten, zielSetzen } from './store'
import { backendAktiv, useSync } from './sync'
import { dateiSpeichern, fmt, heute, tagVerschieben, zahl } from './util'
import { Vorschlaege } from './Vorschlaege'

type Seite = 'einrichtung' | 'freunde' | 'bedarf' | 'lebensmittel' | 'sicherung' | 'teilen' | 'konto' | 'pruefen' | 'info'

/** Diese Unterseiten gibt es nur mit angemeldetem Konto */
const NUR_MIT_KONTO: Seite[] = ['freunde', 'konto', 'pruefen']

/** Reiter „Konto": erst anmelden, danach ein Menü mit Unterseiten */
export function KontoTab(props: { onGesundheit: () => void }) {
  const sync = useSync()
  const daten = useDaten()
  const ungelesen = useUngelesen()
  const [gewaehlt, setSeite] = useState<Seite | null>(null)
  const [ohneKonto, setOhneKonto] = useState(false)
  const [abgemeldet, setAbgemeldet] = useState('')
  /** Offene Vorschläge; null = kein Verwalter */
  const [offen, setOffen] = useState<number | null>(null)

  const seite = !sync.konto && gewaehlt && NUR_MIT_KONTO.includes(gewaehlt) ? null : gewaehlt

  useEffect(() => {
    if (!sync.konto || seite) return
    let aktiv = true
    void vorschlaegeAnzahl().then((n) => aktiv && setOffen(n))
    return () => {
      aktiv = false
    }
  }, [sync.konto, seite])

  const zurueck = () => setSeite(null)
  if (seite === 'freunde') return <Freunde onZurueck={zurueck} />
  if (seite === 'einrichtung') return <Einrichtung umfang="alles" onZurueck={zurueck} onGesundheit={props.onGesundheit} />
  if (seite === 'bedarf') return <BedarfSeite onZurueck={zurueck} />
  if (seite === 'lebensmittel') return <EigeneLebensmittel onZurueck={zurueck} />
  if (seite === 'sicherung') return <Sicherung onZurueck={zurueck} />
  if (seite === 'teilen') return <Weitergeben onZurueck={zurueck} />
  if (seite === 'pruefen') return <Vorschlaege onZurueck={zurueck} />
  if (seite === 'info') return <Info onZurueck={zurueck} />
  if (seite === 'konto')
    return (
      <KontoVerwalten
        onZurueck={zurueck}
        onWeg={(text) => {
          setSeite(null)
          setOhneKonto(false)
          setAbgemeldet(text)
        }}
      />
    )

  if (backendAktiv && sync.startet)
    return (
      <div className="seite">
        <h1>Konto</h1>
        <p className="hinweis mitte">Lädt …</p>
      </div>
    )

  if (backendAktiv && !sync.konto && !ohneKonto)
    return (
      <div className="seite">
        <h1>Konto</h1>
        <div className="app-marke">
          <img src="./nodoka-192.png" alt="" width="64" height="64" />
          <div>
            <b>Nodoka</b>
            <span>Dein Kalorienzähler</span>
          </div>
        </div>
        {abgemeldet && <p className="hinweis kasten">{abgemeldet}</p>}
        <Anmelden />
        <button className="text-knopf mittig" onClick={() => setOhneKonto(true)}>
          Einstellungen ohne Konto öffnen
        </button>
      </div>
    )

  return (
    <div className="seite">
      <h1>Konto</h1>
      <EinrichtungKarte einstellungen={daten.einstellungen} onClick={() => setSeite('einrichtung')} />
      {sync.konto ? (
        <section className="karte">
          <b className="konto-name">{sync.konto}</b>
          <p className="hinweis">{syncText(sync)}</p>
        </section>
      ) : (
        backendAktiv && (
          <button className="knopf zweit" onClick={() => setOhneKonto(false)}>
            Anmelden oder Konto erstellen
          </button>
        )
      )}

      <div className="liste">
        {sync.konto && (
          <MenueZeile
            bild="☺"
            name="Freunde & Mitteilungen"
            info="Freunde hinzufügen, Rezepte schicken, Freigaben"
            zahl={ungelesen}
            onClick={() => setSeite('freunde')}
          />
        )}
        <MenueZeile
          bild="◎"
          name="Bedarf & Tagesziel"
          info={`Aktuelles Ziel: ${fmt(daten.einstellungen.ziel, 0)} kcal`}
          onClick={() => setSeite('bedarf')}
        />
        <MenueZeile
          bild="☰"
          name="Eigene Lebensmittel"
          info="Anlegen, ändern und auf dem Handy sichern"
          onClick={() => setSeite('lebensmittel')}
        />
        {sync.konto && offen !== null && (
          <MenueZeile
            bild="✓"
            name="Neue Lebensmittel prüfen"
            info="Was andere hinzugefügt haben und in der Datenbank fehlt"
            zahl={offen}
            onClick={() => setSeite('pruefen')}
          />
        )}
      </div>

      <div className="liste">
        <MenueZeile bild="⤓" name="Sicherung" info="Alle Daten als Datei speichern oder einspielen" onClick={() => setSeite('sicherung')} />
        <MenueZeile bild="↗" name="App weitergeben" info="Link teilen" onClick={() => setSeite('teilen')} />
        {sync.konto && (
          <MenueZeile bild="⚙" name="Konto verwalten" info="Abgleichen, abmelden, Konto löschen" onClick={() => setSeite('konto')} />
        )}
        {daten.einstellungen.gesundheit?.eingerichtet && !gesundheitSichtbar(daten.einstellungen.gesundheit) && (
          <MenueZeile
            bild="♡"
            name="Gesundheits-Tab einblenden"
            info="Wochenbericht zu Vitaminen und Mineralstoffen"
            onClick={() => gesundheitSetzen({ ...daten.einstellungen.gesundheit, aus: false })}
          />
        )}
        <MenueZeile bild="ℹ" name="Quellen" info="Woher die Nährwerte und Formeln stammen" onClick={() => setSeite('info')} />
      </div>
    </div>
  )
}

function MenueZeile(props: { bild: string; name: string; info: string; zahl?: number; onClick: () => void }) {
  const n = props.zahl ?? 0
  return (
    <button className="zeile menue-zeile" onClick={props.onClick}>
      <span className="menue-bild" aria-hidden="true">
        {props.bild}
      </span>
      <span className="menue-text">
        <span className="zeile-name">{props.name}</span>
        <span className="zeile-info">{props.info}</span>
      </span>
      {n > 0 && <span className="neu-zahl">{n > 99 ? '99+' : n}</span>}
      <span className="menue-pfeil" aria-hidden="true">
        ›
      </span>
    </button>
  )
}

function BedarfSeite(props: { onZurueck: () => void }) {
  const daten = useDaten()
  const [zielText, setZielText] = useState(String(daten.einstellungen.ziel))
  const [meldung, setMeldung] = useState('')
  const [gefuehrt, setGefuehrt] = useState<Umfang | null>(null)

  const zielSpeichern = (n: number) => {
    if (!(n >= 500 && n <= 10000)) return setMeldung('Das Ziel sollte zwischen 500 und 10 000 kcal liegen.')
    zielSetzen(Math.round(n))
    setZielText(String(Math.round(n)))
    setMeldung('Tagesziel gespeichert.')
  }

  // Durchschnitt der letzten 7 Tage mit Einträgen
  const h = heute()
  const tage = Array.from({ length: 7 }, (_, i) => tagVerschieben(h, -i))
    .map((d) => daten.eintraege.reduce((s, e) => (e.datum === d ? s + e.kcal : s), 0))
    .filter((k) => k > 0)
  const schnitt = tage.length ? tage.reduce((s, k) => s + k, 0) / tage.length : null

  if (gefuehrt)
    return (
      <Einrichtung
        umfang={gefuehrt}
        onZurueck={() => {
          setGefuehrt(null)
          setZielText(String(daten.einstellungen.ziel))
        }}
      />
    )

  return (
    <Blatt titel="Bedarf & Tagesziel" onZurueck={props.onZurueck}>
      <section className="karte">
        <h3>Tagesziel</h3>
        <div className="reihe">
          <input inputMode="numeric" value={zielText} onChange={(e) => setZielText(e.target.value)} aria-label="Tagesziel in kcal" />
          <button className="knopf" onClick={() => zielSpeichern(zahl(zielText))}>
            Speichern
          </button>
        </div>
        {meldung && <p className="hinweis kasten">{meldung}</p>}
        {schnitt !== null && (
          <p className="hinweis">
            Durchschnitt der letzten 7 Tage (nur Tage mit Einträgen): <b>{fmt(schnitt, 0)} kcal</b>
          </p>
        )}
      </section>
      <button className="knopf zweit" onClick={() => setGefuehrt('bedarf')}>
        Schritt für Schritt ausrechnen
      </button>
      <Bedarf onZiel={zielSpeichern} />
    </Blatt>
  )
}

function Sicherung(props: { onZurueck: () => void }) {
  const konto = useSync().konto
  const [meldung, setMeldung] = useState('')
  const datei = useRef<HTMLInputElement>(null)

  const importieren = async (f: File) => {
    const text = await f.text()
    if (!confirm('Alle Daten auf diesem Gerät durch die Sicherung ersetzen?')) return
    setMeldung(importText(text) ? 'Sicherung wurde eingespielt.' : 'Diese Datei ist keine gültige Gesamt-Sicherung.')
  }

  return (
    <Blatt titel="Sicherung" onZurueck={props.onZurueck}>
      {meldung && <p className="hinweis kasten">{meldung}</p>}
      <section className="karte">
        {konto ? (
          <p className="hinweis">
            Deine Daten liegen schon in deinem Konto, du brauchst also normalerweise keine Sicherung. Wenn du magst, kannst
            du trotzdem alles als Datei herunterladen. Beim Einspielen werden die Daten im Konto mit ersetzt.
          </p>
        ) : (
          <p className="hinweis">
            Ohne Konto liegt alles nur auf diesem Gerät. Wenn du das Handy wechselst oder die Browserdaten löschst, sind die
            Daten weg: Lade deshalb ab und zu eine Sicherung herunter oder erstelle ein Konto.
          </p>
        )}
        <button
          className="knopf zweit"
          onClick={() => {
            dateiSpeichern(`nodoka-sicherung-${heute()}.json`, exportText())
            setMeldung('Sicherung wurde heruntergeladen.')
          }}
        >
          Sicherung herunterladen
        </button>
        <button className="knopf zweit" onClick={() => datei.current?.click()}>
          Sicherung einspielen
        </button>
        <input
          ref={datei}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void importieren(f)
            e.target.value = ''
          }}
        />
      </section>
      <p className="hinweis">Nur deine selbst angelegten Lebensmittel sicherst du unter „Eigene Lebensmittel“.</p>
    </Blatt>
  )
}

function Weitergeben(props: { onZurueck: () => void }) {
  const [meldung, setMeldung] = useState('')
  const teilen = async () => {
    const url = location.href.split('#')[0]
    try {
      if (navigator.share) await navigator.share({ title: 'Nodoka', url })
      else {
        await navigator.clipboard.writeText(url)
        setMeldung('Link wurde kopiert.')
      }
    } catch {
      // abgebrochen
    }
  }
  return (
    <Blatt titel="App weitergeben" onZurueck={props.onZurueck}>
      <section className="karte">
        <p className="hinweis">
          Schick den Link weiter. Wer ihn öffnet, bekommt die App mit einem eigenen, leeren Tagebuch – eure Daten bleiben
          getrennt. Im Browser-Menü lässt sie sich mit „Zum Startbildschirm hinzufügen" wie eine App ablegen.
        </p>
        <button className="knopf zweit" onClick={teilen}>
          Link teilen
        </button>
        {meldung && <p className="hinweis kasten">{meldung}</p>}
      </section>
    </Blatt>
  )
}

function Info(props: { onZurueck: () => void }) {
  return (
    <Blatt titel="Quellen" onZurueck={props.onZurueck}>
      <section className="karte">
        <h3>Produkte</h3>
        <p className="hinweis">
          Beim Scannen, in der Produktliste und bei der Online-Suche: Open Food Facts (openfoodfacts.org), Lizenz ODbL,
          Datenstand {PRODUKTE_STAND}.
        </p>
        <h3>Nährwertdatenbank</h3>
        <p className="hinweis">
          Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0, Lizenz CC BY 4.0, blsdb.de. Die Werte
          der eingebauten Gerichte-Liste sind Durchschnittswerte.
        </p>
        <h3>Bedarf und Sport</h3>
        <p className="hinweis">
          Formeln nach Mifflin-St Jeor, Harris-Benedict, Müller, Katch-McArdle, FAO/WHO/UNU 2004, ACSM, Keytel und dem
          Compendium of Physical Activities 2024 (Quellen beim Bedarfsrechner und beim Sport).
        </p>
      </section>
    </Blatt>
  )
}
