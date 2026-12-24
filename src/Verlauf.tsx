import { useState } from 'react'
import type { PointerEvent } from 'react'
import { sportKcal, useDaten } from './store'
import { alsDatum, fmt, ganz, heute, tagVerschieben } from './util'
import { zielAm } from './zielzeit'

const ZEITRAEUME = [7, 30, 90]

function kurzDatum(d: string): string {
  return alsDatum(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })
}

function langDatum(d: string): string {
  return alsDatum(d).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })
}

/** Runde Achsenwerte zwischen lo und hi */
function achse(lo: number, hi: number): number[] {
  const roh = (hi - lo) / 3
  const zehner = 10 ** Math.floor(Math.log10(roh))
  const schritt = [1, 2, 5, 10].map((f) => f * zehner).find((s) => s >= roh) ?? roh
  const werte: number[] = []
  for (let w = Math.ceil(lo / schritt) * schritt; w <= hi + 1e-9; w += schritt) werte.push(Math.round(w * 100) / 100)
  return werte
}

interface DiagrammProps {
  tage: string[]
  werte: (number | null)[]
  art: 'linie' | 'balken'
  einheit: string
  stellen: number
  /** Ziel je Tag */
  ziele?: number[]
  titel: string
}

/** Linien- oder Balkendiagramm über Tage; Antippen zeigt den einzelnen Tag */
export function Diagramm(props: DiagrammProps) {
  const { tage, werte, art, einheit, stellen, ziele } = props
  const [wahl, setWahl] = useState<number | null>(null)
  const punkte = werte.flatMap((w, i) => (w === null ? [] : [{ i, w }]))
  if (!punkte.length) return null

  const W = 340
  const H = 170
  const L = 38
  const R = art === 'linie' ? 44 : 8
  const T = 12
  const B = 22
  const n = tage.length
  const zahlen = punkte.map((p) => p.w)
  let lo = 0
  let hi = Math.max(...(ziele ?? []), ...zahlen) * 1.08
  if (art === 'linie') {
    const mn = Math.min(...zahlen)
    const mx = Math.max(...zahlen)
    const rand = Math.max(0.5, (mx - mn) * 0.15)
    lo = mn - rand
    hi = mx + rand
  }
  if (hi <= lo) hi = lo + 1
  const breite = W - L - R
  const x = (i: number) => (art === 'balken' ? L + ((i + 0.5) * breite) / n : n === 1 ? L + breite / 2 : L + (i * breite) / (n - 1))
  const y = (w: number) => T + (1 - (w - lo) / (hi - lo)) * (H - T - B)
  const unten = H - B

  const zeige = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - r.left) / r.width) * W
    let best = punkte[0]
    for (const p of punkte) if (Math.abs(x(p.i) - px) < Math.abs(x(best.i) - px)) best = p
    setWahl(best.i)
  }

  const gewaehlt = wahl !== null && werte[wahl] !== null && wahl < n ? { i: wahl, w: werte[wahl] as number } : null
  const letzter = punkte[punkte.length - 1]
  const bb = Math.max(1.5, breite / n - (n > 45 ? 1 : 2))
  const mitMarken = punkte.length <= 31
  // Ziellinie: eine Stufe je Abschnitt mit gleichem Ziel
  const stufen: { von: number; bis: number; w: number }[] = []
  ziele?.forEach((w, i) => {
    const letzte = stufen[stufen.length - 1]
    if (letzte?.w === w) letzte.bis = i + 1
    else stufen.push({ von: i, bis: i + 1, w })
  })
  const kante = (i: number) => L + (i * breite) / n
  const xMarken = n === 1 ? [0] : n < 5 ? [0, n - 1] : [0, Math.floor((n - 1) / 2), n - 1]

  return (
    <figure className="diagramm">
      <figcaption>
        {gewaehlt ? (
          <>
            {langDatum(tage[gewaehlt.i])}: <b>{stellen ? fmt(gewaehlt.w, stellen) : ganz(gewaehlt.w)} {einheit}</b>
          </>
        ) : (
          <span className="leise">Tippe ins Diagramm, um einen Tag zu sehen.</span>
        )}
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={props.titel}
        onPointerDown={zeige}
        onPointerMove={(e) => (e.pointerType === 'mouse' || e.buttons ? zeige(e) : undefined)}
      >
        {achse(lo, hi).map((w) => (
          <g key={w}>
            <line x1={L} x2={W - R} y1={y(w)} y2={y(w)} className="d-gitter" />
            <text x={L - 6} y={y(w) + 3.5} className="d-text" textAnchor="end">
              {stellen ? fmt(w, stellen) : ganz(w)}
            </text>
          </g>
        ))}
        {xMarken.map((i, k) => (
          <text
            key={i}
            x={x(i)}
            y={H - 6}
            className="d-text"
            textAnchor={xMarken.length === 1 ? 'middle' : k === 0 ? 'start' : k === xMarken.length - 1 ? 'end' : 'middle'}
          >
            {kurzDatum(tage[i])}
          </text>
        ))}
        {gewaehlt && <line x1={x(gewaehlt.i)} x2={x(gewaehlt.i)} y1={T} y2={unten} className="d-faden" />}

        {art === 'balken' &&
          punkte.map((p) => {
            const x0 = x(p.i) - bb / 2
            const x1 = x0 + bb
            const y1 = y(p.w)
            const r = Math.min(4, bb / 2, unten - y1)
            return (
              <path
                key={p.i}
                className={gewaehlt?.i === p.i ? 'd-balken an' : 'd-balken'}
                d={`M${x0},${unten}V${y1 + r}Q${x0},${y1} ${x0 + r},${y1}H${x1 - r}Q${x1},${y1} ${x1},${y1 + r}V${unten}Z`}
              />
            )
          })}
        {art === 'balken' && stufen.length > 0 && (
          <>
            <path
              className="d-ziel"
              fill="none"
              d={stufen.map((s, i) => `${i ? 'V' : `M${L},`}${y(s.w)}H${kante(s.bis)}`).join('')}
            />
            <text x={W - R} y={y(stufen[stufen.length - 1].w) - 4} className="d-text d-hof" textAnchor="end">
              Ziel {fmt(stufen[stufen.length - 1].w, 0)}
            </text>
          </>
        )}

        {art === 'linie' && (
          <>
            {punkte.length > 1 && (
              <path className="d-linie" d={punkte.map((p, k) => `${k ? 'L' : 'M'}${x(p.i)},${y(p.w)}`).join('')} />
            )}
            {punkte.map((p) =>
              mitMarken || p === letzter || gewaehlt?.i === p.i ? (
                <circle key={p.i} cx={x(p.i)} cy={y(p.w)} r={gewaehlt?.i === p.i ? 5.5 : 4} className="d-punkt" />
              ) : null,
            )}
            <text x={Math.min(x(letzter.i) + 8, W - R + 8)} y={y(letzter.w) + 4} className="d-wert">
              {fmt(letzter.w, stellen)}
            </text>
          </>
        )}
      </svg>
    </figure>
  )
}

