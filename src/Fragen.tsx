// Fragen mit Kurzerklärung und ausführlicher Erklärung hinter dem „i".
// Benutzt von Einrichtung, Bedarfsrechner und Gesundheits-Tab.
import { useState, type ReactNode } from 'react'
import {
  FORMELN,
  TAETIGKEITEN,
  ZIEL_MIN,
  formelEmpfehlung,
  grundumsatz,
  kfaGueltig,
  pal,
  ruheStunden,
  type Bedarf,
  type Tagesablauf,
} from './energie'
import { NDEF, type GesundheitsProfil, type NId } from './naehrstoffe'
import type { ARBEIT_VORLAGEN, ProfilEntwurf } from './profil'
import { fmt, zahl } from './util'

/** Eine Frage: Titel, ein kurzer Satz warum, Eingabe; das „i" klappt mehr Text auf */
export function Frage(props: { titel: string; kurz: ReactNode; info?: ReactNode; children?: ReactNode }) {
  const [offen, setOffen] = useState(false)
  return (
    <div className="frage" role="group" aria-label={props.titel}>
      <div className="frage-kopf">
        <h4>{props.titel}</h4>
        {props.info && (
          <button
            className={offen ? 'info-i an' : 'info-i'}
            onClick={() => setOffen(!offen)}
            aria-expanded={offen}
            aria-label={`Mehr erfahren: ${props.titel}`}
          >
            i
          </button>
        )}
      </div>
      <p className="frage-kurz">{props.kurz}</p>
      {offen && <div className="frage-info">{props.info}</div>}
      {props.children}
    </div>
  )
}

export function Chips<T extends string | number | boolean | undefined>(props: {
  wahl: { wert: T; name: string; gesperrt?: boolean }[]
  aktuell: T | null
  onWahl: (w: T) => void
}) {
  return (
    <div className="chips">
      {props.wahl.map((w) => (
        <button
          key={String(w.wert)}
          className={w.wert === props.aktuell ? 'chip an' : 'chip'}
          aria-pressed={w.wert === props.aktuell}
          disabled={w.gesperrt}
          onClick={() => props.onWahl(w.wert)}
        >
          {w.name}
        </button>
      ))}
    </div>
  )
}

/** Große Auswahlzeile mit Erklärung */
export function WahlZeile(props: {
  name: string
  info: string
  an: boolean
  gesperrt?: boolean
  marke?: string
  wert?: string
  onClick: () => void
}) {
  return (
    <button className={props.an ? 'wahl-zeile an' : 'wahl-zeile'} aria-pressed={props.an} disabled={props.gesperrt} onClick={props.onClick}>
      <span className="wahl-text">
        <b>
          {props.name}
          {props.marke && <span className="marke-empfohlen">{props.marke}</span>}
        </b>
        <small>{props.info}</small>
      </span>
      {props.wert && <span className="wahl-wert">{props.wert}</span>}
    </button>
  )
}

// ─────────────────────────── Bedarf ───────────────────────────

type E = { e: ProfilEntwurf }

/** gewaehlt=false: noch nichts vorausgewählt (erste Einrichtung) */
export function GeschlechtFrage({ e, gewaehlt = true, onWahl }: E & { gewaehlt?: boolean; onWahl?: () => void }) {
  return (
    <Frage
      titel="Geschlecht"
      kurz="Männer verbrauchen in Ruhe im Schnitt mehr als Frauen."
      info={
        <p>
          Männer haben bei gleichem Gewicht meist mehr Muskeln, und Muskeln verbrauchen auch in Ruhe Energie. Die Formeln
          unterscheiden deshalb. Auch einige Referenzwerte hängen davon ab, zum Beispiel Eisen. Die Studien dahinter kennen nur
          Mann und Frau: Nimm im Zweifel das, was zu deinem Körper besser passt.
        </p>
      }
    >
      <Chips
        wahl={[
          { wert: 'w', name: 'Frau' },
          { wert: 'm', name: 'Mann' },
        ]}
        aktuell={gewaehlt ? e.p.geschlecht : null}
        onWahl={(g) => {
          e.aendern({ geschlecht: g })
          onWahl?.()
        }}
      />
    </Frage>
  )
}

