// Profil eines Freundes: zeigt nur, was diese Person freigegeben hat, und daneben die
// eigenen Schalter für sie. Der Server schickt nicht freigegebene Teile gar nicht erst mit.
import { useEffect, useState, type ReactNode } from 'react'
import { Blatt } from './Blatt'
import { Freigaben } from './Freigaben'
import {
  FREIGABEN,
  freigabeNamen,
  freundDaten,
  freundEntfernen,
  freundName,
  type Freigabe,
  type Freund,
  type FreundDaten,
} from './freunde'
import { leeresLm } from './Hinzufuegen'
import { GRUPPEN, NDEF, STATUS_TEXT } from './naehrstoffe'
import { rezeptCode } from './rezept'
import { RezeptEmpfangen } from './RezeptTeilen'
import { sportDetails } from './SportFavoriten'
import { gruppeSpeichern, sportFavoritSpeichern, useDaten } from './store'
import { MAHLZEITEN } from './types'
import { alsDatum, fmt, heute, neueId, tagVerschieben } from './util'
import { Diagramm, SchritteStatistik } from './Verlauf'
import { amTag } from './zielzeit'

const ZEITRAEUME = [7, 30, 90, 365]
/** Tagebuch und Sport gibt der Server höchstens so weit zurück heraus */
const TAGE_KURZ = 31

function Stat(props: { wert: ReactNode; text: string }) {
  return (
    <div className="stat">
      <b>{props.wert}</b>
      <span>{props.text}</span>
    </div>
  )
}

export function FreundAnsicht(props: { freund: Freund; onZurueck: () => void }) {
  const f = props.freund
  const wer = freundName(f.benutzername)
  const [seite, setSeite] = useState<'profil' | 'freigaben'>('profil')
  const [teile, setTeile] = useState<Freigabe>(f.ich_teile ?? {})
  const [daten, setDaten] = useState<FreundDaten | null>(null)
  const [fehler, setFehler] = useState('')
  const [rezept, setRezept] = useState<string | null>(null)

  useEffect(() => {
    let aktiv = true
    // Einmal das ganze Jahr holen, der Zeitraum wird hier in der App ausgewählt
    freundDaten(f.id, 365).then((r) => {
      if (!aktiv) return
      if (r.ok) setDaten(r.wert ?? {})
      else setFehler(r.fehler)
    })
    return () => {
      aktiv = false
    }
  }, [f.id])

  const entfernen = async () => {
    if (!confirm(`${wer} als Freund entfernen? Alle Freigaben zwischen euch enden sofort.`)) return
    const r = await freundEntfernen(f.id)
    if (r.ok) props.onZurueck()
    else setFehler(r.fehler)
  }

  if (rezept) return <RezeptEmpfangen code={rezept} ohneLinkHinweis onFertig={() => setRezept(null)} />

  return (
    <Blatt titel={wer} onZurueck={props.onZurueck}>
      <div className="umschalter">
        <button className={seite === 'profil' ? 'an' : ''} onClick={() => setSeite('profil')}>
          Profil
        </button>
        <button className={seite === 'freigaben' ? 'an' : ''} onClick={() => setSeite('freigaben')}>
          Meine Freigaben ({freigabeNamen(teile).length})
        </button>
      </div>
      {fehler && <p className="fehler">{fehler}</p>}

      {seite === 'profil' ? (
        <>
          {!daten && !fehler && <p className="hinweis mitte">Lädt …</p>}
          {daten && <Profil freund={f} wer={wer} daten={daten} onRezept={setRezept} />}
        </>
      ) : (
        <>
          <Freigaben id={f.id} wer={wer} teile={teile} onGeaendert={setTeile} />
          <button className="knopf gefahr" onClick={entfernen}>
            Als Freund entfernen
          </button>
        </>
      )}
    </Blatt>
  )
}