/** Kacheln und Diagramm zu den Schritten, auch im Profil eines Freundes */
export function SchritteStatistik(props: { schritte: Record<string, number>; tage: string[] }) {
  const { tage } = props
  const werte = tage.map((d) => props.schritte[d] ?? null)
  const da = werte.filter((w) => w !== null)
  if (!da.length) return <p className="hinweis">In diesem Zeitraum gibt es keine Schritte.</p>
  // Der heutige Tag läuft noch und würde den Schnitt drücken
  const fertig = tage.flatMap((d) => (d < heute() && props.schritte[d] !== undefined ? [props.schritte[d]] : []))
  return (
    <>
      <div className="kacheln">
        <div className="stat">
          <b>{fertig.length ? ganz(fertig.reduce((s, w) => s + w, 0) / fertig.length) : '–'}</b>
          <span>Durchschnitt pro Tag, ohne heute</span>
        </div>
        <div className="stat">
          <b>{ganz(Math.max(...da))}</b>
          <span>bester Tag</span>
        </div>
      </div>
      <Diagramm
        tage={tage}
        werte={werte}
        art="balken"
        einheit="Schritte"
        stellen={0}
        titel={`Schritte der letzten ${tage.length} Tage`}
      />
    </>
  )
}

/** Reiter „Verlauf": Gewicht, kcal und Schritte über 7, 30 oder 90 Tage */
export function Verlauf() {
  const daten = useDaten()
  const [zeitraum, setZeitraum] = useState(7)
  const h = heute()
  const tage = Array.from({ length: zeitraum }, (_, i) => tagVerschieben(h, i - zeitraum + 1))

  // kcal und Nährwerte je Tag
  const jeTag = new Map<string, { kcal: number; e: number; f: number; kh: number }>()
  for (const e of daten.eintraege) {
    const t = jeTag.get(e.datum) ?? { kcal: 0, e: 0, f: 0, kh: 0 }
    t.kcal += e.kcal
    t.e += e.e ?? 0
    t.f += e.f ?? 0
    t.kh += e.kh ?? 0
    jeTag.set(e.datum, t)
  }
  const kcal = tage.map((d) => jeTag.get(d)?.kcal ?? null)
  const gewicht = tage.map((d) => daten.gewichte[d] ?? null)

  // Sport erhöht das Ziel des jeweiligen Tages
  const zielMitSport = (d: string) => zielAm(daten, d) + sportKcal(daten, d)
  const erfasst = tage.flatMap((d) => {
    const t = jeTag.get(d)
    return t ? [{ ...t, ziel: zielMitSport(d) }] : []
  })
  const schnitt = (wert: (t: { kcal: number; e: number; f: number; kh: number }) => number) =>
    erfasst.length ? erfasst.reduce((s, t) => s + wert(t), 0) / erfasst.length : 0
  const kcalSchnitt = schnitt((t) => t.kcal)
  const imZiel = erfasst.filter((t) => t.kcal <= t.ziel).length
  const zielSchnitt = erfasst.length ? erfasst.reduce((s, t) => s + t.ziel, 0) / erfasst.length : 0
  const hatMakros = erfasst.some((t) => t.e || t.f || t.kh)

  const gw = gewicht.flatMap((w) => (w === null ? [] : [w]))
  const diff = gw.length > 1 ? gw[gw.length - 1] - gw[0] : null

  const tabelle = tage.filter((d) => jeTag.has(d) || daten.gewichte[d] !== undefined).reverse()

  return (
    <div className="seite">
      <h1>Verlauf</h1>
      <div className="umschalter">
        {ZEITRAEUME.map((z) => (
          <button key={z} className={z === zeitraum ? 'an' : ''} onClick={() => setZeitraum(z)}>
            {z} Tage
          </button>
        ))}
      </div>

      <section className="karte">
        <h3>Gewicht</h3>
        {gw.length ? (
          <>
            <div className="kacheln">
              <div className="stat">
                <b>{fmt(gw[gw.length - 1], 2)} kg</b>
                <span>zuletzt</span>
              </div>
              <div className="stat">
                <b>{diff === null ? '–' : `${diff > 0 ? '+' : diff < 0 ? '−' : '±'}${fmt(Math.abs(diff), 2)} kg`}</b>
                <span>Veränderung im Zeitraum</span>
              </div>
              <div className="stat">
                <b>{fmt(Math.min(...gw), 2)} kg</b>
                <span>niedrigster Wert</span>
              </div>
              <div className="stat">
                <b>{fmt(Math.max(...gw), 2)} kg</b>
                <span>höchster Wert</span>
              </div>
            </div>
            <Diagramm
              key={`g${zeitraum}`}
              tage={tage}
              werte={gewicht}
              art="linie"
              einheit="kg"
              stellen={1}
              titel={`Gewicht der letzten ${zeitraum} Tage`}
            />
          </>
        ) : (
          <p className="hinweis">
            In diesem Zeitraum gibt es noch kein Gewicht. Trage es im Tagebuch unter der Übersicht ein – am besten immer
            zur gleichen Tageszeit.
          </p>
        )}
      </section>

      <section className="karte">
        <h3>Kalorien</h3>
        {erfasst.length ? (
          <>
            <div className="kacheln">
              <div className="stat">
                <b>{fmt(kcalSchnitt, 0)} kcal</b>
                <span>Durchschnitt pro Tag</span>
              </div>
              <div className="stat">
                <b>
                  {kcalSchnitt - zielSchnitt > 0 ? '+' : '−'}
                  {fmt(Math.abs(kcalSchnitt - zielSchnitt), 0)} kcal
                </b>
                <span>Durchschnitt gegenüber Ziel{daten.sport.length ? ' (inkl. Sport)' : ''}</span>
              </div>
              <div className="stat">
                <b>
                  {imZiel} von {erfasst.length}
                </b>
                <span>Tage im Ziel</span>
              </div>
              <div className="stat">
                <b>
                  {erfasst.length} von {zeitraum}
                </b>
                <span>Tage eingetragen</span>
              </div>
            </div>
            <Diagramm
              key={`k${zeitraum}`}
              tage={tage}
              werte={kcal}
              art="balken"
              einheit="kcal"
              stellen={0}
              ziele={tage.map((d) => zielAm(daten, d))}
              titel={`Gegessene kcal der letzten ${zeitraum} Tage`}
            />
            {hatMakros && (
              <p className="hinweis">
                Durchschnitt pro Tag: Eiweiß <b>{fmt(schnitt((t) => t.e), 0)} g</b> · Fett{' '}
                <b>{fmt(schnitt((t) => t.f), 0)} g</b> · Kohlenhydrate <b>{fmt(schnitt((t) => t.kh), 0)} g</b>
                <br />
                (nur aus Einträgen mit Nährwertangaben)
              </p>
            )}
            <p className="hinweis">Durchschnitte zählen nur Tage, an denen etwas eingetragen wurde.</p>
          </>
        ) : (
          <p className="hinweis">In diesem Zeitraum ist noch nichts eingetragen.</p>
        )}
      </section>

      {Object.keys(daten.schritte).length > 0 && (
        <section className="karte">
          <h3>Schritte</h3>
          <SchritteStatistik key={`s${zeitraum}`} schritte={daten.schritte} tage={tage} />
        </section>
      )}

      {tabelle.length > 0 && (
        <details className="karte">
          <summary>Als Tabelle anzeigen</summary>
          <table className="tabelle">
            <thead>
              <tr>
                <th>Tag</th>
                <th>kcal</th>
                <th>Gewicht</th>
              </tr>
            </thead>
            <tbody>
              {tabelle.map((d) => (
                <tr key={d}>
                  <td>{langDatum(d)}</td>
                  <td>{jeTag.has(d) ? fmt(jeTag.get(d)!.kcal, 0) : '–'}</td>
                  <td>{daten.gewichte[d] !== undefined ? `${fmt(daten.gewichte[d], 2)} kg` : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </div>
  )
}
