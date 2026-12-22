// „Was möchtest du erreichen?": Richtung, Tempo-Regler, eigene Werte, eigene Ziele, Einschätzung und Tipps
import { useState } from 'react'
import { Chips, Frage } from './Fragen'
import type { GesundheitsProfil } from './naehrstoffe'
import type { ProfilEntwurf } from './profil'
import { eigenesZielLoeschen, eigenesZielSpeichern, useDaten } from './store'
import { alsDatum, fmt, heute, neueId, tagVerschieben, zahl } from './util'
import {
  GRADE,
  MUSKELN,
  SPORT_TAGE,
  TEMPO_AB,
  TEMPO_ZU,
  bmi,
  einschaetzen,
  mindestGewicht,
  planAus,
  tippsFuer,
  vorschlag,
  wochenBis,
  zonen,
  type Person,
} from './ziel'

type Richtung = 'ab' | 'halten' | 'zu'
type E = { e: ProfilEntwurf }

const tempoText = (plan: number) => `${fmt(Math.abs(plan) / 1000, 2)} kg`

export function ZielFrage({ e, phase }: E & { phase?: GesundheitsProfil['phase'] }) {
  const { p } = e
  const person: Person = { p, kg: e.kg, alter: e.alter, phase }
  const richtung: Richtung = p.plan < 0 ? 'ab' : p.plan > 0 ? 'zu' : 'halten'

  const waehle = (r: Richtung) => {
    if (r === richtung) return
    e.aendern({ plan: r === 'ab' ? -500 : r === 'zu' ? 250 : 0 })
  }
  const setBetrag = (kcal: number) => e.aendern({ plan: richtung === 'ab' ? -kcal : kcal })

  return (
    <>
      <Frage
        titel="Was möchtest du erreichen?"
        kurz="Wähl die Richtung und trag dein Tempo ein. Du entscheidest, die App schätzt es für dich ein."
        info={
          <>
            <p>
              Ein Kilo Körpergewicht entspricht etwa 7000 kcal. 1 kg pro Woche sind also rund 1000 kcal am Tag weniger oder mehr. In
              der ersten Woche zeigt die Waage oft mehr an, weil sich auch der Wasserhaushalt ändert.
            </p>
            <p>
              Die Skala endet beim Zunehmen bei 1 kg pro Woche: So viel haben Menschen in einem Versuch mit rund 1500 kcal extra am
              Tag geschafft. Es kann sein, dass du dafür mehr essen musst, als hier steht.
            </p>
          </>
        }
      >
        <Chips
          wahl={[
            { wert: 'ab', name: 'Abnehmen' },
            { wert: 'halten', name: 'Halten' },
            { wert: 'zu', name: 'Zunehmen' },
          ]}
          aktuell={richtung}
          onWahl={waehle}
        />
        {richtung === 'halten' ? (
          <p className="hinweis">Du isst so viel, wie du verbrauchst.</p>
        ) : (
          <div className="reihe tempo-felder">
            <WertFeld
              name={richtung === 'ab' ? 'kg weniger pro Woche' : 'kg mehr pro Woche'}
              wert={Math.abs(p.plan) / 1000}
              stellen={2}
              onWert={(n) => setBetrag(planAus(n))}
            />
            <WertFeld
              name={richtung === 'ab' ? 'kcal weniger am Tag' : 'kcal mehr am Tag'}
              wert={Math.abs(p.plan)}
              stellen={0}
              onWert={(n) => setBetrag(Math.round(n))}
            />
          </div>
        )}
        <Skala person={person} />
      </Frage>
      <Einschaetzung e={e} person={person} />
      {richtung !== 'halten' && <Zielgewicht e={e} />}
      <EigeneZiele e={e} />
      {richtung !== 'halten' && <Tipps e={e} person={person} />}
    </>
  )
}