function Profil(props: { freund: Freund; wer: string; daten: FreundDaten; onRezept: (code: string) => void }) {
  const { wer, daten: d } = props
  const [zeitraum, setZeitraum] = useState(30)
  const fehlt = FREIGABEN.filter((x) => !(x.id in d)).map((x) => x.name)
  const seit = new Date(props.freund.seit).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })

  if (fehlt.length === FREIGABEN.length)
    return (
      <p className="hinweis karte">
        {wer} teilt noch nichts mit dir. Jede Person entscheidet selbst, was sie freigibt.
      </p>
    )

  const h = heute()
  const tage = Array.from({ length: zeitraum }, (_, i) => tagVerschieben(h, i - zeitraum + 1))
  const mitZeitraum = d.verlauf || d.kalorien || d.naehrwerte || d.sport || d.schritte

  return (
    <>
      <p className="hinweis">In der App befreundet seit {seit}</p>
      <Steckbrief daten={d} />
      {mitZeitraum && (
        <div className="umschalter">
          {ZEITRAEUME.map((z) => (
            <button key={z} className={z === zeitraum ? 'an' : ''} onClick={() => setZeitraum(z)}>
              {z === 365 ? '1 Jahr' : `${z} Tage`}
            </button>
          ))}
        </div>
      )}
      {d.verlauf && (
        <section className="karte">
          <h3>Gemeinsam abnehmen</h3>
          <GemeinsamAbnehmen wer={wer} verlauf={d.verlauf.filter(([t]) => t >= tagVerschieben(h, -zeitraum))} zeitraum={zeitraum} />
        </section>
      )}
      {typeof d.wochendepot === 'number' && (
        <section className="karte">
          <h3>Wochendepot</h3>
          <div className="kacheln">
            <Stat wert={`${fmt(d.wochendepot, 0)} kcal`} text="diese Woche, Montag bis Sonntag" />
          </div>
        </section>
      )}
      {d.kalorien && <Kalorien key={`k${zeitraum}`} daten={d} tage={tage} />}
      {d.naehrwerte && <Naehrwerte werte={d.naehrwerte} tage={tage} />}
      {d.sport && <Sport sport={d.sport} zeitraum={Math.min(zeitraum, TAGE_KURZ)} />}
      {d.schritte && (
        <section className="karte">
          <h3>Schritte</h3>
          <SchritteStatistik key={`s${zeitraum}`} schritte={Object.fromEntries(d.schritte)} tage={tage} />
        </section>
      )}
      {d.gesundheit !== undefined && <Gesundheit wer={wer} bericht={d.gesundheit} />}
      {d.tagebuch && <FreundTagebuch daten={d} />}
      {d.rezepte && <Rezepte rezepte={d.rezepte} onRezept={props.onRezept} />}
      {d.favoriten && <Favoriten daten={d} />}
      {fehlt.length > 0 && (
        <p className="hinweis">
          Nicht für dich freigegeben: {fehlt.join(', ')}.
        </p>
      )}
    </>
  )
}

/** Tagesziel des Freundes an einem Tag, ohne Sport */
function freundZiel(d: FreundDaten, tag: string): number | null {
  const liste = (d.ziel_verlauf ?? []).map(([ab, kcal]) => ({ ab, kcal }))
  const kcal = amTag(liste, tag)?.kcal ?? d.ziel
  return kcal && kcal > 0 ? kcal : null
}

function planText(plan: number): string {
  if (Math.abs(plan) < 25) return 'Gewicht halten'
  // 1 kg Körpergewicht ≈ 7000 kcal, also 1000 kcal am Tag ≈ 1 kg pro Woche
  return `${plan < 0 ? '−' : '+'}${fmt(Math.abs(plan) / 1000, 2)} kg`
}