export function JahrFrage({ e }: E) {
  return (
    <Frage
      titel="Geburtsjahr"
      kurz="Mit dem Alter sinkt der Verbrauch langsam."
      info={
        <p>
          Je nach Formel sinkt der Grundumsatz um etwa 3 bis 6 kcal pro Lebensjahr, vor allem weil Muskelmasse abnimmt. Die
          Formeln sind für Erwachsene gemacht. Auch manche Vitamin-Referenzwerte ändern sich ab 51 oder 65 Jahren.
        </p>
      }
    >
      <input
        inputMode="numeric"
        value={e.text.jahr}
        placeholder="z. B. 1995"
        aria-label="Geburtsjahr"
        onChange={(x) => e.eingeben('jahr', x.target.value)}
      />
      {e.alter >= 10 && e.alter < 18 && (
        <p className="hinweis kasten">
          Unter 18 passen diese Formeln nicht gut, weil du noch wächst. Nimm das Ergebnis nur grob und sprich über Abnehmen bitte
          ärztlich.
        </p>
      )}
    </Frage>
  )
}

export function KoerperFrage({ e }: E) {
  return (
    <Frage
      titel="Größe und Gewicht"
      kurz="Ein größerer, schwererer Körper verbraucht mehr."
      info={
        <p>
          Das Gewicht hat den größten Einfluss auf deinen Grundumsatz. Trägst du im Verlauf ein neues Gewicht ein, nimmt der
          Rechner beim nächsten Öffnen automatisch das neueste.
        </p>
      }
    >
      <div className="reihe">
        <label className="feld">
          <span>Größe (cm)</span>
          <input inputMode="decimal" value={e.text.groesse} onChange={(x) => e.eingeben('groesse', x.target.value)} />
        </label>
        <label className="feld">
          <span>{e.tagebuchKg !== null ? 'kg (aus dem Verlauf)' : 'Gewicht (kg)'}</span>
          {e.tagebuchKg !== null ? (
            <input value={fmt(e.tagebuchKg, 2)} readOnly title="Letztes Gewicht aus dem Verlauf" />
          ) : (
            <input inputMode="decimal" value={e.text.gewicht} onChange={(x) => e.eingeben('gewicht', x.target.value)} />
          )}
        </label>
      </div>
    </Frage>
  )
}

export function KfaFrage({ e }: E) {
  const falsch = e.text.kfa.trim() !== '' && !kfaGueltig(e.p.kfa)
  return (
    <Frage
      titel="Körperfett in %"
      kurz="Freiwillig. Weißt du es nicht, lass es einfach leer."
      info={
        <p>
          Damit kann die App mit deiner fettfreien Masse rechnen, das hilft vor allem sehr sportlichen Menschen. Messen lässt es
          sich mit einer Körperfettwaage oder einer Hautfaltenzange. Waagen liegen aber oft mehrere Prozentpunkte daneben. Ohne
          den Wert nimmt die App eine Formel, die ihn nicht braucht, und das ist für die meisten genauso gut.
        </p>
      }
    >
      <input
        inputMode="decimal"
        value={e.text.kfa}
        placeholder="weiß ich nicht"
        aria-label="Körperfett in Prozent"
        onChange={(x) => e.eingeben('kfa', x.target.value)}
      />
      {falsch && <p className="fehler">Dieser Wert kann nicht stimmen, möglich sind 3 bis 69 %. Die App rechnet ohne ihn.</p>}
    </Frage>
  )
}

export function FormelFrage({ e }: E) {
  const { p } = e
  const tipp = formelEmpfehlung(p.geschlecht, p.kfa)
  return (
    <Frage
      titel="Formel für den Grundumsatz"
      kurz={
        <>
          So viel verbrauchst du in völliger Ruhe. Unser Tipp: <b>{FORMELN.find((f) => f.id === tipp.formel)!.name}</b>.{' '}
          {tipp.grund}
        </>
      }
      info={
        <>
          <p>
            Genau messen lässt sich der Grundumsatz nur mit einer Atemgasanalyse. Formeln schätzen ihn und liegen bei einzelnen
            Menschen oft 10 % daneben. Wenn du unsicher bist, bleib bei der Empfehlung.
          </p>
          <p>
            <b>Mifflin-St Jeor</b> nutzt Gewicht, Größe, Alter und Geschlecht und trifft bei den meisten am besten.{' '}
            <b>Müller</b> wurde aus deutschen Messdaten entwickelt. <b>Harris-Benedict</b> ist die älteste Formel und rechnet oft
            etwas zu hoch. <b>Katch-McArdle</b> rechnet nur mit der fettfreien Masse und braucht deshalb einen zuverlässigen
            Körperfettwert.
          </p>
          <p>Vergleiche nach 2–3 Wochen dein Gewicht im Verlauf und passe das Ziel an, wenn es nicht passt.</p>
        </>
      }
    >
      {FORMELN.map((f) => {
        const gesperrt = f.id === 'katch' && !kfaGueltig(p.kfa)
        const gu = grundumsatz(f.id, p.geschlecht, e.kg, p.groesse, e.alter, p.kfa)
        return (
          <WahlZeile
            key={f.id}
            name={f.name}
            info={gesperrt ? 'Geht nur, wenn du dein Körperfett angibst' : f.info}
            marke={f.id === tipp.formel ? 'Empfohlen' : undefined}
            wert={gu === null ? undefined : `${fmt(gu, 0)} kcal`}
            an={p.formel === f.id}
            gesperrt={gesperrt}
            onClick={() => e.aendern({ formel: f.id })}
          />
        )
      })}
    </Frage>
  )
}

