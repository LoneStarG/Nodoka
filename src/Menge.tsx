import { useState } from 'react'
import { Blatt } from './Blatt'
import { LmEditor } from './LmEditor'
import { MahlzeitWahl } from './MahlzeitenAnpassen'
import { haushaltsmasse } from './masse'
import { eintragLoeschen, eintragSpeichern, holeDaten, lmSpeichern } from './store'
import type { Einheit, Eintrag, GruppenTeil, Lebensmittel, Mahlzeit, Zutat } from './types'
import { fmt, neueId, zahl } from './util'

interface Props {
  lm: Lebensmittel
  /** eintrag = ins Tagebuch, zutat = für ein Rezept, teil = für eine Favoriten-Gruppe */
  modus: 'eintrag' | 'zutat' | 'teil'
  datum: string
  mahlzeit: Mahlzeit
  bearbeite?: Eintrag
  /** Teil einer Favoriten-Gruppe, dessen Menge geändert wird */
  bearbeiteTeil?: GruppenTeil
  /** Zutat eines Rezepts, deren Menge geändert wird */
  bearbeiteZutat?: Zutat
  /** Bekommt die gewählte Mahlzeit, sie lässt sich hier noch ändern */
  onFertig: (mahlzeit: Mahlzeit) => void
  onZurueck: () => void
  onZutat?: (z: Zutat) => void
  onTeil?: (t: GruppenTeil) => void
}

/** Text wie „2 × Scheibe (24 g)" */
export function mengeText(anzahl: number, einheit: string, gramm: number | undefined, basis: 'g' | 'ml' | undefined) {
  if (gramm === undefined) return `${fmt(anzahl, 2)} × ${einheit}`
  if (einheit === basis) return `${fmt(anzahl, 0)} ${basis}`
  return `${fmt(anzahl, 2)} × ${einheit} (${fmt(gramm, gramm < 10 ? 1 : 0)} ${basis ?? 'g'})`
}

/** Wählbare Einheiten: eigene, dann Haushaltsmaße (EL, TL …), dann g/ml */
export function optionenVon(lm: Lebensmittel): Einheit[] {
  if (lm.nurPortion) return lm.einheiten.length ? lm.einheiten : [{ name: 'Portion', gramm: 100 }]
  return [...lm.einheiten, ...haushaltsmasse(lm).einheiten, { name: lm.basis, gramm: 1 }]
}

function startMenge(lm: Lebensmittel, bearbeite?: { einheit?: string; anzahl?: number }): { einheit: string; anzahl: number } {
  const opt = optionenVon(lm)
  const gibt = (n?: string) => opt.some((o) => o.name === n)
  if (bearbeite?.einheit && bearbeite.anzahl && gibt(bearbeite.einheit))
    return { einheit: bearbeite.einheit, anzahl: bearbeite.anzahl }
  if (lm.letzteMenge && gibt(lm.letzteMenge.einheit)) return lm.letzteMenge
  if (lm.nurPortion) return { einheit: opt[0].name, anzahl: 1 }
  // Eine ganze Packung ist selten die gegessene Menge → nicht als Vorschlag nehmen
  const erste = lm.einheiten.find((u) => u.name !== 'Packung')
  return erste ? { einheit: erste.name, anzahl: 1 } : { einheit: lm.basis, anzahl: 100 }
}

/** Bisherige Menge einer Zutat; passt die Einheit nicht mehr (oder fehlt sie bei älteren Rezepten), in Gramm */
function zutatMenge(lm: Lebensmittel, z: Zutat): { einheit: string; anzahl: number } {
  const opt = optionenVon(lm)
  const u = opt.find((o) => o.name === z.einheit)
  if (u && z.anzahl && Math.abs(z.anzahl * u.gramm - z.gramm) < 0.01) return { einheit: u.name, anzahl: z.anzahl }
  if (lm.nurPortion) return { einheit: opt[0].name, anzahl: z.gramm / opt[0].gramm }
  return { einheit: lm.basis, anzahl: z.gramm }
}

function runde1(n: number): number {
  return Math.round(n * 10) / 10
}

