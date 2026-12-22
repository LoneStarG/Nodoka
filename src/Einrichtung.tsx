// Geführte Einrichtung: Bedarf und Tagesziel, danach die erweiterten Gesundheitswerte.
import { useState, type ReactNode } from 'react'
import { Blatt } from './Blatt'
import {
  ArbeitstageFrage,
  ErnaehrungFrage,
  FormelFrage,
  Frage,
  GeschlechtFrage,
  JahrFrage,
  JodsalzFrage,
  KfaFrage,
  KoerperFrage,
  PhaseFrage,
  PraeparateFrage,
  RaucherFrage,
  Rechnung,
  RegelFrage,
  TagFrage,
  WahlZeile,
} from './Fragen'
import { ZielFrage } from './ZielFrage'
import { formelEmpfehlung, ruheStunden } from './energie'
import { gesundheitSichtbar, type GesundheitsProfil } from './naehrstoffe'
import { ARBEIT_VORLAGEN, FREI_VORLAGEN, useProfilEntwurf } from './profil'
import { gesundheitSetzen, holeDaten, useDaten, zielSetzen } from './store'
import type { Einstellungen } from './types'
import { fmt } from './util'
import { grenzen, zielFehler } from './ziel'

export type Umfang = 'alles' | 'bedarf' | 'gesundheit'

type Schritt =
  | 'start'
  | 'ueber'
  | 'koerper'
  | 'arbeit'
  | 'frei'
  | 'formel'
  | 'ziel'
  | 'ergebnis'
  | 'gesundheit'
  | 'frau'
  | 'ernaehrung'
  | 'praeparate'
  | 'fertig'

/** Hervorgehobener Einstieg ganz oben unter „Konto"; leuchtet, bis alles eingerichtet ist */
export function EinrichtungKarte(props: { einstellungen: Einstellungen; onClick: () => void }) {
  const { profil, gesundheit } = props.einstellungen
  const fertig = !!gesundheit?.eingerichtet || (gesundheitSichtbar(gesundheit) && !!profil)
  return (
    <button className={fertig ? 'einrichtung-karte' : 'einrichtung-karte offen'} onClick={props.onClick}>
      <span className="einrichtung-bild" aria-hidden="true">
        ♡
      </span>
      <span className="menue-text">
        {!fertig && <span className="einrichtung-marke">Noch einrichten</span>}
        <b>Erweiterte Gesundheitswerte</b>
        <small>
          {fertig
            ? 'Angaben zu Bedarf, Vitaminen und Mineralstoffen ändern'
            : 'Tagesziel ausrechnen und Vitamine im Blick behalten. Wir führen dich in wenigen Minuten durch.'}
        </small>
      </span>
      <span className="menue-pfeil" aria-hidden="true">
        ›
      </span>
    </button>
  )
}

