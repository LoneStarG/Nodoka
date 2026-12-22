import { useState } from 'react'
import { Blatt, LmZeile } from './Blatt'
import { leeresLm } from './Hinzufuegen'
import { LmEditor } from './LmEditor'
import { istEigenes, lmLoeschen, lmSpeichern, useDaten } from './store'
import { useSync } from './sync'
import type { Lebensmittel } from './types'
import { passt } from './util'

/** Unterseite „Eigene Lebensmittel": selbst angelegte, auf Wunsch alle schon benutzten */
export function EigeneLebensmittel(props: { onZurueck: () => void }) {
  const daten = useDaten()
  const konto = useSync().konto
  const [suche, setSuche] = useState('')
  const [alle, setAlle] = useState(false)
  const [offen, setOffen] = useState<{ lm: Lebensmittel; neu: boolean } | null>(null)

  if (offen)
    return (
      <LmEditor
        lm={offen.lm}
        titel={offen.neu ? 'Neues Lebensmittel' : 'Lebensmittel bearbeiten'}
        onZurueck={() => setOffen(null)}
        onSpeichern={(lm) => {
          lmSpeichern(lm)
          setOffen(null)
        }}
        onLoeschen={
          offen.neu
            ? undefined
            : () => {
                if (confirm(`„${offen.lm.name}" löschen? Bereits eingetragene Tage bleiben erhalten.`)) {
                  lmLoeschen(offen.lm.id)
                  setOffen(null)
                }
              }
        }
      />
    )

  const eigene = daten.lebensmittel.filter(istEigenes)
  const liste = (alle ? daten.lebensmittel.filter((x) => x.quelle !== 'rezept') : eigene)
    .filter((x) => !suche.trim() || passt(`${x.name} ${x.marke ?? ''}`, suche))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'))

  return (
    <Blatt titel="Eigene Lebensmittel" onZurueck={props.onZurueck}>
      <p className="hinweis">
        Du findest etwas nicht? Leg es hier selbst an.
        {konto &&
          ' Nur du siehst es sofort. Zusätzlich geht es ohne deinen Namen als Vorschlag an die gemeinsame Datenbank und wird dort erst geprüft.'}
      </p>
      <button className="knopf zweit" onClick={() => setOffen({ lm: leeresLm(), neu: true })}>
        + Neues Lebensmittel
      </button>
      <div className="umschalter">
        <button className={alle ? '' : 'an'} onClick={() => setAlle(false)}>
          Selbst angelegt ({eigene.length})
        </button>
        <button className={alle ? 'an' : ''} onClick={() => setAlle(true)}>
          Alle benutzten
        </button>
      </div>
      <input className="suche" type="search" placeholder="Filtern" value={suche} onChange={(e) => setSuche(e.target.value)} />
      {!liste.length && (
        <p className="hinweis">
          {suche.trim()
            ? 'Nichts gefunden.'
            : alle
              ? 'Hier landet alles, was du einmal gescannt, gesucht oder selbst angelegt hast. Tippe einen Eintrag an, um kcal oder Einheiten (z. B. „Scheibe" = 12 g) zu ändern.'
              : 'Noch nichts selbst angelegt.'}
        </p>
      )}
      <div className="liste">
        {liste.map((lm) => (
          <LmZeile key={lm.id} lm={lm} onClick={() => setOffen({ lm, neu: false })} />
        ))}
      </div>
    </Blatt>
  )
}
