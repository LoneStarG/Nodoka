import { PRODUKTE_STAND } from './produkte'
import { useRef, useState } from 'react'
import { Bedarf } from './Bedarf'
import { Freunde, FreundeKarte } from './Freunde'
import { KontoKarte } from './Konto'
import { exportText, gesundheitSetzen, importText, useDaten, zielSetzen } from './store'
import { useSync } from './sync'
import { fmt, heute, tagVerschieben, zahl } from './util'

export function Mehr() {
  const daten = useDaten()
  const [zielText, setZielText] = useState(String(daten.einstellungen.ziel))
  const [meldung, setMeldung] = useState('')
  const datei = useRef<HTMLInputElement>(null)
  const konto = useSync().konto
  const [freundeOffen, setFreundeOffen] = useState(false)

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

  const exportieren = () => {
    const blob = new Blob([exportText()], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `kcal-tracker-sicherung-${h}.json`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
    setMeldung('Sicherung wurde heruntergeladen.')
  }

  const importieren = async (f: File) => {
    const text = await f.text()
    if (!confirm('Alle Daten auf diesem Gerät durch die Sicherung ersetzen?')) return
    if (importText(text)) {
      setMeldung('Sicherung wurde eingespielt.')
      setZielText(String(JSON.parse(text).einstellungen?.ziel ?? zielText))
    } else setMeldung('Diese Datei ist keine gültige Sicherung.')
  }

  const teilen = async () => {
    const url = location.href.split('#')[0]
    try {
      if (navigator.share) await navigator.share({ title: 'Kcal-Tracker', url })
      else {
        await navigator.clipboard.writeText(url)
        setMeldung('Link wurde kopiert.')
      }
    } catch {
      // abgebrochen
    }
  }

  if (freundeOffen) return <Freunde onZurueck={() => setFreundeOffen(false)} />

  return (
    <div className="seite">
      <h1>Mehr</h1>
      {meldung && <p className="hinweis kasten">{meldung}</p>}

      {konto && <FreundeKarte onOeffnen={() => setFreundeOffen(true)} />}

      {daten.einstellungen.gesundheit?.aus && (
        <section className="karte">
          <h3>Gesundheits-Tab</h3>
          <p className="hinweis">Der Tab mit dem Wochenbericht zu Vitaminen und Mineralstoffen ist ausgeblendet.</p>
          <button
            className="knopf zweit"
            onClick={() => gesundheitSetzen({ ...daten.einstellungen.gesundheit, aus: false })}
          >
            Wieder einblenden
          </button>
        </section>
      )}

      <section className="karte">
        <h3>Tagesziel</h3>
        <div className="reihe">
          <input inputMode="numeric" value={zielText} onChange={(e) => setZielText(e.target.value)} aria-label="Tagesziel in kcal" />
          <button className="knopf" onClick={() => zielSpeichern(zahl(zielText))}>
            Speichern
          </button>
        </div>
        {schnitt !== null && (
          <p className="hinweis">
            Durchschnitt der letzten 7 Tage (nur Tage mit Einträgen): <b>{fmt(schnitt, 0)} kcal</b>
          </p>
        )}
      </section>

      <Bedarf onZiel={zielSpeichern} />

      {!konto && <FreundeKarte onOeffnen={() => setFreundeOffen(true)} />}

      <KontoKarte />

      <section className="karte">
        <h3>Deine Daten</h3>
        {konto ? (
          <p className="hinweis">
            Deine Daten liegen auf diesem Gerät und in deinem Konto. Eine Sicherungsdatei kannst du zusätzlich herunterladen.
            Beim Einspielen werden die Daten im Konto mit ersetzt.
          </p>
        ) : (
        <p className="hinweis">
          Alles liegt nur auf diesem Gerät – ohne Konto. Jedes Handy hat dadurch sein eigenes Tagebuch. Wenn du das Handy
          wechselst oder die Browserdaten löschst, sind die Daten weg: Lade deshalb ab und zu eine Sicherung herunter.
        </p>
        )}
        <div className="reihe">
          <button className="knopf zweit" onClick={exportieren}>
            Sicherung herunterladen
          </button>
          <button className="knopf zweit" onClick={() => datei.current?.click()}>
            Sicherung einspielen
          </button>
        </div>
        <input
          ref={datei}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) importieren(f)
            e.target.value = ''
          }}
        />
      </section>

      <section className="karte">
        <h3>App weitergeben</h3>
        <p className="hinweis">
          Schick den Link weiter. Wer ihn öffnet, bekommt die App mit einem eigenen, leeren Tagebuch – eure Daten bleiben
          getrennt. Im Browser-Menü lässt sie sich mit „Zum Startbildschirm hinzufügen" wie eine App ablegen.
        </p>
        <button className="knopf zweit" onClick={teilen}>
          Link teilen
        </button>
      </section>

      <p className="fuss">
        Produktdaten beim Scannen, in der Produktliste und bei der Online-Suche: Open Food Facts (openfoodfacts.org), Lizenz ODbL, Datenstand {PRODUKTE_STAND}. Nährwertdatenbank: Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0,
        Lizenz CC BY 4.0, blsdb.de. Die Werte
        der eingebauten Gerichte-Liste sind Durchschnittswerte. Bedarf und Sport: Formeln nach Mifflin-St Jeor, Harris-Benedict,
        Müller, Katch-McArdle, FAO/WHO/UNU 2004, ACSM, Keytel und dem Compendium of Physical Activities 2024 (Quellen beim
        Bedarfsrechner und beim Sport).
      </p>
    </div>
  )
}