export function Einrichtung(props: { umfang: Umfang; onZurueck: () => void; onGesundheit?: () => void }) {
  const { einstellungen } = useDaten()
  const gp = einstellungen.gesundheit ?? {}
  const e = useProfilEntwurf()
  const { p, b } = e
  const [umfang, setUmfang] = useState(props.umfang)
  const [schritt, setSchritt] = useState<Schritt>(props.umfang === 'alles' ? 'start' : 'ueber')
  const [fehler, setFehler] = useState('')
  const [geschlechtDa, setGeschlechtDa] = useState(!!(einstellungen.profil ?? gp).geschlecht)
  // Wer noch keine Formel gespeichert hat, bekommt die Empfehlung vorausgewählt
  const [formelOffen, setFormelOffen] = useState(!einstellungen.profil)
  const [mitGesundheit, setMitGesundheit] = useState<boolean | null>(
    gp.eingerichtet || gesundheitSichtbar(einstellungen.gesundheit) ? gesundheitSichtbar(einstellungen.gesundheit) : null,
  )
  const frau = p.geschlecht === 'w'

  /** Gesundheits-Angaben speichern, ohne den Tab dadurch schon einzublenden */
  const setze = (x: Partial<GesundheitsProfil>) => {
    const alt = holeDaten().einstellungen.gesundheit
    gesundheitSetzen({ ...alt, ...(gesundheitSichtbar(alt) ? {} : { aus: true }), ...x })
  }

  const schritte: Schritt[] = [
    ...(props.umfang === 'alles' ? (['start'] as const) : []),
    'ueber',
    ...(umfang !== 'gesundheit'
      ? ([
          'koerper',
          'arbeit',
          ...(p.arbeitstage < 7 ? (['frei'] as const) : []),
          'formel',
          'ziel',
          'ergebnis',
        ] as const)
      : []),
    ...(umfang === 'alles' ? (['gesundheit'] as const) : []),
    ...(umfang !== 'bedarf' && (umfang === 'gesundheit' || mitGesundheit !== false)
      ? ([...(frau ? (['frau'] as const) : []), 'ernaehrung', 'praeparate'] as const)
      : []),
    'fertig',
  ]
  const nr = schritte.indexOf(schritt)

  const gehe = (s: Schritt) => {
    setFehler('')
    setSchritt(s)
  }
  const zurueck = () => (nr > 0 ? gehe(schritte[nr - 1]) : props.onZurueck())

  const pruefen = (): string => {
    switch (schritt) {
      case 'ueber':
        if (!geschlechtDa) return 'Bitte wähle Frau oder Mann aus.'
        if (!(Number.isInteger(p.geburtsjahr) && e.alter >= 10 && e.alter <= 110)) return 'Bitte gib dein Geburtsjahr vierstellig ein.'
        return ''
      case 'koerper':
        if (!(p.groesse >= 100 && p.groesse <= 250)) return 'Bitte gib deine Größe in cm ein, zum Beispiel 175.'
        if (!(e.kg >= 25 && e.kg <= 400)) return 'Bitte gib dein Gewicht in kg ein.'
        return ''
      case 'arbeit':
        return p.arbeitstage > 0 && ruheStunden(p.arbeitstag) < 0 ? 'Ein Tag hat höchstens 24 Stunden.' : ''
      case 'frei':
        return ruheStunden(p.freitag) < 0 ? 'Ein Tag hat höchstens 24 Stunden.' : ''
      case 'ziel':
        return zielFehler(p.plan, grenzen(p, e.kg, e.alter, frau ? gp.phase : undefined))
      case 'gesundheit':
        return mitGesundheit === null ? 'Bitte wähle eine der beiden Möglichkeiten.' : ''
      default:
        return ''
    }
  }

  const abschliessen = (an: boolean) => setze({ eingerichtet: true, aus: !an })

  const weiter = () => {
    const f = pruefen()
    if (f) return setFehler(f)
    if (schritt === 'ueber') {
      // Ohne Bedarfsrechner stehen Geschlecht und Alter bei den Gesundheits-Angaben
      if (umfang === 'gesundheit') {
        if (einstellungen.profil) e.speichern()
        else setze({ geschlecht: p.geschlecht, geburtsjahr: p.geburtsjahr })
      }
      if (!frau && gp.phase) setze({ phase: undefined })
    }
    if (schritt === 'koerper' && formelOffen) e.aendern({ formel: formelEmpfehlung(p.geschlecht, p.kfa).formel })
    if (schritt === 'formel') setFormelOffen(false)
    if (schritt === 'gesundheit' && mitGesundheit === false) abschliessen(false)
    if (schritt === 'praeparate') abschliessen(true)
    gehe(schritte[nr + 1])
  }

  const zielMoeglich = !!b && b.ziel >= 500 && b.ziel <= 10000
  const ergebnis = (uebernehmen: boolean) => {
    if (!b) return
    e.speichern()
    if (uebernehmen) zielSetzen(b.ziel)
    gehe(schritte[nr + 1])
  }

  const inhalt: Record<Schritt, () => ReactNode> = {
    start: () => (
      <>
        <h2 className="schritt-titel">Willkommen bei der Einrichtung</h2>
        <p>
          Zuerst rechnen wir dein Tagesziel in kcal aus. Danach entscheidest du, ob die App auch Vitamine und Mineralstoffe
          auswerten soll.
        </p>
        <p className="hinweis">
          Bei jeder Frage steht kurz, wozu sie gut ist. Über das <span className="info-i klein">i</span> bekommst du eine
          ausführliche Erklärung. Du kannst später alles ändern.
        </p>
      </>
    ),
    ueber: () => (
      <>
        <GeschlechtFrage e={e} gewaehlt={geschlechtDa} onWahl={() => setGeschlechtDa(true)} />
        <JahrFrage e={e} />
      </>
    ),
    koerper: () => (
      <>
        <KoerperFrage e={e} />
        <KfaFrage e={e} />
      </>
    ),
    arbeit: () => (
      <>
        <ArbeitstageFrage e={e} />
        {p.arbeitstage > 0 && (
          <TagFrage
            titel="Wie sieht ein Arbeitstag aus?"
            vorlagen={ARBEIT_VORLAGEN}
            tag={p.arbeitstag}
            setTag={(t) => e.aendern({ arbeitstag: t })}
          />
        )}
      </>
    ),
    frei: () => (
      <TagFrage
        titel="Wie sieht ein freier Tag aus?"
        vorlagen={FREI_VORLAGEN}
        tag={p.freitag}
        setTag={(t) => e.aendern({ freitag: t })}
      />
    ),
    formel: () => <FormelFrage e={e} />,
    ziel: () => (
      <>
        {frau && (
          <PhaseFrage
            gp={gp}
            setze={(x) => {
              setze(x)
              if (x.phase && p.plan < 0) e.aendern({ plan: 0 })
            }}
          />
        )}
        <ZielFrage e={e} phase={frau ? gp.phase : undefined} />
      </>
    ),
    ergebnis: () =>
      b && (
        <Frage
          titel="Dein Ergebnis"
          kurz="So viel solltest du an einem Tag ohne Sport ungefähr essen."
          info={
            <p>
              Das ist eine Schätzung, die bei einzelnen Menschen oft 10 % danebenliegt. Beobachte 2–3 Wochen lang dein Gewicht im
              Verlauf und passe das Ziel dann an. Sport, den du im Tagebuch einträgst, erhöht das Ziel an dem Tag.
            </p>
          }
        >
          <p className="ergebnis-gross">
            <b>{fmt(b.ziel, 0)}</b> kcal pro Tag
          </p>
          <Rechnung e={e} />
          {!zielMoeglich && <p className="fehler">Dieser Wert ist nicht plausibel. Bitte prüfe deine Angaben.</p>}
        </Frage>
      ),
    gesundheit: () => (
      <Frage
        titel="Vitamine und Mineralstoffe auswerten?"
        kurz="Dafür gibt es einen eigenen Reiter mit einem Bericht im Wochenschnitt."
        info={
          <p>
            Die App schätzt aus deinem Tagebuch, wie gut du zum Beispiel mit Eisen, Calcium oder Ballaststoffen versorgt bist, und
            gibt Tipps für Lebensmittel. Das klappt am besten, wenn du an den meisten Tagen alles einträgst. Es ist keine
            medizinische Bewertung.
          </p>
        }
      >
        <WahlZeile
          name="Ja, einschalten"
          info="Noch ein paar kurze Fragen, dann erscheint der Reiter „Gesundheit“"
          an={mitGesundheit === true}
          onClick={() => setMitGesundheit(true)}
        />
        <WahlZeile
          name="Nein, nur Kalorien zählen"
          info="Du kannst es jederzeit unter „Konto“ einschalten"
          an={mitGesundheit === false}
          onClick={() => setMitGesundheit(false)}
        />
      </Frage>
    ),
    frau: () => (
      <>
        {umfang === 'gesundheit' && <PhaseFrage gp={gp} setze={setze} />}
        <RegelFrage gp={gp} setze={setze} />
      </>
    ),
    ernaehrung: () => (
      <>
        <RaucherFrage gp={gp} setze={setze} />
        <ErnaehrungFrage gp={gp} setze={setze} />
      </>
    ),
    praeparate: () => (
      <>
        <JodsalzFrage gp={gp} setze={setze} />
        <PraeparateFrage gp={gp} setze={setze} />
      </>
    ),
    fertig: () => (
      <>
        <h2 className="schritt-titel">Fertig eingerichtet</h2>
        <p>
          Dein Tagesziel: <b>{fmt(einstellungen.ziel, 0)} kcal</b>
        </p>
        {umfang !== 'bedarf' && (
          <p>
            {gesundheitSichtbar(einstellungen.gesundheit)
              ? 'Der Reiter „Gesundheit“ ist jetzt unten zu sehen. Der erste Bericht erscheint, sobald mindestens 4 Tage gut eingetragen sind.'
              : 'Der Reiter „Gesundheit“ bleibt ausgeblendet.'}
          </p>
        )}
        <p className="hinweis">Deine Angaben kannst du unter „Konto“ jederzeit ändern.</p>
      </>
    ),
  }

  const zumTab = props.onGesundheit && umfang !== 'bedarf' && gesundheitSichtbar(einstellungen.gesundheit)

  return (
    <Blatt
      key={schritt}
      titel={umfang === 'bedarf' ? 'Bedarf ausrechnen' : 'Erweiterte Gesundheitswerte'}
      onZurueck={schritt === 'fertig' ? props.onZurueck : zurueck}
      aktion={
        schritt !== 'fertig' && (
          <button className="text-knopf" onClick={props.onZurueck}>
            Schließen
          </button>
        )
      }
    >
      <div
        className="fortschritt"
        role="progressbar"
        aria-label="Fortschritt"
        aria-valuemin={1}
        aria-valuemax={schritte.length}
        aria-valuenow={nr + 1}
      >
        <span style={{ width: `${((nr + 1) / schritte.length) * 100}%` }} />
      </div>
      <section className="karte" onClick={() => setFehler('')}>
        {inhalt[schritt]()}
      </section>
      {fehler && (
        <p className="fehler" role="alert">
          {fehler}
        </p>
      )}
      {schritt === 'ergebnis' ? (
        <>
          <button className="knopf gross" disabled={!zielMoeglich} onClick={() => ergebnis(true)}>
            Als Tagesziel übernehmen
          </button>
          <button className="text-knopf mittig" onClick={() => ergebnis(false)}>
            Bisheriges Ziel behalten ({fmt(einstellungen.ziel, 0)} kcal)
          </button>
        </>
      ) : schritt === 'fertig' ? (
        <>
          {zumTab && (
            <button className="knopf gross" onClick={props.onGesundheit}>
              Zum Gesundheits-Reiter
            </button>
          )}
          <button className={zumTab ? 'text-knopf mittig' : 'knopf gross'} onClick={props.onZurueck}>
            Fertig
          </button>
        </>
      ) : (
        <>
          <button className="knopf gross" onClick={weiter}>
            {schritt === 'start' ? 'Los geht’s' : 'Weiter'}
          </button>
          {schritt === 'start' && (
            <button
              className="text-knopf mittig"
              onClick={() => {
                setUmfang('gesundheit')
                gehe('ueber')
              }}
            >
              Tagesziel überspringen, nur Vitamine einrichten
            </button>
          )}
        </>
      )}
    </Blatt>
  )
}