/** Gewicht, Körperdaten und Ziele als Kacheln */
function Steckbrief({ daten: d }: { daten: FreundDaten }) {
  const k = d.koerper
  const g = d.gewicht
  const kacheln: { wert: string; text: string }[] = []
  const dazu = (wert: string | number | null | undefined | false, text: string) => {
    if (typeof wert === 'string') kacheln.push({ wert, text })
  }
  dazu(g && `${fmt(g.kg, 2)} kg`, g ? `Gewicht am ${alsDatum(g.datum).toLocaleDateString('de-DE')}` : '')
  dazu(d.ziele?.zielgewicht && `${fmt(d.ziele.zielgewicht, 2)} kg`, 'Zielgewicht')
  dazu(typeof d.ziele?.plan === 'number' && planText(d.ziele.plan), 'geplant pro Woche')
  const ziel = freundZiel(d, heute())
  dazu(d.ziele && ziel !== null && `${fmt(ziel, 0)} kcal`, 'Tagesziel')
  dazu(k?.groesse && `${fmt(k.groesse, 0)} cm`, 'Größe')
  dazu(k?.alter && `etwa ${fmt(k.alter, 0)} Jahre`, 'Alter')
  dazu(k?.geschlecht === 'w' ? 'weiblich' : k?.geschlecht === 'm' && 'männlich', 'Geschlecht')
  dazu(k?.kfa && `${fmt(k.kfa, 1)} %`, 'Körperfett')
  if (g === undefined && !k && !d.ziele) return null
  return (
    <section className="karte">
      <h3>Überblick</h3>
      {kacheln.length ? (
        <div className="kacheln">
          {kacheln.map((x) => (
            <Stat key={x.text} {...x} />
          ))}
        </div>
      ) : (
        <p className="hinweis">Freigegeben, aber noch nichts eingetragen.</p>
      )}
    </section>
  )
}

function Kalorien({ daten: d, tage }: { daten: FreundDaten; tage: string[] }) {
  const jeTag = new Map((d.kalorien ?? []).map(([t, kcal]) => [t, kcal ?? 0]))
  const werte = tage.map((t) => jeTag.get(t) ?? null)
  const ziel = freundZiel(d, heute())
  const sportAm = (t: string) => (d.sport ?? []).reduce((s, x) => (x.datum === t ? s + (Number(x.kcal) || 0) : s), 0)
  const erfasst = tage.filter((t) => jeTag.has(t))
  const imZiel = ziel ? erfasst.filter((t) => (jeTag.get(t) ?? 0) <= (freundZiel(d, t) ?? ziel) + sportAm(t)).length : 0
  const schnitt = erfasst.reduce((s, t) => s + (jeTag.get(t) ?? 0), 0) / (erfasst.length || 1)
  return (
    <section className="karte">
      <h3>Kalorien</h3>
      {erfasst.length ? (
        <>
          <div className="kacheln">
            <Stat wert={`${fmt(schnitt, 0)} kcal`} text="Durchschnitt pro Tag" />
            {ziel && <Stat wert={`${fmt(ziel, 0)} kcal`} text="Tagesziel" />}
            {ziel && <Stat wert={`${imZiel} von ${erfasst.length}`} text="Tage im Ziel" />}
            <Stat wert={`${erfasst.length} von ${tage.length}`} text="Tage eingetragen" />
          </div>
          <Diagramm
            tage={tage}
            werte={werte}
            art="balken"
            einheit="kcal"
            stellen={0}
            ziele={ziel ? tage.map((t) => freundZiel(d, t) ?? ziel) : undefined}
            titel={`Gegessene kcal der letzten ${tage.length} Tage`}
          />
          {ziel && (
            <p className="hinweis">
              {!d.sport
                ? 'Sport ist bei „Tage im Ziel“ nicht mitgezählt, weil er nicht freigegeben ist.'
                : tage.length > TAGE_KURZ && `Sport zählt bei „Tage im Ziel“ nur für die letzten ${TAGE_KURZ} Tage mit.`}
            </p>
          )}
        </>
      ) : (
        <p className="hinweis">In diesem Zeitraum ist nichts eingetragen.</p>
      )}
    </section>
  )
}

