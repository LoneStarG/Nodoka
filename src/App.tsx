import { lazy, Suspense, useEffect, useState } from 'react'
import { useUngelesen } from './freunde'
import { Heute } from './Heute'
import { Hinzufuegen } from './Hinzufuegen'
import { PasswortNeu } from './Konto'
import { Mehr } from './Mehr'
import { MeineLebensmittel, Rezepte } from './Meine'
import { adresseAufraeumen, codeAusAdresse } from './rezept'
import { RezeptEmpfangen } from './RezeptTeilen'
import { useDaten } from './store'
import { useSync } from './sync'
import { Verlauf } from './Verlauf'
import type { Mahlzeit } from './types'
import { heute, mahlzeitJetzt } from './util'

type Reiter = 'heute' | 'verlauf' | 'gesundheit' | 'lm' | 'rezepte' | 'mehr'

// Erst beim Öffnen laden (Kategorien-Zuordnung, Auswertung)
const Gesundheit = lazy(() => import('./Gesundheit'))

const REITER: { id: Reiter; name: string; bild: string }[] = [
  { id: 'heute', name: 'Tagebuch', bild: '◔' },
  { id: 'verlauf', name: 'Verlauf', bild: '↗' },
  { id: 'gesundheit', name: 'Gesundheit', bild: '♡' },
  { id: 'lm', name: 'Lebensmittel', bild: '☰' },
  { id: 'rezepte', name: 'Rezepte', bild: '♨' },
  { id: 'mehr', name: 'Mehr', bild: '⚙' },
]

export function App() {
  const [reiter, setReiter] = useState<Reiter>('heute')
  const [datum, setDatum] = useState(heute())
  const [hinzu, setHinzu] = useState<{ mahlzeit: Mahlzeit } | null>(null)
  const { passwortNeu } = useSync()
  const gesundheitAus = !!useDaten().einstellungen.gesundheit?.aus
  const reiterListe = REITER.filter((r) => r.id !== 'gesundheit' || !gesundheitAus)
  const ungelesen = useUngelesen()
  // Über einen Rezept-Link geöffnet? Dann zuerst das Rezept zeigen
  const [rezeptCode, setRezeptCode] = useState(codeAusAdresse)

  useEffect(() => {
    const neu = () => setRezeptCode(codeAusAdresse())
    window.addEventListener('hashchange', neu)
    return () => window.removeEventListener('hashchange', neu)
  }, [])

  if (passwortNeu) return <PasswortNeu />

  if (rezeptCode)
    return (
      <RezeptEmpfangen
        code={rezeptCode}
        onFertig={() => {
          adresseAufraeumen()
          setRezeptCode(null)
        }}
      />
    )

  if (hinzu)
    return <Hinzufuegen modus="eintrag" datum={datum} mahlzeit={hinzu.mahlzeit} onZurueck={() => setHinzu(null)} />

  return (
    <>
      {reiter === 'heute' && (
        <Heute datum={datum} setDatum={setDatum} onHinzu={(m) => setHinzu({ mahlzeit: m ?? mahlzeitJetzt() })} />
      )}
      {reiter === 'verlauf' && <Verlauf />}
      {reiter === 'gesundheit' && !gesundheitAus && (
        <Suspense fallback={<p className="hinweis mitte">Lädt …</p>}>
          <Gesundheit />
        </Suspense>
      )}
      {reiter === 'lm' && <MeineLebensmittel />}
      {reiter === 'rezepte' && <Rezepte datum={datum} />}
      {(reiter === 'mehr' || (reiter === 'gesundheit' && gesundheitAus)) && <Mehr />}
      <nav className={reiterListe.length > 5 ? 'reiter eng' : 'reiter'}>
        {reiterListe.map((r) => (
          <button key={r.id} className={r.id === reiter ? 'an' : ''} onClick={() => setReiter(r.id)}>
            <span className="reiter-bild">
              {r.bild}
              {r.id === 'mehr' && ungelesen > 0 && (
                <span className="zaehler" aria-label={`${ungelesen} neue Mitteilungen`}>
                  {ungelesen > 99 ? '99+' : ungelesen}
                </span>
              )}
            </span>
            {r.name}
          </button>
        ))}
      </nav>
    </>
  )
}
