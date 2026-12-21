import { useRef, useState } from 'react'
import { KontoKarte } from './Konto'
import { exportText, importText, useDaten, zielSetzen } from './store'
import { useSync } from './sync'
import { fmt, heute, tagVerschieben, zahl } from './util'

const AKTIV = [
  { wert: 1.2, name: 'Kaum Bewegung (Bürojob)' },
  { wert: 1.375, name: 'Etwas aktiv (1–3× Sport pro Woche)' },
  { wert: 1.55, name: 'Aktiv (3–5× Sport pro Woche)' },
  { wert: 1.725, name: 'Sehr aktiv (täglich Sport / körperliche Arbeit)' },
]

export function Mehr() {
  const daten = useDaten()
  const [zielText, setZielText] = useState(String(daten.einstellungen.ziel))
  const [meldung, setMeldung] = useState('')
  const datei = useRef<HTMLInputElement>(null)
  const konto = useSync().konto

  // Bedarfsrechner (Angaben werden nicht gespeichert)
  const [geschlecht, setGeschlecht] = useState<'m' | 'w'>('m')
  const [alter, setAlter] = useState('')
  const [groesse, setGroesse] = useState('')
  const [gewicht, setGewicht] = useState('')
  const [aktiv, setAktiv] = useState(1.375)
  const [plan, setPlan] = useState(0)

  const a = zahl(alter)
  const g = zahl(groesse)
  const w = zahl(gewicht)
  const bedarf =
    a > 0 && g > 0 && w > 0
      ? Math.round(((10 * w + 6.25 * g - 5 * a + (geschlecht === 'm' ? 5 : -161)) * aktiv + plan) / 10) * 10
      : null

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

  return (
    <div className="seite">
      <h1>Mehr</h1>
      {meldung && <p className="hinweis kasten">{meldung}</p>}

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

      <section className="karte">
        <h3>Bedarf ausrechnen</h3>
        <p className="hinweis">Grobe Schätzung nach der Mifflin-St.-Jeor-Formel. Die Angaben werden nicht gespeichert.</p>
        <div className="umschalter">
          <button className={geschlecht === 'm' ? 'an' : ''} onClick={() => setGeschlecht('m')}>
            Mann
          </button>
          <button className={geschlecht === 'w' ? 'an' : ''} onClick={() => setGeschlecht('w')}>
            Frau
          </button>
        </div>
        <div className="reihe">
          <label className="feld">
            <span>Alter</span>
            <input inputMode="numeric" value={alter} onChange={(e) => setAlter(e.target.value)} />
          </label>
          <label className="feld">
            <span>Größe (cm)</span>
            <input inputMode="decimal" value={groesse} onChange={(e) => setGroesse(e.target.value)} />
          </label>
          <label className="feld">
            <span>Gewicht (kg)</span>
            <input inputMode="decimal" value={gewicht} onChange={(e) => setGewicht(e.target.value)} />
          </label>
        </div>
        <label className="feld">
          <span>Bewegung</span>
          <select value={aktiv} onChange={(e) => setAktiv(Number(e.target.value))}>
            {AKTIV.map((x) => (
              <option key={x.wert} value={x.wert}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        <label className="feld">
          <span>Ziel</span>
          <select value={plan} onChange={(e) => setPlan(Number(e.target.value))}>
            <option value={-500}>Abnehmen (−500 kcal)</option>
            <option value={-250}>Langsam abnehmen (−250 kcal)</option>
            <option value={0}>Gewicht halten</option>
            <option value={300}>Zunehmen (+300 kcal)</option>
          </select>
        </label>
        {bedarf !== null && (
          <div className="reihe">
            <p className="ergebnis">
              <b>{fmt(bedarf, 0)} kcal</b> pro Tag
            </p>
            <button className="knopf" onClick={() => zielSpeichern(bedarf)}>
              Als Ziel übernehmen
            </button>
          </div>
        )}
      </section>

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
        Produktdaten beim Scannen und bei der Online-Suche: Open Food Facts (openfoodfacts.org), Lizenz ODbL. Nährwertdatenbank: Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0,
        Lizenz CC BY 4.0, blsdb.de. Die Werte
        der eingebauten Gerichte-Liste sind Durchschnittswerte.
      </p>
    </div>
  )
}
