// „Was möchtest du erreichen?": Richtung, Tempo-Regler, eigene Werte, eigene Ziele, Einschätzung und Tipps
import { useState } from 'react'
import { Begrenzt, Chips, Frage } from './Fragen'
import type { GesundheitsProfil } from './naehrstoffe'
import type { ProfilEntwurf } from './profil'
import { eigenesZielLoeschen, eigenesZielSpeichern, useDaten } from './store'
import { alsDatum, fmt, heute, neueId, tagVerschieben, zahl } from './util'
import {
  MUSKELN,
  SPORT_TAGE,
  STUFEN,
  TEMPO_SCHRITT,
  bmi,
  einschaetzen,
  grenzen,
  mindestGewicht,
  planAus,
  tippsFuer,
  wochenBis,
} from './ziel'

type Richtung = 'ab' | 'halten' | 'zu'
type E = { e: ProfilEntwurf }

const tempoText = (plan: number) => `${fmt(Math.abs(plan) / 1000, 2)} kg`

/** phase: schwanger oder stillend → Abnehmen ist gesperrt */
export function ZielFrage({ e, phase }: E & { phase?: GesundheitsProfil['phase'] }) {
  const { p } = e
  const g = grenzen(p, e.kg, e.alter, phase)
  const richtung: Richtung = p.plan < 0 ? 'ab' : p.plan > 0 ? 'zu' : 'halten'
  const max = richtung === 'ab' ? g.ab : g.zu

  const waehle = (r: Richtung) => {
    if (r === richtung) return
    e.aendern({ plan: r === 'ab' ? -500 : r === 'zu' ? 250 : 0 })
  }
  const setPlan = (betrag: number) => e.aendern({ plan: richtung === 'ab' ? -betrag : betrag })

  return (
    <>
      <Frage
        titel="Was möchtest du erreichen?"
        kurz="Wähl die Richtung und dein Tempo. Beides kannst du jederzeit ändern."
        info={
          <>
            <p>
              Ein Kilo Körpergewicht entspricht etwa 7000 kcal. 1 kg pro Woche sind also rund 1000 kcal am Tag weniger oder mehr. In
              der ersten Woche zeigt die Waage oft mehr an, weil sich auch der Wasserhaushalt ändert.
            </p>
            <p>
              Beim Abnehmen geht der Regler bis 2,5 kg pro Woche. Je schneller, desto wichtiger werden Eiweiß und Training. Beim
              Zunehmen endet er bei 1 kg pro Woche: So viel haben Menschen in einem Versuch mit rund 1500 kcal extra am Tag
              geschafft. Das ist sehr schnell, und es kann sein, dass du dafür mehr essen musst, als hier steht.
            </p>
          </>
        }
      >
        {g.grund === 'phase' && (
          <p className="hinweis kasten">
            In Schwangerschaft und Stillzeit solltest du nicht ohne ärztlichen Rat abnehmen, deshalb ist das gesperrt. Dein Bedarf
            ist jetzt eher höher, als der Rechner anzeigt. Besprich dein Ziel bitte ärztlich.
          </p>
        )}
        {g.grund === 'untergewicht' && (
          <p className="hinweis kasten">
            Bei deiner Größe ist dein Gewicht gerade niedrig (BMI {fmt(bmi(e.kg, p.groesse) ?? 0, 1)}). Abnehmen bietet die App
            deshalb nicht an. Beim Halten und Zunehmen unterstützt sie dich gern. Sprich am besten auch in deiner Arztpraxis
            darüber, vor allem wenn du ungewollt abgenommen hast, dich das Thema Essen belastet oder du lange sehr wenig gegessen
            hast. Dann sollte sich dein Körper langsam wieder ans Essen gewöhnen.
          </p>
        )}
        {g.grund === 'jung' && (
          <p className="hinweis kasten">
            Du wächst noch, deshalb geht der Regler hier bis 0,5 kg pro Woche. Besprich dein Ziel am besten in deiner Arztpraxis.
          </p>
        )}
        <Chips
          wahl={[
            { wert: 'ab', name: 'Abnehmen', gesperrt: g.ab === 0 },
            { wert: 'halten', name: 'Halten' },
            { wert: 'zu', name: 'Zunehmen' },
          ]}
          aktuell={richtung}
          onWahl={waehle}
        />
        {richtung === 'halten' ? (
          <p className="hinweis">Du isst so viel, wie du verbrauchst.</p>
        ) : (
          max > 0 && <Regler betrag={Math.abs(p.plan)} max={planAus(max)} ab={richtung === 'ab'} onBetrag={setPlan} />
        )}
        {richtung !== 'halten' && e.b?.begrenzt && <Begrenzt b={e.b} />}
      </Frage>
      {richtung !== 'halten' && max > 0 && <Zielgewicht e={e} />}
      <EigeneZiele e={e} abGesperrt={g.ab === 0} maxAb={planAus(g.ab)} maxZu={planAus(g.zu)} />
      {richtung !== 'halten' && max > 0 && <Schwere e={e} />}
    </>
  )
}

