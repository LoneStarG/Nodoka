import { useEffect, useState } from 'react'
import { Anmelden } from './Konto'
import { codeAusAdresse, rezeptMerken, wartendesRezept } from './rezept'
import { hatEintraege, useDaten } from './store'
import { useSync } from './sync'

/** Startbildschirm: Ohne Anmeldung sieht man nur diese Seite */
export function Start() {
  const sync = useSync()
  const vorhanden = hatEintraege(useDaten())
  const [rezept, setRezept] = useState(wartendesRezept)

  // Über einen Rezept-Link geöffnet? Bis nach dem Anmelden aufheben
  useEffect(() => {
    const merken = () => {
      const code = codeAusAdresse()
      if (!code) return
      rezeptMerken(code)
      setRezept(code)
    }
    merken()
    window.addEventListener('hashchange', merken)
    return () => window.removeEventListener('hashchange', merken)
  }, [])

  return (
    <main className="start">
      <div className="start-marke">
        <img src="./nodoka-192.png" alt="" width="104" height="104" />
        <h1>Nodoka</h1>
        <p>Dein Kalorienzähler</p>
      </div>
      {sync.startet ? (
        <p className="hinweis mitte">Lädt …</p>
      ) : (
        <>
          {sync.meldung && <p className="hinweis kasten">{sync.meldung}</p>}
          {rezept && (
            <p className="hinweis kasten">Du hast ein Rezept geschickt bekommen. Nach dem Anmelden kannst du es übernehmen.</p>
          )}
          {sync.offen > 0 ? (
            <p className="hinweis kasten">
              Auf diesem Gerät warten noch {sync.offen} Änderungen aufs Hochladen. Melde dich mit demselben Konto wie bisher an,
              damit sie nicht verloren gehen.
            </p>
          ) : (
            vorhanden && (
              <p className="hinweis kasten">
                Deine bisherigen Einträge auf diesem Gerät sind noch da. Nach dem Anmelden siehst du sie wieder.
              </p>
            )
          )}
          <Anmelden />
        </>
      )}
    </main>
  )
}
