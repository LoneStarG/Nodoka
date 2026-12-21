// Favoriten: Gruppen von Lebensmitteln, die oft zusammen gegessen werden
// (z. B. „Mein Frühstück"), und Rezepte schnell mit einer Portion eintragen.
import { useState } from 'react'
import { Blatt } from './Blatt'
import { Hinzufuegen } from './Hinzufuegen'
import { Menge, mengeText } from './Menge'
import { eintraegeSpeichern, gruppeLoeschen, gruppeSpeichern, holeDaten, lmSpeichern, useDaten } from './store'
import { MAHLZEITEN } from './types'
import type { Eintrag, Gruppe, GruppenTeil, Lebensmittel, Mahlzeit } from './types'
import { fmt, neueId, zahl } from './util'

function runde1(n: number): number {
  return Math.round(n * 10) / 10
}

/** Teil auf eine andere Anzahl umrechnen (kcal, Makros und Gramm wachsen mit) */
export function teilMitAnzahl(t: GruppenTeil, anzahl: number): GruppenTeil {
  const alt = t.anzahl && t.anzahl > 0 ? t.anzahl : 1
  if (anzahl === alt) return t
  const f = anzahl / alt
  const mal = (w?: number) => (w === undefined ? undefined : runde1(w * f))
  const gramm = mal(t.gramm)
  const einheit = t.einheit ?? 'Portion'
  return {
    ...t,
    anzahl,
    kcal: Math.round(t.kcal * f),
    e: mal(t.e),
    f: mal(t.f),
    kh: mal(t.kh),
    ...(gramm === undefined ? {} : { gramm }),
    menge: mengeText(anzahl, einheit, gramm, t.basis ?? (einheit === 'ml' ? 'ml' : 'g')),
  }
}

/** Aus Tagebuch-Einträgen eine Gruppe bauen */
export function gruppeAusEintraegen(eintraege: Eintrag[], name: string, mahlzeit?: Mahlzeit): Gruppe {
  const lms = new Map(holeDaten().lebensmittel.map((x) => [x.id, x]))
  const teile = eintraege.map((e): GruppenTeil => {
    const { id: _id, datum: _d, mahlzeit: _m, zeit: _z, ...rest } = e
    const lm = e.lmId ? lms.get(e.lmId) : undefined
    return { ...rest, ...(lm && !lm.nurPortion ? { basis: lm.basis } : {}) }
  })
  return { id: neueId(), name, mahlzeit, teile, genutzt: 0, zuletzt: Date.now() }
}

/** Teile als Tagebuch-Einträge speichern */
function teileEintragen(teile: GruppenTeil[], datum: string, mahlzeit: Mahlzeit) {
  const jetzt = Date.now()
  eintraegeSpeichern(
    teile.map(({ basis: _b, ...t }, i) => ({ ...t, id: neueId(), datum, mahlzeit, zeit: jetzt + i })),
  )
}

/** Rezept (oder anderes Lebensmittel) direkt mit einer Portion eintragen */
export function portionEintragen(lm: Lebensmittel, datum: string, mahlzeit: Mahlzeit) {
  const u = lm.einheiten[0] ?? { name: lm.basis, gramm: 100 }
  const gramm = u.gramm
  const anteil = (w?: number) => (w === undefined ? undefined : runde1((gramm * w) / 100))
  const jetzt = Date.now()
  eintraegeSpeichern([
    {
      id: neueId(),
      datum,
      mahlzeit,
      name: lm.name,
      menge: mengeText(1, u.name, lm.nurPortion ? undefined : gramm, lm.basis),
      kcal: Math.round((gramm * lm.kcal100) / 100),
      e: anteil(lm.e100),
      f: anteil(lm.f100),
      kh: anteil(lm.kh100),
      ...(lm.nurPortion ? {} : { gramm: runde1(gramm) }),
      lmId: lm.id,
      einheit: u.name,
      anzahl: 1,
      zeit: jetzt,
    },
  ])
  lmSpeichern({ ...lm, genutzt: lm.genutzt + 1, zuletzt: jetzt, letzteMenge: { einheit: u.name, anzahl: 1 } })
}

export function gruppeKcal(g: Gruppe): number {
  return g.teile.reduce((s, t) => s + t.kcal, 0)
}

/** Zeile für eine Gruppe in Listen */
export function GruppenZeile(props: { gruppe: Gruppe; onClick: () => void }) {
  const g = props.gruppe
  return (
    <button className="zeile" onClick={props.onClick}>
      <span className="zeile-name">★ {g.name}</span>
      <span className="zeile-info">
        {fmt(gruppeKcal(g), 0)} kcal · {g.teile.map((t) => t.name).join(', ')}
      </span>
    </button>
  )
}