export function ArbeitstageFrage({ e }: E) {
  return (
    <Frage
      titel="Arbeits- oder Schultage pro Woche"
      kurz="Damit zählen Arbeits- und freie Tage richtig im Wochenschnitt."
    >
      <Chips
        wahl={[0, 1, 2, 3, 4, 5, 6, 7].map((n) => ({ wert: n, name: String(n) }))}
        aktuell={e.p.arbeitstage}
        onWahl={(n) => e.aendern({ arbeitstage: n })}
      />
    </Frage>
  )
}

const gleich = (a: Tagesablauf, b: Tagesablauf) => (Object.keys(a) as (keyof Tagesablauf)[]).every((k) => a[k] === b[k])

/** Typischen Tag antippen, bei Bedarf Stunden anpassen */
export function TagFrage(props: {
  titel: string
  vorlagen: typeof ARBEIT_VORLAGEN
  tag: Tagesablauf
  setTag: (t: Tagesablauf) => void
}) {
  // Neue Vorlage gewählt → Stundenfelder neu füllen
  const [nr, setNr] = useState(0)
  return (
    <Frage
      titel={props.titel}
      kurz="Such dir aus, was am ehesten passt. Sport zählt hier nicht mit."
      info={
        <p>
          Jede Tätigkeit verbraucht ein Vielfaches deines Grundumsatzes: Schlafen 1,0, Sitzen etwa 1,5, Gehen 3,0, schwere Arbeit
          4,1 (FAO/WHO 2004). Aus den Stunden entsteht der Bewegungsfaktor. Sport trägst du im Tagebuch extra ein, er erhöht dann
          das Ziel an dem Tag. Auch Radfahren zur Arbeit zählt als Sport.
        </p>
      }
    >
      {props.vorlagen.map((v) => (
        <WahlZeile
          key={v.name}
          name={v.name}
          info={v.info}
          an={gleich(v.tag, props.tag)}
          onClick={() => {
            props.setTag(v.tag)
            setNr(nr + 1)
          }}
        />
      ))}
      <details>
        <summary className="hinweis">Stunden genau anpassen</summary>
        <TagFelder key={nr} tag={props.tag} setTag={props.setTag} />
      </details>
      {ruheStunden(props.tag) < 0 && <p className="fehler">Zusammen sind das mehr als 24 Stunden.</p>}
    </Frage>
  )
}

/** Stunden-Eingaben für einen Tag */
function TagFelder(props: { tag: Tagesablauf; setTag: (t: Tagesablauf) => void }) {
  const { tag } = props
  const [texte, setTexte] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(tag).map(([k, v]) => [k, fmt(v, 1)])),
  )
  const ruhe = ruheStunden(tag)
  return (
    <div className="tagesablauf">
      {TAETIGKEITEN.map((t) => (
        <label className="std-zeile" key={t.id}>
          <span>
            {t.name}
            {t.bsp && <small>{t.bsp}</small>}
          </span>
          {t.id === 'ruhe' ? (
            <b className={ruhe < 0 ? 'fehler' : ''}>{fmt(Math.max(0, ruhe), 1)} h</b>
          ) : (
            <span className="std-eingabe">
              <input
                inputMode="decimal"
                value={texte[t.id] ?? ''}
                onChange={(e) => {
                  const id = t.id as keyof Tagesablauf
                  setTexte({ ...texte, [id]: e.target.value })
                  const n = zahl(e.target.value)
                  props.setTag({ ...tag, [id]: n >= 0 && n <= 24 ? n : 0 })
                }}
                aria-label={`${t.name} in Stunden`}
              />
              h
            </span>
          )}
        </label>
      ))}
      {ruhe >= 0 && (
        <p className="hinweis">
          „Ruhig sitzen“ ist der Rest bis 24 h. Bewegungsfaktor (PAL) dieses Tages: <b>{fmt(pal(tag), 2)}</b>
        </p>
      )}
    </div>
  )
}