/** Nur Anzeige: Wo liegt das Tempo zwischen 2,5 kg Abnahme und 1 kg Zunahme, und was passt zu dieser Person? */
function Skala({ person }: { person: Person }) {
  const tempo = person.p.plan / 1000
  const x = (t: number) => ((Math.min(TEMPO_ZU, Math.max(-TEMPO_AB, t)) + TEMPO_AB) / (TEMPO_AB + TEMPO_ZU)) * 100
  const liste = zonen(person)
  const wort = tempo === 0 ? 'Gewicht halten' : `${tempoText(person.p.plan)} pro Woche ${tempo < 0 ? 'abnehmen' : 'zunehmen'}`
  return (
    <div className="skala" role="img" aria-label={`Skala von ${fmt(TEMPO_AB)} kg Abnahme bis ${fmt(TEMPO_ZU)} kg Zunahme pro Woche: ${wort}`}>
      <div className="skala-balken">
        {liste.map((z) => (
          <span key={z.von} className={`grad-${z.grad}`} style={{ left: `${x(z.von)}%`, width: `${x(z.bis) - x(z.von)}%` }} />
        ))}
        <i style={{ left: `${x(tempo)}%` }} />
      </div>
      <div className="skala-text">
        {[-2.5, -1.5, -0.5, 0, 1].map((t) => (
          <span key={t} style={{ left: `${x(t)}%` }}>
            {t > 0 ? '+' : t < 0 ? '−' : ''}
            {fmt(Math.abs(t), 1)}
            {t === 1 || t === -2.5 ? ' kg' : ''}
          </span>
        ))}
      </div>
      {liste.length > 0 && (
        <div className="skala-legende">
          {GRADE.map((g, i) => (
            <span key={g}>
              <i className={`grad-${i}`} />
              {g}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

const SATZ = [
  'passt gut zu deinem Körper.',
  'ist ehrgeizig, für deinen Körper aber gut machbar.',
  'ist für deinen Körper sehr fordernd.',
  'wird für deinen Körper kritisch.',
] as const

function Einschaetzung({ e, person }: E & { person: Person }) {
  const { p, b } = e
  const ab = p.plan < 0
  const s = einschaetzen(person, p.plan)
  const besser = s && s.grad >= 2 ? vorschlag(person, ab) : null
  return (
    <Frage
      titel="So passt das zu dir"
      kurz="Muskeln und Sport machen die Einschätzung genauer. Beides ist freiwillig."
      info={
        <>
          <p>
            Die App schaut auf dein ganzes Profil: Gewicht, Größe, Alter, Geschlecht, Körperfett, Muskeln, Sport und Alltag. Wer mehr
            Reserven hat, kann auch schneller abnehmen. Deshalb verschieben sich die Farben auf der Skala von Mensch zu Mensch.
          </p>
          <p>
            Die Grenzwerte stützen sich auf Leitlinien und Studien, das Zusammenrechnen ist unsere eigene Abschätzung. Sie ersetzt
            keine ärztliche Beratung.
          </p>
        </>
      }
    >
      <p className="tempo-frage">Wie viele Muskeln hast du?</p>
      <Chips wahl={MUSKELN} aktuell={p.muskeln ?? null} onWahl={(muskeln) => e.aendern({ muskeln })} />
      <p className="tempo-frage">Wie oft machst du Sport pro Woche?</p>
      <Chips wahl={SPORT_TAGE} aktuell={p.sportTage ?? null} onWahl={(sportTage) => e.aendern({ sportTage })} />
      {!b && <p className="hinweis">Mit Geburtsjahr, Größe und Gewicht erscheint hier die Einschätzung.</p>}
      {s && b && (
        <div className={`einschaetzung rand-${s.grad}`} aria-live="polite">
          <p>
            <b>
              {tempoText(p.plan)} pro Woche {ab ? 'abnehmen' : 'zunehmen'}
            </b>{' '}
            {SATZ[s.grad]}
          </p>
          <ul>
            {s.gruende.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
          {besser !== null && (
            <>
              <p>
                {besser > 0
                  ? `Unser Vorschlag für dich: bis ${fmt(besser, 2)} kg pro Woche.${b.brauchbar ? '' : ' Mehr Bewegung bringt dich zusätzlich voran.'}`
                  : 'Unser Vorschlag für dich: erst einmal dein Gewicht halten und in deiner Arztpraxis darüber sprechen.'}
              </p>
              <button className="knopf zweit" onClick={() => e.aendern({ plan: planAus(ab ? -besser : besser) })}>
                Vorschlag ausprobieren
              </button>
            </>
          )}
        </div>
      )}
      <p className="hinweis">
        Für alle gilt: Bist du unter 18, über 65, schwanger, stillst du oder hast du eine Krankheit, dann sprich dein Ziel am besten
        vorher ärztlich ab. Belastet dich das Thema Essen oder Gewicht, hol dir gern Unterstützung in deiner Arztpraxis.
      </p>
    </Frage>
  )
}

/** Zahlenfeld, das beim Tippen den Text behält und sonst den aktuellen Wert zeigt */
function WertFeld(props: { name: string; wert: number; stellen: number; onWert: (n: number) => void }) {
  const [text, setText] = useState<string | null>(null)
  return (
    <label className="feld">
      <span>{props.name}</span>
      <input
        inputMode="decimal"
        value={text ?? fmt(props.wert, props.stellen)}
        onChange={(x) => {
          setText(x.target.value)
          const neu = zahl(x.target.value)
          if (neu >= 10 ** -props.stellen && neu < 1e5) props.onWert(neu)
        }}
        onBlur={() => setText(null)}
      />
    </label>
  )
}

function Zielgewicht({ e }: E) {
  const { p, kg } = e
  const [text, setText] = useState<string | null>(null)
  const ziel = p.zielgewicht
  const unten = p.groesse > 0 ? mindestGewicht(p.groesse) : 0
  const passt = ziel !== undefined && kg > 0 && (p.plan < 0 ? ziel < kg : ziel > kg)
  const zuNiedrig = passt && p.plan < 0 && ziel < unten
  const wochen = passt && !zuNiedrig ? wochenBis(p, kg, ziel) : null

  let ergebnis = null
  if (ziel !== undefined && kg > 0) {
    if (!passt)
      ergebnis = `Dein Zielgewicht liegt ${p.plan < 0 ? 'nicht unter' : 'nicht über'} deinem jetzigen Gewicht (${fmt(kg, 2)} kg).`
    else if (zuNiedrig)
      ergebnis = `Damit wärst du im Untergewicht. Für deine Größe beginnt der gesunde Bereich bei etwa ${fmt(unten, 1)} kg (BMI 18,5).`
    else if (wochen === null) ergebnis = e.b ? 'Mit diesem Tempo lässt sich keine Dauer berechnen, weil kein Tagesziel übrig bleibt.' : null
    else {
      const tag = alsDatum(tagVerschieben(heute(), Math.round(wochen * 7)))
      const w = Math.max(1, Math.round(wochen))
      ergebnis = `Das schaffst du in etwa ${w} ${w === 1 ? 'Woche' : 'Wochen'}, also ungefähr im ${tag.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}.`
    }
  }

  return (
    <Frage
      titel="Dein Zielgewicht in kg"
      kurz="Freiwillig. Dann siehst du, wie lange es etwa dauert."
      info={
        <p>
          Mit dem Gewicht ändert sich auch dein Verbrauch, das ist in der Dauer schon berücksichtigt. Dein Tagesziel passt sich aber
          nicht von selbst an: Rechne es alle 4 bis 5 kg neu aus.
        </p>
      }
    >
      <input
        inputMode="decimal"
        value={text ?? (ziel ? fmt(ziel, 2) : '')}
        placeholder="z. B. 72,5"
        aria-label="Zielgewicht in kg"
        onChange={(x) => {
          setText(x.target.value)
          const n = zahl(x.target.value)
          e.aendern({ zielgewicht: n >= 25 && n <= 400 ? n : undefined })
        }}
        onBlur={() => setText(null)}
      />
      {ergebnis && <p className="hinweis">{ergebnis}</p>}
    </Frage>
  )
}

/** Eigene Ziele: aktuelle Auswahl unter einem Namen merken und später antippen */
function EigeneZiele({ e }: E) {
  const ziele = useDaten().einstellungen.ziele ?? []
  const [name, setName] = useState<string | null>(null)
  const { p } = e
  const sichern = () => {
    if (!name?.trim()) return
    eigenesZielSpeichern({
      id: neueId(),
      name: name.trim(),
      plan: p.plan,
      ...(p.plan && p.zielgewicht ? { zielgewicht: p.zielgewicht } : {}),
    })
    setName(null)
  }
  return (
    <Frage titel="Meine Ziele" kurz="Speichere deine Einstellung unter eigenem Namen, zum Beispiel „Sommerurlaub“.">
      {ziele.map((z) => {
        const an = z.plan === p.plan && (!z.plan || z.zielgewicht === p.zielgewicht)
        const info = [
          z.plan === 0 ? 'Gewicht halten' : `${tempoText(z.plan)} pro Woche ${z.plan < 0 ? 'abnehmen' : 'zunehmen'}`,
          ...(z.zielgewicht ? [`bis ${fmt(z.zielgewicht, 2)} kg`] : []),
        ].join(', ')
        return (
          <div className="eigenes-ziel" key={z.id}>
            <button
              className={an ? 'wahl-zeile an' : 'wahl-zeile'}
              aria-pressed={an}
              onClick={() => e.aendern({ plan: z.plan, zielgewicht: z.zielgewicht })}
            >
              <span className="wahl-text">
                <b>{z.name}</b>
                <small>{info}</small>
              </span>
            </button>
            <button
              className="ziel-weg"
              aria-label={`Ziel ${z.name} löschen`}
              onClick={() => confirm(`Ziel „${z.name}“ löschen?`) && eigenesZielLoeschen(z.id)}
            >
              ×
            </button>
          </div>
        )
      })}
      {name === null ? (
        <button className="chip neu" onClick={() => setName('')}>
          + Als eigenes Ziel speichern
        </button>
      ) : (
        <div className="reihe">
          <input
            autoFocus
            value={name}
            maxLength={40}
            placeholder="Name"
            aria-label="Name des Ziels"
            onChange={(x) => setName(x.target.value)}
            onKeyDown={(x) => x.key === 'Enter' && sichern()}
          />
          <button className="knopf" disabled={!name.trim()} onClick={sichern}>
            Speichern
          </button>
        </div>
      )}
    </Frage>
  )
}

/** Tempo-Tipps. Bei Untergewicht oder in der Schwangerschaft gibt es keine Tipps zum schnelleren Abnehmen. */
function Tipps({ e, person }: E & { person: Person }) {
  const { p, b, kg } = e
  const heikel = p.plan < 0 && (person.phase === 'schwanger' || (bmi(kg, p.groesse) ?? 99) < 18.5)
  if (!b?.brauchbar || heikel) return null
  return (
    <Frage titel="So klappt es am besten" kurz="Tipps, die zu deinem Tempo passen.">
      <ul className="ziel-tipps">
        {tippsFuer(p, kg, p.plan / 1000).map((t) => (
          <li key={t.titel}>
            <b>{t.titel}</b>
            {t.text}
          </li>
        ))}
      </ul>
    </Frage>
  )
}