/** Zeile für ein Rezept mit Knopf „+ Portion" */
export function RezeptZeile(props: { lm: Lebensmittel; onClick: () => void; onPortion: () => void }) {
  const { lm } = props
  const u = lm.einheiten[0]
  const kcal = u ? (u.gramm * lm.kcal100) / 100 : lm.kcal100
  return (
    <div className="zeile mit-knopf">
      <button className="zeile-text" onClick={props.onClick}>
        <span className="zeile-name">{lm.name}</span>
        <span className="zeile-info">
          {fmt(kcal, 0)} kcal pro {u?.name ?? '100 g'}
        </span>
      </button>
      <button className="portion-knopf" onClick={props.onPortion} aria-label={`1 Portion ${lm.name} eintragen`}>
        + 1 Portion
      </button>
    </div>
  )
}

interface Zeile {
  teil: GruppenTeil
  an: boolean
  anzahlText: string
}

/** Gruppe antippen: alles ist vorausgewählt, einzelne Teile abwählen oder Menge ändern, dann eintragen */
export function GruppeEintragen(props: {
  gruppe: Gruppe
  datum: string
  mahlzeit: Mahlzeit
  onZurueck: () => void
  onFertig: () => void
}) {
  const g = useDaten().gruppen.find((x) => x.id === props.gruppe.id) ?? props.gruppe
  const neueZeilen = (gr: Gruppe): Zeile[] =>
    gr.teile.map((t) => ({ teil: t, an: true, anzahlText: fmt(t.anzahl ?? 1, 2) }))
  const [zeilen, setZeilen] = useState<Zeile[]>(() => neueZeilen(g))
  const [mz, setMz] = useState<Mahlzeit>(props.mahlzeit)
  const [merken, setMerken] = useState(false)
  const [bearbeiten, setBearbeiten] = useState(false)

  if (bearbeiten)
    return (
      <GruppeEditor
        gruppe={g}
        onZurueck={() => setBearbeiten(false)}
        onGespeichert={(neu) => {
          setZeilen(neueZeilen(neu))
          setBearbeiten(false)
        }}
        onGeloescht={props.onZurueck}
      />
    )

  const ergebnis = zeilen.map((z) => {
    const a = zahl(z.anzahlText)
    return { ...z, ok: a > 0, teil: a > 0 ? teilMitAnzahl(z.teil, a) : z.teil }
  })
  const gewaehlt = ergebnis.filter((z) => z.an && z.ok)
  const kcal = gewaehlt.reduce((s, z) => s + z.teil.kcal, 0)
  const geaendert = ergebnis.some((z, i) => !z.an || z.teil !== g.teile[i])
  const setze = (i: number, teil: Partial<Zeile>) => setZeilen(zeilen.map((z, j) => (j === i ? { ...z, ...teil } : z)))
  const schritt = (i: number, richtung: number) => {
    const z = zeilen[i]
    const a = zahl(z.anzahlText)
    const basis = z.teil.einheit === z.teil.basis
    const s = basis ? 10 : a % 1 !== 0 || (a <= 1 && richtung < 0) ? 0.5 : 1
    const n = (a > 0 ? a : 0) + richtung * s
    if (n > 0) setze(i, { anzahlText: fmt(n, 2), an: true })
  }

  const eintragen = () => {
    if (!gewaehlt.length) return
    teileEintragen(
      gewaehlt.map((z) => z.teil),
      props.datum,
      mz,
    )
    const jetzt = Date.now()
    gruppeSpeichern({
      ...g,
      ...(merken && geaendert ? { teile: gewaehlt.map((z) => z.teil) } : {}),
      genutzt: g.genutzt + 1,
      zuletzt: jetzt,
    })
    props.onFertig()
  }

  return (
    <Blatt
      titel={g.name}
      onZurueck={props.onZurueck}
      aktion={
        <button className="text-knopf" onClick={() => setBearbeiten(true)}>
          Bearbeiten
        </button>
      }
    >
      <p className="hinweis">Häkchen weg = heute nicht dabei. Mit − und + änderst du nur die Menge für heute.</p>
      <div className="liste">
        {ergebnis.map((z, i) => (
          <div className={z.an ? 'g-teil' : 'g-teil aus'} key={i}>
            <label className="g-wahl">
              <input type="checkbox" checked={z.an} onChange={(e) => setze(i, { an: e.target.checked })} />
              <span className="eintrag-name">
                {z.teil.name}
                <small>{z.ok ? z.teil.menge : 'Anzahl fehlt'}</small>
              </span>
            </label>
            <div className="g-menge">
              <button onClick={() => schritt(i, -1)} aria-label={`${z.teil.name}: weniger`}>
                −
              </button>
              <input
                inputMode="decimal"
                value={z.anzahlText}
                onChange={(e) => setze(i, { anzahlText: e.target.value, an: true })}
                onFocus={(e) => e.target.select()}
                aria-label={`${z.teil.name}: Anzahl`}
              />
              <button onClick={() => schritt(i, 1)} aria-label={`${z.teil.name}: mehr`}>
                +
              </button>
            </div>
            <span className="eintrag-kcal">{z.an && z.ok ? fmt(z.teil.kcal, 0) : '–'}</span>
          </div>
        ))}
      </div>

      <h3>Mahlzeit</h3>
      <div className="chips">
        {MAHLZEITEN.map((m) => (
          <button key={m.id} className={m.id === mz ? 'chip an' : 'chip'} onClick={() => setMz(m.id)}>
            {m.name}
          </button>
        ))}
      </div>

      {geaendert && (
        <label className="haken">
          <input type="checkbox" checked={merken} onChange={(e) => setMerken(e.target.checked)} />
          Änderungen auch in der Gruppe speichern (sonst nur für heute)
        </label>
      )}

      <button className="knopf gross" onClick={eintragen} disabled={!gewaehlt.length}>
        {gewaehlt.length === 1 ? '1 Teil' : `${gewaehlt.length} Teile`} eintragen · {fmt(kcal, 0)} kcal
      </button>
    </Blatt>
  )
}

