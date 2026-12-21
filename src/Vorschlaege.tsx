import { useCallback, useEffect, useRef, useState } from 'react'
import { Blatt, kurzinfo } from './Blatt'
import { vorschlaegeListe, vorschlagAblehnen, vorschlagUebernehmen } from './gemeinsam'
import type { Vorschlag } from './gemeinsam'
import { LmEditor } from './LmEditor'
import { alsTabelle, auffaellig, planLesen } from './pruefdatei'
import type { Pruefplan } from './pruefdatei'
import type { Lebensmittel } from './types'
import { dateiSpeichern, fmt, heute } from './util'

function werte(lm: Lebensmittel): string {
  const g = (n: number | undefined) => (n === undefined ? '–' : `${fmt(n)} g`)
  return `${fmt(lm.kcal100, 0)} kcal · Eiweiß ${g(lm.e100)} · Fett ${g(lm.f100)} · Kohlenhydrate ${g(lm.kh100)} (je 100 ${lm.basis})`
}

function einheiten(lm: Lebensmittel): string {
  return lm.einheiten.map((u) => `${u.name} = ${fmt(u.gramm)} ${lm.basis}`).join(', ')
}

/** Nur für die Verwaltung: Was andere angelegt haben, bevor es für alle sichtbar wird */
export function Vorschlaege(props: { onZurueck: () => void }) {
  const [liste, setListe] = useState<Vorschlag[] | null>(null)
  const [fehler, setFehler] = useState('')
  const [warte, setWarte] = useState(false)
  const [offen, setOffen] = useState<string | null>(null)
  const [bearbeiten, setBearbeiten] = useState<Vorschlag | null>(null)
  const [plan, setPlan] = useState<Pruefplan | null>(null)
  const [meldung, setMeldung] = useState('')
  const datei = useRef<HTMLInputElement>(null)

  const laden = useCallback(async () => {
    const r = await vorschlaegeListe()
    if (r.ok) setListe(r.wert)
    else setFehler(r.fehler)
  }, [])

  useEffect(() => {
    void laden()
  }, [laden])

  const aktion = async (p: ReturnType<typeof vorschlagAblehnen>) => {
    setWarte(true)
    setFehler('')
    const r = await p
    if (!r.ok) setFehler(r.fehler)
    await laden()
    setWarte(false)
  }

  const dateiLesen = async (f: File) => {
    setMeldung('')
    setFehler('')
    setPlan(null)
    // frisch holen: seit dem Herunterladen kann sich etwas geändert haben
    const [text, r] = await Promise.all([f.text(), vorschlaegeListe()])
    if (!r.ok) return setFehler(r.fehler)
    setListe(r.wert)
    const p = planLesen(text, r.wert)
    if (p) setPlan(p)
    else setFehler('Das ist keine Prüfliste aus dem Kcal-Tracker.')
  }

  const planAusfuehren = async (p: Pruefplan) => {
    setPlan(null)
    setWarte(true)
    setFehler('')
    let gut = 0
    const schlecht: string[] = []
    for (const { v, lm } of p.uebernehmen) {
      const r = await vorschlagUebernehmen(v, lm)
      if (r.ok) gut++
      else schlecht.push(`${lm.name}: ${r.fehler}`)
    }
    for (const v of p.ablehnen) {
      const r = await vorschlagAblehnen(v.id)
      if (r.ok) gut++
      else schlecht.push(`${v.lm.name}: ${r.fehler}`)
    }
    setMeldung(`${gut} erledigt.`)
    await laden()
    if (schlecht.length) setFehler(`Nicht geklappt: ${schlecht.join(' · ')}`)
    setWarte(false)
  }

  if (bearbeiten)
    return (
      <LmEditor
        lm={bearbeiten.lm}
        titel="Prüfen und korrigieren"
        hinweis="Mit „Speichern“ wird es mit diesen Werten für alle übernommen."
        nichtTeilen
        onZurueck={() => setBearbeiten(null)}
        onSpeichern={(lm) => {
          setBearbeiten(null)
          void aktion(vorschlagUebernehmen(bearbeiten, lm))
        }}
      />
    )

  return (
    <Blatt titel="Neue Lebensmittel prüfen" onZurueck={props.onZurueck}>
      <p className="hinweis">
        Das haben Nutzer selbst angelegt oder korrigiert. Für alle sichtbar wird es erst, wenn du es übernimmst.
      </p>
      {meldung && <p className="hinweis kasten">{meldung}</p>}
      {fehler && <p className="fehler">{fehler}</p>}
      {plan && (
        <section className="karte">
          <h3>Aus der Datei</h3>
          <p>
            {plan.uebernehmen.length} übernehmen, {plan.ablehnen.length} ablehnen, {plan.ohne} ohne Entscheidung
          </p>
          {plan.fehler.map((t) => (
            <p className="fehler" key={t}>
              {t}
            </p>
          ))}
          <div className="reihe">
            <button
              className="knopf"
              disabled={warte || !(plan.uebernehmen.length + plan.ablehnen.length)}
              onClick={() => void planAusfuehren(plan)}
            >
              Jetzt ausführen
            </button>
            <button className="text-knopf" onClick={() => setPlan(null)}>
              Abbrechen
            </button>
          </div>
        </section>
      )}
      {!liste && !fehler && <p className="hinweis mitte">Lädt …</p>}
      {liste && !liste.length && <p className="hinweis kasten">Alles geprüft, gerade ist nichts offen.</p>}
      <div className="liste">
        {liste?.map((v) => {
          const auf = offen === v.id
          const korrektur = v.vorhanden && v.lm.barcode
          return (
            <div key={v.id} className="vorschlag">
              <button className="zeile" aria-expanded={auf} onClick={() => setOffen(auf ? null : v.id)}>
                <span className="zeile-name">
                  {v.lm.name}
                  {v.lm.marke ? <span className="marke"> · {v.lm.marke}</span> : null}
                </span>
                <span className="zeile-info">
                  {auffaellig(v.lm).length > 0 && '⚠ '}
                  {korrektur ? 'Korrektur' : 'Neu'} · {kurzinfo(v.lm)}
                </span>
              </button>
              {auf && (
                <div className="vorschlag-mehr">
                  <p className="hinweis">
                    {werte(v.lm)}
                    {v.lm.einheiten.length > 0 && (
                      <>
                        <br />
                        Einheiten: {einheiten(v.lm)}
                      </>
                    )}
                    <br />
                    {v.lm.barcode ? `Strichcode ${v.lm.barcode}` : 'Ohne Strichcode'} · vom{' '}
                    {new Date(v.geaendert).toLocaleDateString('de-DE')}
                  </p>
                  {auffaellig(v.lm).map((t) => (
                    <p className="fehler" key={t}>
                      ⚠ {t}
                    </p>
                  ))}
                  {v.vorhanden && (
                    <p className="hinweis kasten">
                      {korrektur ? 'Wird ersetzt: ' : 'Gibt es schon mit gleichem Namen: '}
                      {v.vorhanden.name}, {werte(v.vorhanden)}
                      {v.vorhanden.einheiten.length > 0 && ` · ${einheiten(v.vorhanden)}`}
                    </p>
                  )}
                  <div className="reihe">
                    <button className="knopf klein" disabled={warte} onClick={() => aktion(vorschlagUebernehmen(v, v.lm))}>
                      Übernehmen
                    </button>
                    <button className="text-knopf" disabled={warte} onClick={() => setBearbeiten(v)}>
                      Korrigieren
                    </button>
                    <button className="text-knopf rot" disabled={warte} onClick={() => aktion(vorschlagAblehnen(v.id))}>
                      Ablehnen
                    </button>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>

      <h3>Als Tabelle am PC prüfen</h3>
      <section className="karte">
        <p className="hinweis">
          Die Tabelle lässt sich mit Excel öffnen oder einer KI zum Prüfen geben. In der Spalte „entscheidung“ steht danach
          „ja“ oder „nein“, leer heißt später. Werte darfst du direkt in der Tabelle korrigieren.
          {liste && liste.length >= 200 && ' Es sind immer höchstens 200 auf einmal; der Rest kommt danach.'}
        </p>
        <button
          className="knopf zweit"
          disabled={!liste?.length}
          onClick={() => liste && dateiSpeichern(`kcal-tracker-pruefliste-${heute()}.csv`, alsTabelle(liste), 'text/csv;charset=utf-8')}
        >
          Tabelle herunterladen
        </button>
        <button className="knopf zweit" disabled={warte} onClick={() => datei.current?.click()}>
          Geprüfte Tabelle einspielen
        </button>
        <input
          ref={datei}
          type="file"
          accept=".csv,text/csv"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void dateiLesen(f)
            e.target.value = ''
          }}
        />
      </section>
    </Blatt>
  )
}