function Naehrwerte(props: { werte: NonNullable<FreundDaten['naehrwerte']>; tage: string[] }) {
  // Tage ohne jede Nährwertangabe würden den Schnitt verfälschen
  const w = props.werte.filter(([t, e, f, kh]) => t >= props.tage[0] && t <= props.tage[props.tage.length - 1] && e + f + kh > 0)
  const schnitt = (i: 1 | 2 | 3) => `${fmt(w.reduce((s, x) => s + x[i], 0) / w.length, 0)} g`
  return (
    <section className="karte">
      <h3>Nährwerte</h3>
      {w.length ? (
        <>
          <div className="kacheln drei">
            <Stat wert={schnitt(1)} text="Eiweiß" />
            <Stat wert={schnitt(2)} text="Fett" />
            <Stat wert={schnitt(3)} text="Kohlenhydrate" />
          </div>
          <p className="hinweis">Durchschnitt pro Tag aus {w.length} Tagen, nur aus Einträgen mit Nährwertangaben.</p>
        </>
      ) : (
        <p className="hinweis">In diesem Zeitraum gibt es keine Einträge mit Nährwertangaben.</p>
      )}
    </section>
  )
}

function tagText(d: string): string {
  return alsDatum(d).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })
}

function Sport(props: { sport: NonNullable<FreundDaten['sport']>; zeitraum: number }) {
  const [alle, setAlle] = useState(false)
  const ab = tagVerschieben(heute(), 1 - props.zeitraum)
  const liste = props.sport.filter((s) => s.datum >= ab && s.datum <= heute()).sort((a, b) => (a.datum < b.datum ? 1 : -1))
  const summe = (wert: (s: (typeof liste)[number]) => unknown) => liste.reduce((s, x) => s + (Number(wert(x)) || 0), 0)
  const km = summe((s) => s.km)
  return (
    <section className="karte">
      <h3>Sport, letzte {props.zeitraum} Tage</h3>
      {liste.length ? (
        <>
          <div className="kacheln">
            <Stat wert={liste.length} text={liste.length === 1 ? 'Einheit' : 'Einheiten'} />
            <Stat wert={`${fmt(summe((s) => s.minuten) / 60, 1)} h`} text="Zeit" />
            <Stat wert={`${fmt(summe((s) => s.kcal), 0)} kcal`} text="zusätzlich verbraucht" />
            {km > 0 && <Stat wert={`${fmt(km, 1)} km`} text="Strecke" />}
          </div>
          {(alle ? liste : liste.slice(0, 5)).map((s, i) => (
            <div className="eintrag fest" key={i}>
              <span className="eintrag-name">
                {s.name}
                <small>
                  {tagText(s.datum)} · {s.details}
                </small>
              </span>
              <span className="eintrag-kcal">{fmt(Number(s.kcal) || 0, 0)}</span>
            </div>
          ))}
          {!alle && liste.length > 5 && (
            <button className="text-knopf" onClick={() => setAlle(true)}>
              Alle {liste.length} zeigen
            </button>
          )}
        </>
      ) : (
        <p className="hinweis">In diesem Zeitraum ist kein Sport eingetragen.</p>
      )}
    </section>
  )
}

function Gesundheit(props: { wer: string; bericht: FreundDaten['gesundheit'] }) {
  const b = props.bericht
  const werte = (b?.werte ?? []).filter((w) => NDEF[w.id] && STATUS_TEXT[w.status])
  return (
    <section className="karte">
      <h3>Gesundheit</h3>
      {!b ? (
        <p className="hinweis">
          Noch keine Auswertung da. Sie kommt, sobald {props.wer} die App das nächste Mal öffnet und den Gesundheits-Tab eingeschaltet hat.
        </p>
      ) : !werte.length ? (
        <p className="hinweis">Für eine Auswertung gibt es noch zu wenige gut erfasste Tage.</p>
      ) : (
        <>
          {GRUPPEN.map((g) => {
            const teil = werte.filter((w) => NDEF[w.id].gruppe === g.id)
            if (!teil.length) return null
            return (
              <div key={g.id} className="fp-werte">
                <small>{g.name}</small>
                {teil.map((w) => (
                  <div key={w.id}>
                    <span>{NDEF[w.id].name}</span>
                    <span className={`n-status ${w.status}`}>
                      {STATUS_TEXT[w.status]} · {fmt(w.prozent, 0)} %
                    </span>
                  </div>
                ))}
              </div>
            )
          })}
          <p className="hinweis">
            Schätzung in Prozent vom Referenzwert, Stand {new Date(b.stand).toLocaleDateString('de-DE')}. Keine medizinische Bewertung.
          </p>
        </>
      )}
    </section>
  )
}