/** Gruppe anlegen oder ändern: Name, Teile entfernen, ändern oder hinzufügen */
export function GruppeEditor(props: {
  gruppe: Gruppe
  neu?: boolean
  onZurueck: () => void
  onGespeichert: (g: Gruppe) => void
  onGeloescht?: () => void
}) {
  const daten = useDaten()
  const g = props.gruppe
  const [name, setName] = useState(g.name)
  const [teile, setTeile] = useState<GruppenTeil[]>(g.teile)
  const [waehlen, setWaehlen] = useState(false)
  const [aendere, setAendere] = useState<{ i: number; lm: Lebensmittel } | null>(null)
  const [fehler, setFehler] = useState('')

  if (waehlen)
    return (
      <Hinzufuegen
        modus="teil"
        datum=""
        mahlzeit={g.mahlzeit ?? 'frueh'}
        onZurueck={() => setWaehlen(false)}
        onTeil={(t) => {
          setTeile([...teile, t])
          setWaehlen(false)
        }}
      />
    )

  if (aendere)
    return (
      <Menge
        lm={aendere.lm}
        modus="teil"
        datum=""
        mahlzeit={g.mahlzeit ?? 'frueh'}
        bearbeiteTeil={teile[aendere.i]}
        onZurueck={() => setAendere(null)}
        onFertig={() => setAendere(null)}
        onTeil={(t) => {
          setTeile(teile.map((x, j) => (j === aendere.i ? t : x)))
          setAendere(null)
        }}
      />
    )

  const kcal = teile.reduce((s, t) => s + t.kcal, 0)
  const lmVon = (t: GruppenTeil) => (t.lmId ? daten.lebensmittel.find((x) => x.id === t.lmId) : undefined)

  const speichern = () => {
    if (!name.trim()) return setFehler('Bitte einen Namen eingeben, z. B. „Mein Frühstück".')
    if (!teile.length) return setFehler('Bitte mindestens ein Lebensmittel hinzufügen.')
    const neu = { ...g, name: name.trim(), teile }
    gruppeSpeichern(neu)
    props.onGespeichert(neu)
  }

  return (
    <Blatt titel={props.neu ? 'Als Favorit speichern' : 'Favorit bearbeiten'} onZurueck={props.onZurueck}>
      <label className="feld">
        <span>Name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Mein Frühstück" />
      </label>

      <h3>Enthält</h3>
      {teile.map((t, i) => {
        const lm = lmVon(t)
        return (
          <div className="eintrag fest" key={i}>
            <button
              className="eintrag-name g-text"
              onClick={() => lm && setAendere({ i, lm })}
              disabled={!lm}
              aria-label={lm ? `${t.name}: Menge ändern` : undefined}
            >
              {t.name}
              <small>{t.menge}</small>
            </button>
            <span className="eintrag-kcal">{fmt(t.kcal, 0)}</span>
            <button className="mini" onClick={() => setTeile(teile.filter((_, j) => j !== i))} aria-label={`${t.name} entfernen`}>
              ✕
            </button>
          </div>
        )
      })}
      <button className="knopf zweit" onClick={() => setWaehlen(true)}>
        + Lebensmittel hinzufügen
      </button>
      {teile.length > 0 && (
        <div className="karte summe">
          <div>
            <span>Zusammen</span>
            <b>{fmt(kcal, 0)} kcal</b>
          </div>
        </div>
      )}

      {fehler && <p className="fehler">{fehler}</p>}
      <button className="knopf gross" onClick={speichern}>
        {props.neu ? 'Favorit speichern' : 'Speichern'}
      </button>
      {!props.neu && (
        <button
          className="knopf gefahr"
          onClick={() => {
            if (confirm(`Favorit „${g.name}" löschen? Bereits eingetragene Tage bleiben erhalten.`)) {
              gruppeLoeschen(g.id)
              ;(props.onGeloescht ?? props.onZurueck)()
            }
          }}
        >
          Favorit löschen
        </button>
      )}
    </Blatt>
  )
}