/** Kein sinnvolles Tagesziel: ehrlich sagen, dass Essen allein nicht reicht */
function Unbrauchbar({ b }: { b: Bedarf }) {
  if (b.ziel > ZIEL_MIN) return <p className="hinweis kasten">Dieser Wert ist nicht plausibel. Bitte prüfe deine Angaben.</p>
  return (
    <p className="hinweis kasten">
      Dieses Tempo geht allein übers Essen nicht auf: Du verbrauchst etwa <b>{fmt(b.alltag, 0)} kcal</b> am Tag,{' '}
      {b.ziel > 0 ? `übrig blieben nur ${fmt(b.ziel, 0)} kcal.` : 'zum Essen bliebe also nichts übrig.'} Ein Tagesziel kann die App
      daraus nicht machen.
    </p>
  )
}

/** So setzt sich das Ergebnis zusammen */
export function Rechnung({ e }: E) {
  const { b, p } = e
  if (!b) return null
  return (
    <>
      <table className="tabelle rechnung">
        <tbody>
          <tr>
            <td>Grundumsatz</td>
            <td>{fmt(b.grundumsatz, 0)} kcal</td>
          </tr>
          <tr>
            <td>× Bewegungsfaktor (Wochenschnitt)</td>
            <td>{fmt(b.pal, 2)}</td>
          </tr>
          <tr>
            <td>= Bedarf ohne Sport</td>
            <td>{fmt(b.alltag, 0)} kcal</td>
          </tr>
          {p.plan !== 0 && (
            <tr>
              <td>{p.plan < 0 ? 'Abnehmen' : 'Zunehmen'}</td>
              <td>
                {p.plan > 0 ? '+' : '−'}
                {fmt(Math.abs(p.plan), 0)} kcal
              </td>
            </tr>
          )}
        </tbody>
      </table>
      {!b.brauchbar ? (
        <Unbrauchbar b={b} />
      ) : (
        p.plan < 0 &&
        b.ziel < b.grundumsatz && (
          <p className="hinweis kasten">
            Dein Ziel liegt unter deinem Grundumsatz. Eiweiß und Krafttraining helfen dir jetzt besonders. Fühlst du dich länger
            schlapp, schwindelig oder frierst viel, iss mehr und lass es ärztlich abklären.
          </p>
        )
      )}
    </>
  )
}

// ─────────────────────────── Gesundheit ───────────────────────────

type G = { gp: GesundheitsProfil; setze: (x: Partial<GesundheitsProfil>) => void }

export function PhaseFrage({ gp, setze }: G) {
  return (
    <Frage
      titel="Schwanger oder stillend?"
      kurz="Dann brauchst du von vielen Nährstoffen mehr."
      info={
        <p>
          Zum Beispiel steigt der Referenzwert für Folat von 300 auf 550 µg in der Schwangerschaft und für Jod von 150 auf 220 µg.
          Folsäure und Jod bitte ärztlich abstimmen, das kann die App nicht ersetzen.
        </p>
      }
    >
      <Chips
        wahl={[
          { wert: undefined, name: 'nein' },
          { wert: 'schwanger', name: 'schwanger' },
          { wert: 'stillend', name: 'stillend' },
        ]}
        aktuell={gp.phase}
        onWahl={(phase) => setze({ phase })}
      />
    </Frage>
  )
}

export function RegelFrage({ gp, setze }: G) {
  return (
    <Frage
      titel="Bekommst du regelmäßig deine Regelblutung?"
      kurz="Gemeint ist generell, nicht ob du sie gerade hast. Wer sie bekommt, braucht mehr Eisen."
      info={
        <p>
          Wähle „ja“, wenn du deine Regel grundsätzlich bekommst, auch wenn sie mal unregelmäßig kommt. „Nein“ passt, wenn sie
          ganz ausbleibt. Die Referenzwerte für Eisen (DGE): mit Regelblutung 16 mg am Tag, nach den Wechseljahren 14 mg, weil
          der Körper Eisen dann schlechter aufnimmt. Bleibt sie aus einem anderen Grund aus, zum Beispiel durch die Pille ohne
          Pause, sind es 11 mg. Ab 65 gelten immer 14 mg. Ohne Angabe geht die App bis 50 Jahre von „ja“ aus.
        </p>
      }
    >
      <Chips
        wahl={[
          { wert: true, name: 'ja' },
          { wert: false, name: 'nein' },
        ]}
        aktuell={gp.menstruation ?? null}
        onWahl={(menstruation) => setze({ menstruation })}
      />
      {gp.menstruation === false && (
        <>
          <p className="frage-kurz">Liegt das an den Wechseljahren? Ohne Angabe richtet sich die App nach deinem Alter.</p>
          <Chips
            wahl={[
              { wert: true, name: 'ja, Wechseljahre' },
              { wert: false, name: 'nein, anderer Grund' },
            ]}
            aktuell={gp.menopause ?? null}
            onWahl={(menopause) => setze({ menopause })}
          />
        </>
      )}
    </Frage>
  )
}

