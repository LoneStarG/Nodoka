import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Blatt } from './Blatt'
import './freunde.css'
import {
  benutzernameSetzen,
  codeAnzeige,
  freigabeSetzen,
  freundAnfragen,
  freundAnnehmen,
  freundDaten,
  freundEntfernen,
  freundeListe,
  gelesen,
  KEINE_FREIGABE,
  meinProfil,
  mitteilungLoeschen,
  posteingang,
  useUngelesen,
} from './freunde'
import type { Freigabe, Freund, FreundDaten, MeinProfil, Mitteilung } from './freunde'
import { RezeptEmpfangen } from './RezeptTeilen'
import { useDaten } from './store'
import { backendAktiv, useSync } from './sync'
import { MAHLZEITEN } from './types'
import { alsDatum, fmt, heute, tagVerschieben } from './util'

const FREIGABE_TEXT: Record<keyof Freigabe, { name: string; info: string }> = {
  gewicht: { name: 'Gewicht', info: 'dein aktuelles Gewicht in kg' },
  verlauf: {
    name: 'Abnahme-Verlauf',
    info: 'wie sich dein Gewicht verändert (ohne „Gewicht“ nur die Veränderung, z. B. −2,3 kg, nicht das Gewicht selbst)',
  },
  tagebuch: { name: 'Tagebuch', info: 'was du in den letzten 31 Tagen gegessen hast, dein Tagesziel und Sport' },
}

function name(n: string | null | undefined): string {
  return n ?? 'Gelöschtes Konto'
}

function wann(iso: string): string {
  const d = new Date(iso)
  const min = Math.round((Date.now() - d.getTime()) / 60000)
  if (min < 1) return 'gerade eben'
  if (min < 60) return `vor ${min} min`
  if (min < 24 * 60) return `vor ${Math.round(min / 60)} h`
  return d.toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })
}

/** Karte im Reiter „Mehr“ */
export function FreundeKarte(props: { onOeffnen: () => void }) {
  const konto = useSync().konto
  const neu = useUngelesen()
  if (!backendAktiv) return null
  return (
    <section className="karte">
      <h3>Freunde</h3>
      {konto ? (
        <>
          <p className="hinweis">
            Füge Freunde hinzu, schick ihnen Rezepte und entscheide pro Freund, was sie von dir sehen dürfen.
          </p>
          <button className="knopf zweit mit-zaehler" onClick={props.onOeffnen}>
            Freunde &amp; Mitteilungen
            {neu > 0 && <span className="zaehler">{neu > 99 ? '99+' : neu}</span>}
          </button>
        </>
      ) : (
        <p className="hinweis">Mit einem Konto (unten) kannst du Freunde hinzufügen und dir gegenseitig Rezepte schicken.</p>
      )}
    </section>
  )
}