function Rezepte(props: { rezepte: NonNullable<FreundDaten['rezepte']>; onRezept: (code: string) => void }) {
  const ansehen = async (r: (typeof props.rezepte)[number]) =>
    props.onRezept(
      await rezeptCode({
        ...leeresLm({ quelle: 'rezept' }),
        name: r.name,
        einheiten: r.einheiten ?? [],
        rezept: { portionen: r.portionen ?? 1, zutaten: r.zutaten ?? [] },
      }),
    )
  return (
    <details className="karte">
      <summary>Rezepte ({props.rezepte.length})</summary>
      {props.rezepte.length === 0 && <p className="hinweis">Noch keine Rezepte.</p>}
      {props.rezepte.map((r, i) => (
        <div className="eintrag fest" key={i}>
          <span className="eintrag-name">
            {r.name}
            <small>{r.zutaten?.length ?? 0} Zutaten</small>
          </span>
          <button className="knopf klein" onClick={() => ansehen(r)}>
            Ansehen
          </button>
        </div>
      ))}
    </details>
  )
}

function Favoriten({ daten: d }: { daten: FreundDaten }) {
  const gruppen = d.favoriten ?? []
  const sport = d.sport_favoriten ?? []
  const [fertig, setFertig] = useState<string[]>([])
  const knopf = (key: string, uebernehmen: () => void) =>
    fertig.includes(key) ? (
      <span className="hinweis">Übernommen</span>
    ) : (
      <button
        className="knopf klein"
        onClick={() => {
          uebernehmen()
          setFertig((x) => [...x, key])
        }}
      >
        Übernehmen
      </button>
    )
  return (
    <details className="karte">
      <summary>Favoriten ({gruppen.length + sport.length})</summary>
      {gruppen.length + sport.length === 0 && <p className="hinweis">Noch keine Favoriten.</p>}
      {gruppen.map((g, i) => {
        const teile = g.teile ?? []
        return (
          <div className="eintrag fest" key={`g${i}`}>
            <span className="eintrag-name">
              {g.name}
              <small>
                {teile.map((t) => t.name).join(', ')} · {fmt(teile.reduce((s, t) => s + (Number(t.kcal) || 0), 0), 0)} kcal
              </small>
            </span>
            {knopf(`g${i}`, () =>
              gruppeSpeichern({
                id: neueId(),
                name: g.name,
                // eigene Mahlzeiten der anderen Person gibt es hier nicht
                mahlzeit: MAHLZEITEN.find((m) => m.id === g.mahlzeit)?.id,
                teile,
                genutzt: 0,
                zuletzt: Date.now(),
              }),
            )}
          </div>
        )
      })}
      {sport.map((s, i) => (
        <div className="eintrag fest" key={`s${i}`}>
          <span className="eintrag-name">
            {s.name}
            <small>{sportDetails(s)}</small>
          </span>
          {knopf(`s${i}`, () => sportFavoritSpeichern({ ...s, id: neueId(), genutzt: 0, zuletzt: Date.now() }))}
        </div>
      ))}
    </details>
  )
}

/** Veränderung in kg seit dem ersten Wert im Zeitraum */
function relativ(punkte: [string, number][]): [string, number][] {
  if (!punkte.length) return []
  const start = punkte[0][1]
  return punkte.map(([d, w]) => [d, Math.round((w - start) * 100) / 100])
}