export function RaucherFrage({ gp, setze }: G) {
  return (
    <Frage
      titel="Rauchst du?"
      kurz="Rauchen erhöht deinen Bedarf an Vitamin C."
      info={
        <p>
          Beim Rauchen verbraucht der Körper mehr Vitamin C. Bei „ja“ steigt dein Referenzwert: für Männer von 110 auf 155 mg, für
          Frauen von 95 auf 135 mg am Tag (DGE). Bei „nein“ bleibt der normale Wert. Dein Kalorienziel ändert sich nicht.
        </p>
      }
    >
      <Chips
        wahl={[
          { wert: false, name: 'nein' },
          { wert: true, name: 'ja' },
        ]}
        aktuell={gp.raucher ?? false}
        onWahl={(raucher) => setze({ raucher })}
      />
    </Frage>
  )
}

export function ErnaehrungFrage({ gp, setze }: G) {
  return (
    <Frage
      titel="Wie isst du?"
      kurz="Damit die Tipps zu dir passen."
      info={
        <p>
          Bei „vegetarisch“ oder „vegan“ schlägt die App nur passende Lebensmittel vor. Außerdem steigt der Referenzwert für Zink,
          weil der Körper es aus Vollkorn und Hülsenfrüchten schlechter aufnimmt. Vegan lässt sich Vitamin B12 nur über ein
          Präparat oder angereicherte Produkte decken.
        </p>
      }
    >
      <Chips
        wahl={[
          { wert: 'alles', name: 'alles' },
          { wert: 'vegetarisch', name: 'vegetarisch' },
          { wert: 'vegan', name: 'vegan' },
        ]}
        aktuell={gp.ernaehrung ?? 'alles'}
        onWahl={(ernaehrung) => setze({ ernaehrung })}
      />
    </Frage>
  )
}

export function JodsalzFrage({ gp, setze }: G) {
  return (
    <Frage
      titel="Jodsalz zu Hause?"
      kurz="Eine wichtige Jodquelle, die im Tagebuch sonst fehlt."
      info={
        <p>
          Ein Gramm Jodsalz liefert etwa 20 µg Jod. Bei „ja“ rechnet die App etwa 20 µg am Tag dazu (Median laut BfR), in der Spanne bis 60 µg, bei „nein“ nichts. Bei „weiß
          nicht“ wird nur die Spanne breiter. Ob du Jodsalz hast, steht vorn auf der Salzpackung.
        </p>
      }
    >
      <Chips
        wahl={[
          { wert: 'ja', name: 'ja' },
          { wert: 'nein', name: 'nein' },
          { wert: 'unbekannt', name: 'weiß nicht' },
        ]}
        aktuell={gp.jodsalz ?? 'unbekannt'}
        onWahl={(jodsalz) => setze({ jodsalz })}
      />
    </Frage>
  )
}

export function PraeparateFrage({ gp, setze }: G) {
  const praep = gp.praeparate ?? []
  return (
    <Frage
      titel="Nimmst du Präparate?"
      kurz="Tippe an, was du regelmäßig nimmst. Nichts davon? Dann lass es leer."
      info={
        <p>
          Die App sieht nur, was du isst. Nimmst du zum Beispiel Vitamin D als Tablette, wäre eine Bewertung nur aus dem Essen
          irreführend. Angetippte Nährstoffe zeigt sie deshalb als „über Präparat“ und bewertet sie nicht.
        </p>
      }
    >
      <div className="chips">
        {(['VITB12', 'VITD', 'ID', 'FE', 'MG'] as NId[]).map((id) => (
          <button
            key={id}
            className={praep.includes(id) ? 'chip an' : 'chip'}
            aria-pressed={praep.includes(id)}
            onClick={() => setze({ praeparate: praep.includes(id) ? praep.filter((x) => x !== id) : [...praep, id] })}
          >
            {NDEF[id].name}
          </button>
        ))}
      </div>
    </Frage>
  )
}
