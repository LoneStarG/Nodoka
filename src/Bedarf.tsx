import { useState } from 'react'
import { QUELLEN } from './energie'
import { ArbeitstageFrage, FormelFrage, GeschlechtFrage, JahrFrage, KfaFrage, KoerperFrage, Rechnung, TagFrage } from './Fragen'
import { ZielFrage } from './ZielFrage'
import { ARBEIT_VORLAGEN, FREI_VORLAGEN, useProfilEntwurf } from './profil'
import { useDaten } from './store'
import { fmt } from './util'
import { ZIEL_QUELLEN } from './ziel'

/** Bedarfsrechner: Grundumsatz × Bewegungsfaktor aus dem echten Tagesablauf (alles auf einer Seite) */
export function Bedarf(props: { onZiel: (kcal: number, plan: number) => void }) {
  const gp = useDaten().einstellungen.gesundheit
  const entwurf = useProfilEntwurf()
  const { p, b } = entwurf
  const phase = p.geschlecht === 'w' ? gp?.phase : undefined
  const [tagArt, setTagArt] = useState<'arbeit' | 'frei'>('arbeit')
  const [gespeichert, setGespeichert] = useState(false)

  // Jede Änderung nach dem Speichern blendet die Meldung wieder aus
  const e = {
    ...entwurf,
    aendern: (neu: Parameters<typeof entwurf.aendern>[0]) => {
      entwurf.aendern(neu)
      setGespeichert(false)
    },
    eingeben: (...a: Parameters<typeof entwurf.eingeben>) => {
      entwurf.eingeben(...a)
      setGespeichert(false)
    },
  }

  const uebernehmen = () => {
    if (!b) return
    // Erst das Ziel: Die Abschnitte merken sich dabei den bisherigen Plan für frühere Tage
    props.onZiel(b.ziel, p.plan)
    e.speichern()
    setGespeichert(true)
  }

  return (
    <section className="karte">
      <h3>Bedarf ausrechnen</h3>
      <p className="hinweis">
        Alle Angaben auf einer Seite. Sport trägst du im Tagebuch extra ein, er erhöht dann das Ziel an dem Tag.
      </p>
      <GeschlechtFrage e={e} />
      <JahrFrage e={e} />
      <KoerperFrage e={e} />
      <ArbeitstageFrage e={e} />
      <div className="umschalter">
        <button className={tagArt === 'arbeit' ? 'an' : ''} onClick={() => setTagArt('arbeit')}>
          Arbeitstag
        </button>
        <button className={tagArt === 'frei' ? 'an' : ''} onClick={() => setTagArt('frei')}>
          Freier Tag
        </button>
      </div>
      {tagArt === 'arbeit' ? (
        <TagFrage
          key="a"
          titel="Dein Arbeitstag"
          vorlagen={ARBEIT_VORLAGEN}
          tag={p.arbeitstag}
          setTag={(t) => e.aendern({ arbeitstag: t })}
        />
      ) : (
        <TagFrage key="f" titel="Dein freier Tag" vorlagen={FREI_VORLAGEN} tag={p.freitag} setTag={(t) => e.aendern({ freitag: t })} />
      )}
      <KfaFrage e={e} />
      <FormelFrage e={e} />
      <ZielFrage e={e} phase={phase} />

      {e.zuViel ? (
        <p className="fehler">Bitte die Stunden prüfen: Ein Tag hat höchstens 24 Stunden.</p>
      ) : b ? (
        <>
          <Rechnung e={e} />
          <div className="reihe">
            <p className="ergebnis">
              {b.brauchbar ? (
                <>
                  <b>{fmt(b.ziel, 0)} kcal</b> pro Tag
                </>
              ) : (
                'Noch kein Tagesziel'
              )}
            </p>
            <button className="knopf" disabled={!b.brauchbar} onClick={uebernehmen}>
              Als Ziel übernehmen
            </button>
          </div>
          {gespeichert && <p className="hinweis">Angaben gespeichert. Das neue Ziel gilt ab heute, frühere Tage bleiben, wie sie waren.</p>}
        </>
      ) : (
        <p className="hinweis">Bitte Geburtsjahr, Größe und Gewicht eingeben.</p>
      )}
      <details>
        <summary className="hinweis">Quellen</summary>
        <ul className="quellen">
          {[...QUELLEN, ...ZIEL_QUELLEN].map((q) => (
            <li key={q}>{q}</li>
          ))}
        </ul>
      </details>
    </section>
  )
}