/** Tempo per Regler, in kleinen Schritten oder als eigener Wert. betrag in kcal pro Tag */
function Regler(props: { betrag: number; max: number; ab: boolean; onBetrag: (kcal: number) => void }) {
  const { betrag, max, ab } = props
  const schritt = planAus(TEMPO_SCHRITT)
  const setze = (n: number) => props.onBetrag(Math.min(max, Math.max(schritt, n)))
  const wort = ab ? 'Abnahme' : 'Zunahme'
  return (
    <div className="tempo">
      <p className="tempo-wert" aria-live="polite">
        <b>{tempoText(betrag)}</b> pro Woche
        <small>
          {ab ? '−' : '+'}
          {fmt(betrag, 0)} kcal am Tag
        </small>
      </p>
      <div className="tempo-regler">
        <button onClick={() => setze(Math.ceil(betrag / schritt - 1) * schritt)} aria-label="Etwas langsamer">
          −
        </button>
        <input
          type="range"
          min={schritt}
          max={max}
          step={schritt}
          value={betrag}
          onChange={(x) => setze(Number(x.target.value))}
          aria-label={`${wort} pro Woche`}
          aria-valuetext={`${tempoText(betrag)} pro Woche`}
        />
        <button onClick={() => setze(Math.floor(betrag / schritt + 1) * schritt)} aria-label="Etwas schneller">
          +
        </button>
      </div>
      <div className="tempo-skala" aria-hidden="true">
        <span>{tempoText(schritt)}</span>
        <span>{tempoText(max)}</span>
      </div>
      <div className="reihe">
        <WertFeld name="kg pro Woche" wert={betrag / 1000} max={max / 1000} stellen={2} onWert={(n) => props.onBetrag(planAus(n))} />
        <WertFeld
          name={ab ? 'kcal weniger am Tag' : 'kcal mehr am Tag'}
          wert={betrag}
          max={max}
          stellen={0}
          onWert={(n) => props.onBetrag(Math.round(n))}
        />
      </div>
    </div>
  )
}

/** Zahlenfeld, das beim Tippen den Text behält und sonst den aktuellen Wert zeigt */
function WertFeld(props: { name: string; wert: number; max: number; stellen: number; onWert: (n: number) => void }) {
  const [text, setText] = useState<string | null>(null)
  const n = text === null ? props.wert : zahl(text)
  return (
    <label className="feld">
      <span>{props.name}</span>
      <input
        inputMode="decimal"
        value={text ?? fmt(props.wert, props.stellen)}
        onChange={(x) => {
          setText(x.target.value)
          const neu = zahl(x.target.value)
          if (neu <= props.max && neu >= 10 ** -props.stellen) props.onWert(neu)
        }}
        onBlur={() => setText(null)}
      />
      {n > props.max && <small className="fehler">höchstens {fmt(props.max, props.stellen)}</small>}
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
      ergebnis = `Das wäre für deine Größe zu wenig. Ein gutes Ziel sind mindestens ${fmt(unten, 1)} kg (BMI 18,5).`
    else if (wochen === null) ergebnis = e.b ? 'Mit diesem Tagesziel ist das Gewicht nicht zu erreichen. Mehr Bewegung hilft.' : null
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
function EigeneZiele({ e, abGesperrt, maxAb, maxZu }: E & { abGesperrt: boolean; maxAb: number; maxZu: number }) {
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
              disabled={(z.plan < 0 && (abGesperrt || -z.plan > maxAb)) || z.plan > maxZu}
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

function Schwere({ e }: E) {
  const { p, b, kg, alter } = e
  const s = b && einschaetzen(p, kg, alter, b)
  const tipps = b ? tippsFuer(p, kg, b.tempo, p.plan / 1000) : []
  return (
    <>
      <Frage
        titel={p.plan < 0 ? 'Wie schwer wird die Diät?' : 'Wie schwer wird das Zunehmen?'}
        kurz="Zwei grobe Angaben reichen. Beides ist freiwillig."
        info={
          <p>
            Die Einschätzung ist eine grobe Orientierung aus Gewicht, Größe, Alter, Körperfett, Muskeln, Alltag und Sport. Am
            meisten zählt, wie weit dein Tagesziel vom Verbrauch entfernt ist. Wie schwer es sich anfühlt, ist von Mensch zu
            Mensch verschieden.
          </p>
        }
      >
        <p className="tempo-frage">Wie viele Muskeln hast du?</p>
        <Chips wahl={MUSKELN} aktuell={p.muskeln ?? null} onWahl={(muskeln) => e.aendern({ muskeln })} />
        <p className="tempo-frage">Wie oft machst du Sport pro Woche?</p>
        <Chips wahl={SPORT_TAGE} aktuell={p.sportTage ?? null} onWahl={(sportTage) => e.aendern({ sportTage })} />
        {s && b ? (
          <div className="schwere">
            <p>
              Unsere Einschätzung: <b>{STUFEN[s.stufe]}</b>
              <small>gerechnet mit {fmt(b.ziel, 0)} kcal am Tag</small>
            </p>
            <div className="schwere-balken" role="img" aria-label={`Stufe ${s.stufe + 1} von ${STUFEN.length}`}>
              {STUFEN.map((x, i) => (
                <span key={x} className={i <= s.stufe ? 'an' : ''} />
              ))}
            </div>
            <ul>
              {s.gruende.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        ) : (
          !b && <p className="hinweis">Mit Geburtsjahr, Größe und Gewicht erscheint hier die Einschätzung.</p>
        )}
      </Frage>
      {tipps.length > 0 && (
        <Frage titel="So klappt es am besten" kurz="Tipps, die zu deinem Tempo passen.">
          <ul className="ziel-tipps">
            {tipps.map((t) => (
              <li key={t.titel}>
                <b>{t.titel}</b>
                {t.text}
              </li>
            ))}
          </ul>
        </Frage>
      )}
    </>
  )
}
