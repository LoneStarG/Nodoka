import { useCallback, useEffect, useState } from 'react'
import { Blatt, kurzinfo } from './Blatt'
import { vorschlaegeListe, vorschlagAblehnen, vorschlagUebernehmen } from './gemeinsam'
import type { Vorschlag } from './gemeinsam'
import { LmEditor } from './LmEditor'
import type { Lebensmittel } from './types'
import { fmt } from './util'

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
      {fehler && <p className="fehler">{fehler}</p>}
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
    </Blatt>
  )
}
