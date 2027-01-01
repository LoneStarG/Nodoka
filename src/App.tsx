import { lazy, Suspense, useEffect, useState } from 'react'
import { useUngelesen } from './freunde'
import { berichtRegelmaessig } from './freundbericht'
import { Herunterziehen } from './Herunterziehen'
import { Heute } from './Heute'
import { Hinzufuegen } from './Hinzufuegen'
import { PasswortNeu } from './Konto'
import { KontoTab } from './KontoTab'
import { Rezepte } from './Meine'
import { gesundheitSichtbar } from './naehrstoffe'
import { rezeptErledigt, wartendesRezept } from './rezept'
import { RezeptEmpfangen } from './RezeptTeilen'
import { Start } from './Start'
import { useDaten, zielNachziehen } from './store'
import { backendAktiv, useSync } from './sync'
import { Verlauf } from './Verlauf'
import type { Mahlzeit } from './types'
import { heute } from './util'

type Reiter = 'heute' | 'verlauf' | 'gesundheit' | 'rezepte' | 'konto'

// Erst beim Öffnen laden (Kategorien-Zuordnung, Auswertung)
const Gesundheit = lazy(() => import('./Gesundheit'))

const REITER: { id: Reiter; name: string; bild: string }[] = [
  { id: 'heute', name: 'Tagebuch', bild: '◔' },
  { id: 'verlauf', name: 'Verlauf', bild: '↗' },
  { id: 'gesundheit', name: 'Gesundheit', bild: '♡' },
  { id: 'rezepte', name: 'Rezepte', bild: '♨' },
  { id: 'konto', name: 'Konto', bild: '☺' },
]

const GESTARTET = Date.now()

/** Ohne Anmeldung gibt es nur den Startbildschirm */
export function App() {
  const { passwortNeu, konto } = useSync()
  if (passwortNeu) return <PasswortNeu />
  if (backendAktiv && !konto) return <Start />
  return <Angemeldet />
}

function Angemeldet() {
  const [datum, setDatum] = useState(heute())
  const [hinzu, setHinzu] = useState<{ mahlzeit: Mahlzeit } | null>(null)
  const { konto, laeuft, fehler, zuletzt } = useSync()
  const [reiter, setReiter] = useState<Reiter>('heute')
  const gesundheitAus = !gesundheitSichtbar(useDaten().einstellungen.gesundheit)
  const reiterListe = REITER.filter((r) => r.id !== 'gesundheit' || !gesundheitAus)
  // Tab gerade ausgeblendet? Dann weiter unter „Konto"
  if (reiter === 'gesundheit' && gesundheitAus) setReiter('konto')
  const ungelesen = useUngelesen()
  /** Zählt hoch, wenn durch Herunterziehen aktualisiert wurde */
  const [runde, setRunde] = useState(0)
  // Über einen Rezept-Link geöffnet? Dann zuerst das Rezept zeigen
  const [rezeptCode, setRezeptCode] = useState(wartendesRezept)

  useEffect(() => {
    const neu = () => setRezeptCode(wartendesRezept())
    window.addEventListener('hashchange', neu)
    return () => window.removeEventListener('hashchange', neu)
  }, [])

  // Beginnt heute ein geplanter Zeitabschnitt? Erst nach einem Abgleich nachziehen, sonst könnte
  // ein länger nicht benutztes Gerät neuere Einstellungen anderer Geräte überschreiben.
  const abgeglichen = !backendAktiv || (!laeuft && !fehler && (zuletzt ?? 0) >= GESTARTET)
  useEffect(() => {
    if (abgeglichen) zielNachziehen()
  }, [abgeglichen, zuletzt])

  // Gesundheits-Auswertung für Freunde aktuell halten (nur, wenn sie freigegeben ist)
  useEffect(() => (konto ? berichtRegelmaessig() : undefined), [konto])

  if (rezeptCode)
    return (
      <RezeptEmpfangen
        code={rezeptCode}
        onFertig={() => {
          rezeptErledigt()
          setRezeptCode(null)
        }}
      />
    )

  if (hinzu)
    return <Hinzufuegen modus="eintrag" datum={datum} mahlzeit={hinzu.mahlzeit} onZurueck={() => setHinzu(null)} />

  return (
    <>
      <Herunterziehen onFertig={() => setRunde((n) => n + 1)} />
      {reiter === 'heute' && (
        <Heute datum={datum} setDatum={setDatum} onHinzu={(m) => setHinzu({ mahlzeit: m })} />
      )}
      {reiter === 'verlauf' && <Verlauf />}
      {reiter === 'gesundheit' && !gesundheitAus && (
        <Suspense fallback={<p className="hinweis mitte">Lädt …</p>}>
          <Gesundheit />
        </Suspense>
      )}
      {reiter === 'rezepte' && <Rezepte datum={datum} />}
      {reiter === 'konto' && <KontoTab runde={runde} onGesundheit={() => setReiter('gesundheit')} />}
      <nav className="reiter">
        {reiterListe.map((r) => (
          <button key={r.id} className={r.id === reiter ? 'an' : ''} onClick={() => setReiter(r.id)}>
            <span className="reiter-bild">
              {r.bild}
              {r.id === 'konto' && ungelesen > 0 && (
                <span className="neu-zahl" aria-label={`${ungelesen} neue Mitteilungen`}>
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