function GemeinsamAbnehmen(props: { wer: string; verlauf: [string, number][]; zeitraum: number }) {
  const daten = useDaten()
  const h = heute()
  const ab = tagVerschieben(h, -props.zeitraum)
  const meine = relativ(
    Object.entries(daten.gewichte)
      .filter(([d, w]) => d >= ab && d <= h && typeof w === 'number')
      .sort(([a], [b]) => (a < b ? -1 : 1)),
  )
  // Der Server schickt bei verlauf_relativ schon Veränderungen; relativ() macht beides vergleichbar
  const seine = relativ(props.verlauf)
  const letzte = (r: [string, number][]) => (r.length ? r[r.length - 1][1] : null)
  const ich = letzte(meine)
  const du = letzte(seine)
  const kg = (n: number | null) => (n === null ? '–' : `${n > 0 ? '+' : n < 0 ? '−' : '±'}${fmt(Math.abs(n), 2)} kg`)

  return (
    <>
      <ZweiLinien ab={ab} bis={h} a={meine} b={seine} />
      <div className="legende">
        <span className="leg-a">Du: {kg(ich)}</span>
        <span className="leg-b">
          {props.wer}: {kg(du)}
        </span>
      </div>
      <p className="hinweis">
        Veränderung seit dem ersten Wiegen im Zeitraum.
        {!seine.length && ` ${props.wer} hat in diesem Zeitraum noch kein Gewicht eingetragen.`}
        {!meine.length && ' Du hast in diesem Zeitraum noch kein Gewicht eingetragen.'}
      </p>
    </>
  )
}

/** Zwei Linien über die Zeit (Veränderung in kg) */
function ZweiLinien(props: { ab: string; bis: string; a: [string, number][]; b: [string, number][] }) {
  const alle = [...props.a, ...props.b]
  if (!alle.length) return <p className="hinweis">Im Zeitraum gibt es noch keine Gewichtswerte.</p>
  const W = 340
  const H = 170
  const L = 38
  const R = 10
  const T = 12
  const B = 22
  const t0 = alsDatum(props.ab).getTime()
  const t1 = Math.max(alsDatum(props.bis).getTime(), t0 + 1)
  const werte = alle.map(([, w]) => w)
  let lo = Math.min(0, ...werte)
  let hi = Math.max(0, ...werte)
  const rand = Math.max(0.5, (hi - lo) * 0.15)
  lo -= rand
  hi += rand
  const x = (d: string) => L + ((alsDatum(d).getTime() - t0) / (t1 - t0)) * (W - L - R)
  const y = (w: number) => T + (1 - (w - lo) / (hi - lo)) * (H - T - B)
  const schritt = [0.5, 1, 2, 5, 10, 20].find((s) => (hi - lo) / s <= 5) ?? 50
  const achse: number[] = []
  for (let w = Math.ceil(lo / schritt) * schritt; w <= hi; w += schritt) achse.push(Math.round(w * 10) / 10)
  const linie = (r: [string, number][]) => r.map(([d, w], i) => `${i ? 'L' : 'M'}${x(d)},${y(w)}`).join('')
  const kurz = (d: string) => alsDatum(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Gewichtsverlauf im Vergleich" className="zwei-linien">
      {achse.map((w) => (
        <g key={w}>
          <line x1={L} x2={W - R} y1={y(w)} y2={y(w)} className={w === 0 ? 'd-ziel' : 'd-gitter'} />
          <text x={L - 6} y={y(w) + 3.5} className="d-text" textAnchor="end">
            {fmt(w, schritt < 1 ? 1 : 0)}
          </text>
        </g>
      ))}
      <text x={L} y={H - 6} className="d-text">
        {kurz(props.ab)}
      </text>
      <text x={W - R} y={H - 6} className="d-text" textAnchor="end">
        {kurz(props.bis)}
      </text>
      {[
        { r: props.a, k: 'a' },
        { r: props.b, k: 'b' },
      ].map(({ r, k }) => (
        <g key={k} className={`linie-${k}`}>
          {r.length > 1 && <path d={linie(r)} className="d-linie" />}
          {r.length <= 40 && r.map(([d, w]) => <circle key={d} cx={x(d)} cy={y(w)} r={3} className="d-punkt" />)}
          {r.length > 40 && <circle cx={x(r[r.length - 1][0])} cy={y(r[r.length - 1][1])} r={3.5} className="d-punkt" />}
        </g>
      ))}
    </svg>
  )
}

