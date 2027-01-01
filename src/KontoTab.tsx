import { useEffect, useState } from 'react'
import { Bedarf } from './Bedarf'
import { Blatt } from './Blatt'
import { Einrichtung, EinrichtungKarte, type Umfang } from './Einrichtung'
import { EigeneLebensmittel } from './EigeneLebensmittel'
import { Freunde } from './Freunde'
import { useUngelesen } from './freunde'
import { vorschlaegeAnzahl } from './gemeinsam'
import { KontoVerwalten, syncText } from './Konto'
import { Meldungen, ProblemMelden } from './Melden'
import { meldungenAnzahl } from './meldungen'
import { gesundheitSichtbar } from './naehrstoffe'
import { PRODUKTE_STAND } from './produkte'
import { SchritteSeite } from './SchritteSeite'
import { gesundheitSetzen, holeDaten, useDaten, zielSetzen } from './store'
import { useSync } from './sync'
import { fmt, heute, tagVerschieben, zahl } from './util'
import { Vorschlaege } from './Vorschlaege'
import { ZielAbschnittBearbeiten, ZielAbschnitteKarte } from './ZielAbschnitte'
import { abschnitte, tagKurz, zielAm, type ZielAbschnitt } from './zielzeit'

type Seite =
  | 'einrichtung' | 'freunde' | 'bedarf' | 'schritte' | 'lebensmittel' | 'teilen' | 'konto' | 'pruefen' | 'info'
  | 'melden' | 'meldungen'

/** Reiter „Konto": Menü mit Unterseiten. Ohne eingerichteten Server fehlen die Konto-Funktionen. */
export function KontoTab(props: { onGesundheit: () => void; runde: number }) {
  const sync = useSync()
  const daten = useDaten()
  const ungelesen = useUngelesen()
  const [seite, setSeite] = useState<Seite | null>(null)
  /** Offene Vorschläge; null = kein Verwalter */
  const [offen, setOffen] = useState<number | null>(null)
  /** Offene Meldungen aus „Problem/Idee melden“; null = kein Verwalter */
  const [gemeldet, setGemeldet] = useState<number | null>(null)

  useEffect(() => {
    if (!sync.konto || seite) return
    let aktiv = true
    void vorschlaegeAnzahl().then((n) => aktiv && setOffen(n))
    void meldungenAnzahl().then((n) => aktiv && setGemeldet(n))
    return () => {
      aktiv = false
    }
  }, [sync.konto, seite, props.runde])

  const zurueck = () => setSeite(null)
  if (seite === 'freunde') return <Freunde onZurueck={zurueck} />
  if (seite === 'einrichtung') return <Einrichtung umfang="alles" onZurueck={zurueck} onGesundheit={props.onGesundheit} />
  if (seite === 'bedarf') return <BedarfSeite onZurueck={zurueck} />
  if (seite === 'schritte') return <SchritteSeite onZurueck={zurueck} />
  if (seite === 'lebensmittel') return <EigeneLebensmittel onZurueck={zurueck} />
  if (seite === 'teilen') return <Weitergeben onZurueck={zurueck} />
  if (seite === 'pruefen') return <Vorschlaege onZurueck={zurueck} />
  if (seite === 'melden') return <ProblemMelden onZurueck={zurueck} />
  if (seite === 'meldungen') return <Meldungen onZurueck={zurueck} />
  if (seite === 'info') return <Info onZurueck={zurueck} />
  if (seite === 'konto') return <KontoVerwalten onZurueck={zurueck} />

  return (
    <div className="seite">
      <h1>Konto</h1>
      <EinrichtungKarte einstellungen={daten.einstellungen} onClick={() => setSeite('einrichtung')} />
      {sync.konto && (
        <section className="karte">
          <b className="konto-name">{sync.konto}</b>
          <p className="hinweis">{syncText(sync)}</p>
        </section>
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
          info={`Aktuelles Ziel: ${fmt(zielAm(daten, heute()), 0)} kcal`}
          onClick={() => setSeite('bedarf')}
        />
        {sync.konto && (
          <MenueZeile
            bild="⇅"
            name="Schritte vom Handy"
            info="Aus Apple Health oder Health Connect übertragen"
            onClick={() => setSeite('schritte')}
          />
        )}
        <MenueZeile
          bild="☰"
          name="Eigene Lebensmittel"
          info="Selbst anlegen, ändern oder löschen"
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
        {sync.konto && gemeldet !== null && (
          <MenueZeile
            bild="✉"
            name="Meldungen"
            info="Fehler und Hinweise von Nutzern"
            zahl={gemeldet}
            onClick={() => setSeite('meldungen')}
          />
        )}
      </div>

      <div className="liste">
        <MenueZeile bild="↗" name="App weitergeben" info="Link teilen" onClick={() => setSeite('teilen')} />
        {sync.konto && (
          <MenueZeile
            bild="⚑"
            name="Problem/Idee melden"
            info="Hilf mit, die App besser zu machen"
            onClick={() => setSeite('melden')}
          />
        )}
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
  const [zielText, setZielText] = useState(String(zielAm(daten, heute())))
  const [meldung, setMeldung] = useState('')
  const [abschnitt, setAbschnitt] = useState<ZielAbschnitt | 'neu' | null>(null)
  const [gefuehrt, setGefuehrt] = useState<Umfang | null>(null)

  const zielSpeichern = (n: number, plan?: number) => {
    if (!(n >= 500 && n <= 10000)) return setMeldung('Das Ziel sollte zwischen 500 und 10 000 kcal liegen.')
    zielSetzen(Math.round(n), plan)
    setZielText(String(Math.round(n)))
    const naechster = abschnitte(holeDaten()).find((x) => x.ab > heute())
    setMeldung(
      `Gespeichert. Das Ziel gilt ab heute${naechster ? ` bis ${tagKurz(tagVerschieben(naechster.ab, -1))}` : ''}, frühere Tage bleiben, wie sie waren.`,
    )
  }

  // Durchschnitt der letzten 7 Tage mit Einträgen
  const h = heute()
  const tage = Array.from({ length: 7 }, (_, i) => tagVerschieben(h, -i))
    .map((d) => daten.eintraege.reduce((s, e) => (e.datum === d ? s + e.kcal : s), 0))
    .filter((k) => k > 0)
  const schnitt = tage.length ? tage.reduce((s, k) => s + k, 0) / tage.length : null

  if (abschnitt)
    return (
      <ZielAbschnittBearbeiten
        alt={abschnitt === 'neu' ? undefined : abschnitt}
        onZurueck={() => {
          setAbschnitt(null)
          setMeldung('')
          setZielText(String(zielAm(holeDaten(), heute())))
        }}
      />
    )

  if (gefuehrt)
    return (
      <Einrichtung
        umfang={gefuehrt}
        onZurueck={() => {
          setGefuehrt(null)
          setZielText(String(zielAm(holeDaten(), heute())))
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
      <ZielAbschnitteKarte onBearbeiten={(a) => setAbschnitt(a ?? 'neu')} />
      <button className="knopf zweit" onClick={() => setGefuehrt('bedarf')}>
        Schritt für Schritt ausrechnen
      </button>
      <Bedarf onZiel={zielSpeichern} />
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
          Schick den Link weiter. Wer ihn öffnet, kann sich ein eigenes Konto mit eigenem Tagebuch erstellen. Eure Daten
          bleiben getrennt. Im Browser-Menü lässt sie sich mit „Zum Startbildschirm hinzufügen" wie eine App ablegen.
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