/** Hauptseite „Freunde“ */
export function Freunde(props: { onZurueck: () => void }) {
  const [profil, setProfil] = useState<MeinProfil | null>(null)
  const [liste, setListe] = useState<Freund[]>([])
  const [post, setPost] = useState<Mitteilung[]>([])
  const [fehler, setFehler] = useState('')
  const [laedt, setLaedt] = useState(true)
  const [offen, setOffen] = useState<Freund | null>(null)
  const [rezept, setRezept] = useState<string | null>(null)

  const laden = useCallback(async () => {
    const [p, l, m] = await Promise.all([meinProfil(), freundeListe(), posteingang()])
    setLaedt(false)
    if (!p.ok) return setFehler(p.fehler)
    setFehler('')
    setProfil(p.wert)
    if (l.ok) setListe(l.wert ?? [])
    if (m.ok) {
      setPost(m.wert ?? [])
      // Gesehen = gelesen (offene Anfragen bleiben unten in der Liste stehen)
      if ((m.wert ?? []).some((x) => !x.gelesen)) void gelesen(null)
    }
  }, [])

  useEffect(() => {
    // Daten nach dem Öffnen laden
    void laden()
  }, [laden])

  if (rezept)
    return (
      <RezeptEmpfangen
        code={rezept}
        ohneLinkHinweis
        onFertig={() => {
          setRezept(null)
        }}
      />
    )

  if (offen)
    return (
      <FreundAnsicht
        freund={offen}
        onZurueck={() => {
          setOffen(null)
          void laden()
        }}
      />
    )

  const aktion = async (p: Promise<{ ok: boolean; fehler?: string }>) => {
    const r = await p
    if (!r.ok && r.fehler) setFehler(r.fehler)
    await laden()
  }

  const freunde = liste.filter((f) => f.status === 'freund')
  const eingehend = liste.filter((f) => f.status === 'eingehend')
  const ausgehend = liste.filter((f) => f.status === 'ausgehend')
  // Anfragen stehen unten bei „Freundschaftsanfragen“, solange sie offen sind
  const hinweise = post.filter((m) => m.art !== 'anfrage')

  return (
    <Blatt titel="Freunde" onZurueck={props.onZurueck}>
      {fehler && <p className="fehler">{fehler}</p>}
      {laedt && <p className="hinweis mitte">Lädt …</p>}

      {profil && !profil.benutzername && <NameWaehlen onFertig={setProfil} />}

      {profil?.benutzername && (
        <>
          {hinweise.length > 0 && (
            <>
              <h3>Mitteilungen</h3>
              <div className="karte liste-karte">
                {hinweise.slice(0, 30).map((m) => (
                  <MitteilungZeile
                    key={m.id}
                    m={m}
                    onRezept={(code) => setRezept(code)}
                    onWeg={() => aktion(mitteilungLoeschen(m.id))}
                  />
                ))}
              </div>
            </>
          )}

          {eingehend.length > 0 && (
            <>
              <h3>Freundschaftsanfragen</h3>
              <div className="karte liste-karte">
                {eingehend.map((f) => (
                  <div className="eintrag fest" key={f.id}>
                    <span className="eintrag-name">
                      {name(f.benutzername)}
                      <small>möchte mit dir befreundet sein</small>
                    </span>
                    <button className="text-knopf rot" onClick={() => aktion(freundEntfernen(f.id))}>
                      Ablehnen
                    </button>
                    <button className="knopf klein" onClick={() => aktion(freundAnnehmen(f.id))}>
                      Annehmen
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          <h3>Deine Freunde</h3>
          <div className="karte liste-karte">
            {freunde.length === 0 && (
              <p className="hinweis">Noch keine Freunde. Schick deinen Namen oder Code weiter oder frag jemanden unten an.</p>
            )}
            {freunde.map((f) => {
              const sieht = f.ich_sehe ? (Object.keys(FREIGABE_TEXT) as (keyof Freigabe)[]).filter((k) => f.ich_sehe?.[k]) : []
              return (
                <button className="zeile" key={f.id} onClick={() => setOffen(f)}>
                  <span className="zeile-name">{name(f.benutzername)}</span>
                  <span className="zeile-info">
                    {sieht.length ? `teilt: ${sieht.map((k) => FREIGABE_TEXT[k].name).join(', ')}` : 'teilt noch nichts mit dir'}
                  </span>
                </button>
              )
            })}
          </div>

          <FreundHinzufuegen profil={profil} onGeschickt={laden} />

          {ausgehend.length > 0 && (
            <>
              <h3>Gesendete Anfragen</h3>
              <div className="karte liste-karte">
                {ausgehend.map((f) => (
                  <div className="eintrag fest" key={f.id}>
                    <span className="eintrag-name">
                      {name(f.benutzername)}
                      <small>wartet auf Antwort</small>
                    </span>
                    <button className="text-knopf" onClick={() => aktion(freundEntfernen(f.id))}>
                      Zurückziehen
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          <p className="hinweis">
            Deine Freunde sehen nur deinen Benutzernamen, nie deine E-Mail-Adresse. Deine Daten bleiben privat, bis du sie
            bei einem Freund einzeln freigibst.
          </p>
        </>
      )}
    </Blatt>
  )
}

function MitteilungZeile(props: { m: Mitteilung; onRezept: (code: string) => void; onWeg: () => void }) {
  const { m } = props
  const wer = name(m.von_name)
  let text: string
  let knopf: ReactNode = null
  switch (m.art) {
    case 'rezept':
      text = `${wer} hat dir das Rezept „${m.inhalt.name ?? 'Rezept'}“ geschickt`
      if (m.inhalt.code)
        knopf = (
          <button className="knopf klein" onClick={() => props.onRezept(m.inhalt.code as string)}>
            Ansehen
          </button>
        )
      break
    case 'anfrage':
      text = `${wer} möchte mit dir befreundet sein`
      break
    case 'angenommen':
      text = `${wer} hat deine Freundschaftsanfrage angenommen`
      break
    case 'freigabe':
      text = `${wer} teilt jetzt mit dir: ${(m.inhalt.neu ?? [])
        .map((k) => FREIGABE_TEXT[k]?.name)
        .filter(Boolean)
        .join(', ')}`
      break
    default:
      text = 'Neue Mitteilung'
  }
  return (
    <div className={m.gelesen ? 'eintrag fest' : 'eintrag fest neu'}>
      <span className="eintrag-name">
        {text}
        <small>{wann(m.erstellt)}</small>
      </span>
      {knopf}
      <button className="mini" aria-label="Mitteilung löschen" onClick={props.onWeg}>
        ✕
      </button>
    </div>
  )
}

function NameWaehlen(props: { onFertig: (p: MeinProfil) => void }) {
  const [n, setN] = useState('')
  const [fehler, setFehler] = useState('')
  const [warte, setWarte] = useState(false)
  const los = async () => {
    setWarte(true)
    const r = await benutzernameSetzen(n)
    setWarte(false)
    if (r.ok) props.onFertig(r.wert)
    else setFehler(r.fehler)
  }
  return (
    <section className="karte">
      <h3>Benutzername wählen</h3>
      <p className="hinweis">
        Unter diesem Namen finden dich deine Freunde, und sie sehen ihn statt deiner E-Mail-Adresse. 3 bis 20 Zeichen:
        Kleinbuchstaben, Ziffern, Punkt oder Unterstrich.
      </p>
      <div className="reihe">
        <input
          value={n}
          onChange={(e) => setN(e.target.value.toLowerCase().replace(/\s/g, ''))}
          placeholder="z. B. michel_k"
          autoCapitalize="none"
          autoCorrect="off"
          maxLength={20}
          aria-label="Benutzername"
        />
        <button className="knopf" disabled={warte || n.length < 3} onClick={los}>
          Speichern
        </button>
      </div>
      {fehler && <p className="fehler">{fehler}</p>}
    </section>
  )
}

function FreundHinzufuegen(props: { profil: MeinProfil; onGeschickt: () => void }) {
  const [suche, setSuche] = useState('')
  const [meldung, setMeldung] = useState('')
  const [fehler, setFehler] = useState('')
  const [warte, setWarte] = useState(false)
  const code = codeAnzeige(props.profil.freundescode)

  const anfragen = async () => {
    setWarte(true)
    setFehler('')
    setMeldung('')
    const r = await freundAnfragen(suche)
    setWarte(false)
    if (!r.ok) return setFehler(r.fehler)
    setSuche('')
    setMeldung(r.wert === 'freunde' ? 'Ihr seid jetzt Freunde.' : 'Anfrage geschickt. Sobald sie angenommen wird, seid ihr Freunde.')
    props.onGeschickt()
  }

  const teilen = async () => {
    const text = `Füg mich im Kcal-Tracker als Freund hinzu: Benutzername ${props.profil.benutzername} oder Code ${code}`
    try {
      if (navigator.share) return await navigator.share({ text })
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return
    }
    try {
      await navigator.clipboard.writeText(text)
      setMeldung('Text kopiert.')
    } catch {
      setMeldung(text)
    }
  }

  return (
    <>
      <h3>Freund hinzufügen</h3>
      <section className="karte">
        <div className="reihe">
          <input
            value={suche}
            onChange={(e) => setSuche(e.target.value)}
            placeholder="Benutzername oder Code"
            autoCapitalize="none"
            autoCorrect="off"
            aria-label="Benutzername oder Freundescode"
            onKeyDown={(e) => e.key === 'Enter' && suche.trim() && anfragen()}
          />
          <button className="knopf" disabled={warte || !suche.trim()} onClick={anfragen}>
            Anfragen
          </button>
        </div>
        {fehler && <p className="fehler">{fehler}</p>}
        {meldung && <p className="hinweis kasten">{meldung}</p>}
        <p className="hinweis">
          Du: <b>{props.profil.benutzername}</b> · Code <b className="code">{code}</b>
        </p>
        <button className="knopf zweit" onClick={teilen}>
          Meinen Namen und Code weitergeben
        </button>
      </section>
    </>
  )
}

// ---------------------------------------------------------------------------
// Ein Freund: Freigaben, gemeinsam abnehmen, Tagebuch
// ---------------------------------------------------------------------------

const ZEITRAEUME = [30, 90, 365]

function FreundAnsicht(props: { freund: Freund; onZurueck: () => void }) {
  const f = props.freund
  const wer = name(f.benutzername)
  const [teile, setTeile] = useState<Freigabe>(f.ich_teile ?? KEINE_FREIGABE)
  const [zeitraum, setZeitraum] = useState(90)
  const [daten, setDaten] = useState<FreundDaten | null>(null)
  const [fehler, setFehler] = useState('')
  const [warte, setWarte] = useState(false)

  useEffect(() => {
    let aktiv = true
    freundDaten(f.id, zeitraum).then((r) => {
      if (!aktiv) return
      if (r.ok) {
        setDaten(r.wert ?? {})
        setFehler('')
      } else setFehler(r.fehler)
    })
    return () => {
      aktiv = false
    }
  }, [f.id, zeitraum])

  const umschalten = async (k: keyof Freigabe) => {
    const neu = { ...teile, [k]: !teile[k] }
    if (neu[k]) {
      const ok = confirm(
        `${wer} kann dann ${FREIGABE_TEXT[k].info} sehen. ` +
          'Das sind Gesundheitsdaten. Du kannst die Freigabe jederzeit wieder ausschalten, dann sind sie sofort nicht mehr sichtbar.\n\nEinverstanden?',
      )
      if (!ok) return
    }
    setWarte(true)
    const r = await freigabeSetzen(f.id, neu)
    setWarte(false)
    if (r.ok) setTeile(neu)
    else setFehler(r.fehler)
  }

  const entfernen = async () => {
    if (!confirm(`${wer} als Freund entfernen? Alle Freigaben zwischen euch enden sofort.`)) return
    const r = await freundEntfernen(f.id)
    if (r.ok) props.onZurueck()
    else setFehler(r.fehler)
  }

  const nichts = daten && !daten.gewicht && !daten.verlauf && !daten.tagebuch

  return (
    <Blatt titel={wer} onZurueck={props.onZurueck}>
      {fehler && <p className="fehler">{fehler}</p>}

      <h3>{wer} teilt mit dir</h3>
      {!daten && !fehler && <p className="hinweis">Lädt …</p>}
      {nichts && (
        <p className="hinweis karte">
          {wer} teilt noch nichts mit dir. Jede Person entscheidet selbst, was sie freigibt.
        </p>
      )}
      {daten?.gewicht && (
        <section className="karte summe">
          <div>
            <span>Aktuelles Gewicht ({alsDatum(daten.gewicht.datum).toLocaleDateString('de-DE')})</span>
            <b>{fmt(daten.gewicht.kg, 1)} kg</b>
          </div>
        </section>
      )}
      {daten?.verlauf && (
        <section className="karte">
          <h3>Gemeinsam abnehmen</h3>
          <div className="umschalter">
            {ZEITRAEUME.map((z) => (
              <button key={z} className={z === zeitraum ? 'an' : ''} onClick={() => setZeitraum(z)}>
                {z === 365 ? '1 Jahr' : `${z} Tage`}
              </button>
            ))}
          </div>
          <GemeinsamAbnehmen wer={wer} verlauf={daten.verlauf} zeitraum={zeitraum} />
        </section>
      )}
      {daten?.tagebuch && <FreundTagebuch daten={daten} />}

      <h3>Was {wer} von dir sieht</h3>
      <section className="karte">
        {(Object.keys(FREIGABE_TEXT) as (keyof Freigabe)[]).map((k) => (
          <label className="schalter-zeile" key={k}>
            <span>
              {FREIGABE_TEXT[k].name}
              <small>{FREIGABE_TEXT[k].info}</small>
            </span>
            <input type="checkbox" role="switch" checked={teile[k]} disabled={warte} onChange={() => umschalten(k)} />
          </label>
        ))}
        <p className="hinweis">
          Standardmäßig ist alles aus. Geteilt wird, was in deinem Konto gespeichert ist; nichts davon wird kopiert.
        </p>
      </section>

      <button className="knopf gefahr" onClick={entfernen}>
        Als Freund entfernen
      </button>
    </Blatt>
  )
}

/** Veränderung in kg seit dem ersten Wert im Zeitraum */
function relativ(punkte: [string, number][]): [string, number][] {
  if (!punkte.length) return []
  const start = punkte[0][1]
  return punkte.map(([d, w]) => [d, Math.round((w - start) * 10) / 10])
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
  const kg = (n: number | null) => (n === null ? '–' : `${n > 0 ? '+' : n < 0 ? '−' : '±'}${fmt(Math.abs(n), 1)} kg`)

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

function FreundTagebuch(props: { daten: FreundDaten }) {
  const [tage, setTage] = useState(7)
  const [offen, setOffen] = useState<string | null>(heute())
  const eintraege = props.daten.tagebuch ?? []
  const sport = props.daten.sport ?? []
  const ziel = props.daten.ziel ?? null
  const h = heute()
  const liste = Array.from({ length: tage }, (_, i) => tagVerschieben(h, -i))

  return (
    <>
      <h3>Tagebuch</h3>
      <section className="karte liste-karte">
        {liste.map((d) => {
          const tag = eintraege.filter((e) => e.datum === d)
          const sp = sport.filter((s) => s.datum === d)
          const kcal = tag.reduce((s, e) => s + (Number(e.kcal) || 0), 0)
          const extra = sp.reduce((s, x) => s + (Number(x.kcal) || 0), 0)
          const aufgeklappt = offen === d
          return (
            <div key={d}>
              <button className="zeile" onClick={() => setOffen(aufgeklappt ? null : d)}>
                <span className="zeile-name">
                  {alsDatum(d).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })}
                </span>
                <span className="zeile-info">
                  {tag.length
                    ? `${fmt(kcal, 0)} kcal${ziel ? ` von ${fmt(ziel + extra, 0)}` : ''}${sp.length ? ` · Sport ${fmt(extra, 0)} kcal` : ''}`
                    : 'nichts eingetragen'}
                </span>
              </button>
              {aufgeklappt &&
                MAHLZEITEN.map((m) => {
                  const teil = tag.filter((e) => e.mahlzeit === m.id).sort((a, b) => (a.zeit ?? 0) - (b.zeit ?? 0))
                  if (!teil.length) return null
                  return (
                    <div key={m.id} className="tb-mahlzeit">
                      <small>{m.name}</small>
                      {teil.map((e, i) => (
                        <div className="eintrag fest" key={i}>
                          <span className="eintrag-name">
                            {e.name}
                            <small>{e.menge}</small>
                          </span>
                          <span className="eintrag-kcal">{fmt(Number(e.kcal) || 0, 0)}</span>
                        </div>
                      ))}
                    </div>
                  )
                })}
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
      {tage < 31 && (
        <button className="knopf zweit" onClick={() => setTage(31)}>
          Ältere Tage zeigen
        </button>
      )}
    </>
  )
}