/** Mahlzeiten der anderen Person in ihrer Reihenfolge; eigene Namen ersetzen die Vorgaben */
function mahlzeitenVon(d: FreundDaten): { id: string; name: string }[] {
  const alle = new Map<string, { id: string; name: string; pos: number }>(MAHLZEITEN.map((m, pos) => [m.id, { ...m, pos }]))
  for (const m of d.mahlzeiten ?? []) if (m.name) alle.set(m.id, { id: m.id, name: m.name, pos: m.pos ?? alle.size })
  return [...alle.values()].sort((a, b) => a.pos - b.pos)
}

function FreundTagebuch(props: { daten: FreundDaten }) {
  const [tage, setTage] = useState(7)
  const [offen, setOffen] = useState<string | null>(heute())
  const eintraege = props.daten.tagebuch ?? []
  const sport = props.daten.sport ?? []
  const h = heute()
  const liste = Array.from({ length: tage }, (_, i) => tagVerschieben(h, -i))
  const mahlzeiten = mahlzeitenVon(props.daten)
  const bekannt = new Set(mahlzeiten.map((m) => m.id))

  return (
    <>
      <h3>Tagebuch</h3>
      <section className="karte liste-karte">
        {liste.map((d) => {
          const tag = eintraege.filter((e) => e.datum === d)
          const sp = sport.filter((s) => s.datum === d)
          const kcal = tag.reduce((s, e) => s + (Number(e.kcal) || 0), 0)
          const extra = sp.reduce((s, x) => s + (Number(x.kcal) || 0), 0)
          const ziel = freundZiel(props.daten, d)
          const aufgeklappt = offen === d
          const abschnitte = [
            ...mahlzeiten.map((m) => ({ ...m, teil: tag.filter((e) => e.mahlzeit === m.id) })),
            { id: '', name: 'Weitere Mahlzeiten', teil: tag.filter((e) => !bekannt.has(e.mahlzeit)) },
          ].filter((a) => a.teil.length)
          return (
            <div key={d}>
              <button className="zeile" onClick={() => setOffen(aufgeklappt ? null : d)} aria-expanded={aufgeklappt}>
                <span className="zeile-name">{tagText(d)}</span>
                <span className="zeile-info">
                  {tag.length
                    ? `${fmt(kcal, 0)} kcal${ziel ? ` von ${fmt(ziel + extra, 0)}` : ''}${sp.length ? ` · Sport ${fmt(extra, 0)} kcal` : ''}`
                    : 'nichts eingetragen'}
                </span>
              </button>
              {aufgeklappt &&
                abschnitte.map((m) => (
                  <div key={m.id} className="tb-mahlzeit">
                    <small>{m.name}</small>
                    {[...m.teil]
                      .sort((a, b) => (a.zeit ?? 0) - (b.zeit ?? 0))
                      .map((e, i) => (
                        <div className="eintrag fest" key={i}>
                          <span className="eintrag-name">
                            {e.name}
                            <small>{e.menge}</small>
                          </span>
                          <span className="eintrag-kcal">{fmt(Number(e.kcal) || 0, 0)}</span>
                        </div>
                      ))}
                  </div>
                ))}
              {aufgeklappt &&
                sp.map((s, i) => (
                  <div className="eintrag fest tb-mahlzeit" key={`s${i}`}>
                    <span className="eintrag-name">
                      {s.name}
                      <small>{s.details}</small>
                    </span>
                    <span className="eintrag-kcal">+{fmt(Number(s.kcal) || 0, 0)}</span>
                  </div>
                ))}
            </div>
          )
        })}
      </section>
      {tage < TAGE_KURZ && (
        <button className="knopf zweit" onClick={() => setTage(TAGE_KURZ)}>
          Ältere Tage zeigen
        </button>
      )}
    </>
  )
}