/** Menge wählen (Gramm, Portion oder eigene Einheit) und eintragen */
export function Menge(props: Props) {
  const [lm, setLm] = useState(props.lm)
  const start = props.bearbeiteZutat
    ? zutatMenge(props.lm, props.bearbeiteZutat)
    : startMenge(props.lm, props.bearbeite ?? props.bearbeiteTeil)
  const [einheit, setEinheit] = useState(start.einheit)
  const [anzahlText, setAnzahlText] = useState(fmt(start.anzahl, 2))
  const [mz, setMz] = useState<Mahlzeit>(props.bearbeite?.mahlzeit ?? props.mahlzeit)
  const [neu, setNeu] = useState(false)
  const [neuName, setNeuName] = useState('')
  const [neuGramm, setNeuGramm] = useState('')
  const [editor, setEditor] = useState(false)
  const [masseOffen, setMasseOffen] = useState(false)

  const optionen = optionenVon(lm)
  const masse = haushaltsmasse(lm)
  const istMass = (name: string) => masse.einheiten.some((m) => m.name === name)
  const gewaehlt = optionen.find((o) => o.name === einheit) ?? optionen[0]
  const istBasis = !lm.nurPortion && gewaehlt.name === lm.basis
  const anzahl = zahl(anzahlText)
  const gueltig = anzahl > 0
  const gramm = gueltig ? anzahl * gewaehlt.gramm : 0
  const kcal = (gramm * lm.kcal100) / 100
  // Bei unbekannten Lebensmitteln erst auf Wunsch zeigen: „1 EL Banane" braucht kaum jemand
  const zeigeMasse = masse.sicher || masseOffen || istMass(gewaehlt.name)
  const existiert = holeDaten().lebensmittel.some((x) => x.id === lm.id)

  const waehle = (o: Einheit) => {
    setEinheit(o.name)
    setAnzahlText(!lm.nurPortion && o.name === lm.basis ? '100' : '1')
  }

  const schritt = (richtung: number) => {
    const s = istBasis ? 10 : anzahl % 1 !== 0 || (anzahl <= 1 && richtung < 0) ? 0.5 : 1
    const n = (gueltig ? anzahl : 0) + richtung * s
    if (n > 0) setAnzahlText(fmt(n, 2))
  }

  const einheitDazu = () => {
    const gr = zahl(neuGramm)
    const n = neuName.trim()
    if (!n || !(gr > 0) || n === 'g' || n === 'ml') return
    const neuLm = { ...lm, einheiten: [...lm.einheiten.filter((u) => u.name !== n), { name: n, gramm: gr }] }
    setLm(neuLm)
    if (existiert) lmSpeichern(neuLm)
    setEinheit(n)
    setAnzahlText('1')
    setNeu(false)
    setNeuName('')
    setNeuGramm('')
  }

  const speichern = () => {
    if (!gueltig) return
    const anteil = (wert?: number) => (wert === undefined ? undefined : runde1((gramm * wert) / 100))
    if (props.modus === 'zutat') {
      if (existiert) lmSpeichern(lm)
      props.onZutat?.({
        name: lm.name,
        gramm,
        kcal100: lm.kcal100,
        e100: lm.e100,
        f100: lm.f100,
        kh100: lm.kh100,
        lmId: lm.id || undefined,
        einheit: gewaehlt.name,
        anzahl,
      })
      return
    }
    const teil: GruppenTeil = {
      name: lm.name,
      menge: mengeText(anzahl, gewaehlt.name, lm.nurPortion ? undefined : gramm, lm.basis),
      kcal: Math.round(kcal),
      e: anteil(lm.e100),
      f: anteil(lm.f100),
      kh: anteil(lm.kh100),
      ...(lm.nurPortion ? {} : { gramm: runde1(gramm) }),
      lmId: lm.id,
      einheit: gewaehlt.name,
      anzahl,
    }
    if (props.modus === 'teil') {
      if (existiert) lmSpeichern(lm)
      else lmSpeichern({ ...lm, zuletzt: Date.now() })
      props.onTeil?.({ ...teil, basis: lm.basis })
      return
    }
    const jetzt = Date.now()
    if (!props.bearbeite)
      lmSpeichern({ ...lm, genutzt: lm.genutzt + 1, zuletzt: jetzt, letzteMenge: { einheit: gewaehlt.name, anzahl } })
    else if (existiert) lmSpeichern(lm)
    eintragSpeichern({
      ...teil,
      id: props.bearbeite?.id ?? neueId(),
      datum: props.bearbeite?.datum ?? props.datum,
      mahlzeit: mz,
      zeit: props.bearbeite?.zeit ?? jetzt,
    })
    props.onFertig(mz)
  }

  if (editor)
    return (
      <LmEditor
        lm={lm}
        titel="Werte anpassen"
        onZurueck={() => setEditor(false)}
        onSpeichern={(neuLm) => {
          setLm(neuLm)
          if (existiert) lmSpeichern(neuLm)
          const s = startMenge({ ...neuLm, letzteMenge: undefined })
          setEinheit(s.einheit)
          setAnzahlText(fmt(s.anzahl, 2))
          setEditor(false)
        }}
      />
    )

  const hatMakros = lm.e100 !== undefined || lm.f100 !== undefined || lm.kh100 !== undefined

  return (
    <Blatt
      titel={props.bearbeite ? 'Eintrag ändern' : props.bearbeiteZutat ? 'Zutat ändern' : props.modus === 'zutat' ? 'Zutat' : props.modus === 'teil' ? 'Zur Gruppe' : 'Menge'}
      onZurueck={props.onZurueck}
      aktion={
        <button className="text-knopf" onClick={() => setEditor(true)}>
          Werte anpassen
        </button>
      }
    >
      <div className="menge-kopf">
        <div className="menge-name">{lm.name}</div>
        {lm.marke && <div className="marke">{lm.marke}</div>}
        <div className="menge-kcal">
          {fmt(kcal, 0)} <small>kcal</small>
        </div>
        {hatMakros && gueltig && (
          <div className="makros">
            {lm.e100 !== undefined && <span>Eiweiß {fmt((gramm * lm.e100) / 100)} g</span>}
            {lm.f100 !== undefined && <span>Fett {fmt((gramm * lm.f100) / 100)} g</span>}
            {lm.kh100 !== undefined && <span>Kohlenh. {fmt((gramm * lm.kh100) / 100)} g</span>}
          </div>
        )}
      </div>

      <h3>Einheit</h3>
      <div className="chips">
        {optionen.filter((o) => zeigeMasse || !istMass(o.name)).map((o) => (
          <button key={o.name} className={o.name === gewaehlt.name ? 'chip an' : 'chip'} onClick={() => waehle(o)}>
            {o.name}
            {!lm.nurPortion && o.name !== lm.basis && <small> {fmt(o.gramm)} {lm.basis}</small>}
          </button>
        ))}
        {!zeigeMasse && (
          <button className="chip neu" onClick={() => setMasseOffen(true)}>
            EL, TL …
          </button>
        )}
        {!lm.nurPortion && (
          <button className="chip neu" onClick={() => setNeu(!neu)}>
            + eigene
          </button>
        )}
      </div>
      {neu && (
        <div className="reihe kasten">
          <input value={neuName} onChange={(e) => setNeuName(e.target.value)} placeholder="z. B. Scheibe" />
          <input
            className="kurz"
            inputMode="decimal"
            value={neuGramm}
            onChange={(e) => setNeuGramm(e.target.value)}
            placeholder={lm.basis}
          />
          <button className="knopf" onClick={einheitDazu} disabled={!neuName.trim() || !(zahl(neuGramm) > 0)}>
            OK
          </button>
        </div>
      )}

      {istMass(gewaehlt.name) && (
        <p className="hinweis">
          {masse.sicher ? 'Durchschnittswert' : 'Grob geschätzt'}
          {gewaehlt.name === 'EL' || gewaehlt.name === 'TL' ? ', Löffel gestrichen voll' : gewaehlt.name === 'Tasse' ? ', Tasse mit 200 ml' : ''}
          . Passt das Gewicht nicht, leg unter „+ eigene" „{gewaehlt.name}" mit deinem Wert an.
        </p>
      )}

      <h3>Anzahl</h3>
      <div className="zaehler">
        <button onClick={() => schritt(-1)} aria-label="weniger">
          −
        </button>
        <input
          inputMode="decimal"
          value={anzahlText}
          onChange={(e) => setAnzahlText(e.target.value)}
          onFocus={(e) => e.target.select()}
          aria-label="Anzahl"
        />
        <button onClick={() => schritt(1)} aria-label="mehr">
          +
        </button>
      </div>
      {!istBasis && !lm.nurPortion && gueltig && (
        <p className="hinweis mitte">
          = {fmt(gramm, gramm < 10 ? 1 : 0)} {lm.basis}
        </p>
      )}

      {props.modus === 'eintrag' && <MahlzeitWahl datum={props.bearbeite?.datum ?? props.datum} wert={mz} onWahl={setMz} />}

      <button className="knopf gross" onClick={speichern} disabled={!gueltig}>
        {props.bearbeite
          ? 'Speichern'
          : props.modus === 'zutat'
            ? props.bearbeiteZutat
              ? 'Übernehmen'
              : 'Zutat hinzufügen'
            : props.modus === 'teil'
              ? props.bearbeiteTeil
                ? 'Übernehmen'
                : 'Zur Gruppe hinzufügen'
              : 'Eintragen'}
      </button>
      {props.bearbeite && (
        <button
          className="knopf gefahr"
          onClick={() => {
            eintragLoeschen(props.bearbeite!.id)
            props.onFertig(mz)
          }}
        >
          Eintrag löschen
        </button>
      )}
    </Blatt>
  )
}
