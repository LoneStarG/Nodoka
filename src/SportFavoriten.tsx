// Sport-Favoriten: wiederkehrende Einheiten (z. B. „Workout 30 min" oder eine feste
// Radstrecke) einmal speichern und danach mit einem Tipp eintragen.
import { useEffect, useState } from 'react'
import { RADTYPEN, SPORTARTEN, alterAus, sportBerechnen, type SportErgebnis } from './energie'
import { gewichtFuer, holeDaten, sportFavoritSpeichern, sportSpeichern, useDaten } from './store'
import type { Daten, SportEinheit, SportEintrag, SportFavorit } from './types'
import { fmt, neueId } from './util'

/** So viele Favoriten stehen direkt da, der Rest hinter „Alle anzeigen" */
const KURZ = 4

/** Name der Sportart ohne Zusatz in Klammern */
export function sportName(art: SportEinheit['art']): string {
  return (SPORTARTEN.find((s) => s.id === art) ?? SPORTARTEN[0]).name.split(' (')[0]
}

/** Vorschlag für den Favoriten-Namen, z. B. „Radfahren 12 km" */
export function favoritName(s: Pick<SportEinheit, 'art' | 'km' | 'minuten'>): string {
  const menge = s.km ? `${fmt(s.km, 2)} km` : s.minuten > 0 ? `${fmt(s.minuten, 0)} min` : ''
  return `${sportName(s.art)} ${menge}`.trim()
}

/** kcal einer Einheit mit Alter und Geschlecht aus dem Profil */
export function einheitBerechnen(d: Daten, s: Omit<SportEinheit, 'name'>, kg: number): SportErgebnis | null {
  const profil = d.einstellungen.profil
  return sportBerechnen({
    ...s,
    kg,
    alter: profil?.geburtsjahr ? alterAus(profil.geburtsjahr) : undefined,
    geschlecht: profil?.geschlecht,
  })
}

/** Anzeige, z. B. „6 km in 35 min · 10,3 km/h"; bei eigenem Namen steht die Sportart davor */
export function sportDetails(s: SportEinheit, kmh?: number): string {
  const def = SPORTARTEN.find((x) => x.id === s.art)
  const teile: (string | undefined)[] = []
  if (!s.name.startsWith(sportName(s.art))) teile.push(sportName(s.art))
  teile.push(s.km ? `${fmt(s.km, 2)} km in ${fmt(s.minuten, 0)} min` : `${fmt(s.minuten, 0)} min`)
  if (kmh) teile.push(`${fmt(kmh, 1)} km/h`)
  if (s.hm) teile.push(`${fmt(s.hm, 0)} hm`)
  if (s.watt) teile.push(`${fmt(s.watt, 0)} W`)
  if (def?.stufen) teile.push(def.stufen[s.stufe ?? 0]?.name)
  if (s.art === 'rad') teile.push(RADTYPEN.find((r) => r.id === s.rad)?.name.split(',')[0])
  if (s.puls) teile.push(`Puls ${fmt(s.puls, 0)}`)
  return teile.filter(Boolean).join(' · ')
}

/** Favorit als Tagebuch-Eintrag, gerechnet mit dem Gewicht dieses Tages. null = Gewicht fehlt */
export function eintragAusFavorit(d: Daten, f: SportFavorit, datum: string): SportEintrag | null {
  const { id: _id, genutzt: _g, zuletzt: _z, kg: altesKg, ...einheit } = f
  const kg = gewichtFuer(d, datum) ?? altesKg
  const erg = kg ? einheitBerechnen(d, einheit, kg) : null
  if (!kg || !erg) return null
  return {
    ...einheit,
    id: neueId(),
    datum,
    kg,
    kcal: Math.round(erg.netto),
    kcalGesamt: Math.round(erg.gesamt),
    details: sportDetails(einheit, erg.kmh),
    zeit: Date.now(),
  }
}

/** Favoriten oben in „Sport eintragen": „+ Eintragen" trägt sofort ein, Antippen öffnet zum Anpassen */
export function SportFavoritenListe(props: {
  datum: string
  onOeffnen: (f: SportFavorit) => void
  onEingetragen: () => void
}) {
  const daten = useDaten()
  const { onEingetragen } = props
  const [alle, setAlle] = useState(false)
  const [fertig, setFertig] = useState<string | null>(null)
  // Oft genutzte zuerst. Die Reihenfolge bleibt beim Tippen stehen.
  const [reihenfolge] = useState(() =>
    [...daten.sportFavoriten].sort((a, b) => b.genutzt - a.genutzt || b.zuletzt - a.zuletzt).map((f) => f.id),
  )
  const platz = (f: SportFavorit) => {
    const i = reihenfolge.indexOf(f.id)
    return i < 0 ? reihenfolge.length : i
  }
  const liste = [...daten.sportFavoriten].sort((a, b) => platz(a) - platz(b))

  // Kurz „✓" zeigen und dann schließen. So trifft ein Doppeltipp nichts im Tagebuch dahinter.
  useEffect(() => {
    if (!fertig) return
    const timer = setTimeout(onEingetragen, 500)
    return () => clearTimeout(timer)
    // onEingetragen ist bei jedem Zeichnen neu und darf den Timer nicht neu starten
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fertig])

  const eintragen = (f: SportFavorit) => {
    if (fertig) return
    const eintrag = eintragAusFavorit(holeDaten(), f, props.datum)
    if (!eintrag) return props.onOeffnen(f)
    setFertig(f.id)
    sportSpeichern(eintrag)
    sportFavoritSpeichern({ ...f, genutzt: f.genutzt + 1, zuletzt: Date.now() })
  }

  if (!liste.length) return null

  return (
    <>
      <h3>★ Favoriten</h3>
      <div className="liste">
        {(alle ? liste : liste.slice(0, KURZ)).map((f) => {
          const e = eintragAusFavorit(daten, f, props.datum)
          return (
            <div className="zeile mit-knopf" key={f.id}>
              <button className="zeile-text" onClick={() => !fertig && props.onOeffnen(f)}>
                <span className="zeile-name">{f.name}</span>
                <span className="zeile-info">{e ? `+${fmt(e.kcal, 0)} kcal · ${e.details}` : sportDetails(f)}</span>
              </button>
              <button className="portion-knopf" onClick={() => eintragen(f)} aria-label={`${f.name} eintragen`}>
                {fertig === f.id ? '✓ Eingetragen' : '+ Eintragen'}
              </button>
            </div>
          )
        })}
      </div>
      {liste.length > KURZ && (
        <button className="text-knopf mittig" onClick={() => setAlle(!alle)}>
          {alle ? 'Weniger anzeigen' : `Alle ${liste.length} Favoriten anzeigen`}
        </button>
      )}
      <h3>Neu eintragen</h3>
    </>
  )
}
