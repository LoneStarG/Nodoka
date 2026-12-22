import { useState } from 'react'
import { Blatt } from './Blatt'
import { QUELLEN, RADTYPEN, SPORTARTEN, type Radtyp, type SportArt } from './energie'
import { einheitBerechnen, favoritName, sportDetails, sportName, SportFavoritenListe } from './SportFavoriten'
import { gewichtFuer, sportFavoritLoeschen, sportFavoritSpeichern, sportLoeschen, sportSpeichern, useDaten } from './store'
import type { SportEintrag, SportFavorit } from './types'
import { fmt, neueId, zahl } from './util'

const t = (n?: number, stellen = 1) => (n === undefined ? '' : fmt(n, stellen))
const opt = (s: string) => {
  const n = zahl(s)
  return n > 0 ? n : undefined
}

/** Sport eintragen: kcal aus Strecke, Zeit, Watt oder Puls */
export function Sport(props: {
  datum: string
  bearbeite?: SportEintrag
  /** Mit diesem Favoriten vorausfüllen */
  favorit?: SportFavorit
  /** Den Favoriten selbst ändern statt einzutragen */
  favoritAendern?: boolean
  /** Favorit aus der Liste zum Anpassen öffnen */
  onFavorit: (f: SportFavorit) => void
  onFavoritAendern: () => void
  /** Vom Favoriten zurück zu „Sport eintragen" */
  onZurUebersicht: () => void
  onFertig: () => void
}) {
  const daten = useDaten()
  const b = props.bearbeite
  const fav = props.favorit
  const nurFavorit = !!fav && !!props.favoritAendern
  const v = b ?? fav
  const profil = daten.einstellungen.profil
  const [art, setArt] = useState<SportArt>(v?.art ?? 'laufen')
  const [minuten, setMinuten] = useState(t(v?.minuten, 0))
  const [km, setKm] = useState(t(v?.km, 2))
  const [hm, setHm] = useState(t(v?.hm, 0))
  const [watt, setWatt] = useState(t(v?.watt, 0))
  const [stufe, setStufe] = useState(v?.stufe ?? 0)
  const [rad, setRad] = useState<Radtyp>(v?.rad ?? 'stadt')
  const [puls, setPuls] = useState(t(v?.puls, 0))
  const [uhr, setUhr] = useState(t(v?.uhrKcal, 0))
  const startKg = b?.kg ?? gewichtFuer(daten, props.datum) ?? fav?.kg
  const [kgText, setKgText] = useState(startKg ? fmt(startKg, 2) : '')
  const [merken, setMerken] = useState(false)
  // null = noch nicht selbst geändert, dann gilt der Vorschlag
  const [favText, setFavText] = useState<string | null>(fav?.name ?? null)

  const def = SPORTARTEN.find((s) => s.id === art) ?? SPORTARTEN[0]
  const kg = zahl(kgText)
  const min = zahl(minuten)

  const angaben = {
    art,
    minuten: min,
    km: def.eingabe === 'strecke' ? opt(km) : undefined,
    hm: def.eingabe === 'strecke' && art !== 'inline' ? opt(hm) : undefined,
    watt: def.eingabe === 'watt' ? opt(watt) : undefined,
    stufe: def.eingabe === 'stufe' ? stufe : undefined,
    rad: art === 'rad' ? rad : undefined,
    puls: def.eingabe !== 'uhr' ? opt(puls) : undefined,
    uhrKcal: def.eingabe === 'uhr' ? opt(uhr) : undefined,
  }
  const erg = einheitBerechnen(daten, angaben, kg)

  const vorschlag = favoritName(angaben)
  const favName = favText?.trim() || vorschlag
  const geaendert =
    !!fav && (Object.keys(angaben) as (keyof typeof angaben)[]).some((k) => (angaben[k] ?? 0) !== (fav[k] ?? 0))

  const speichern = () => {
    if (!erg) return
    const jetzt = Date.now()
    const alsFavorit = (id: string, name: string, genutzt: number) =>
      sportFavoritSpeichern({ ...angaben, id, name, kg, genutzt, zuletzt: jetzt })

    if (nurFavorit) {
      alsFavorit(fav.id, favName, fav.genutzt)
      return props.onZurUebersicht()
    }
    // Eigener Name aus einem Favoriten bleibt, solange die Sportart gleich ist
    const name = !fav && merken ? favName : v?.art === art ? v.name : sportName(art)
    sportSpeichern({
      ...angaben,
      id: b?.id ?? neueId(),
      datum: b?.datum ?? props.datum,
      name,
      kg,
      kcal: Math.round(erg.netto),
      kcalGesamt: Math.round(erg.gesamt),
      details: sportDetails({ ...angaben, name }, erg.kmh),
      zeit: b?.zeit ?? jetzt,
    })
    if (fav) {
      if (merken && geaendert) alsFavorit(fav.id, fav.name, fav.genutzt + 1)
      else sportFavoritSpeichern({ ...fav, genutzt: fav.genutzt + 1, zuletzt: jetzt })
    } else if (merken) alsFavorit(neueId(), favName, 1)
    props.onFertig()
  }

  const nameFeld = (
    <label className="feld">
      <span>Name des Favoriten</span>
      <input value={favText ?? vorschlag} onChange={(e) => setFavText(e.target.value)} placeholder="z. B. Weg zur Arbeit" />
    </label>
  )

  return (
    <Blatt
      titel={nurFavorit ? 'Favorit bearbeiten' : b ? 'Sport ändern' : (fav?.name ?? 'Sport eintragen')}
      onZurueck={fav ? props.onZurUebersicht : props.onFertig}
      aktion={
        fav && !nurFavorit ? (
          <button className="text-knopf" onClick={props.onFavoritAendern}>
            Bearbeiten
          </button>
        ) : undefined
      }
    >
      {!v && <SportFavoritenListe datum={props.datum} onOeffnen={props.onFavorit} onEingetragen={props.onFertig} />}
      {nurFavorit && nameFeld}
      <label className="feld">
        <span>Sportart</span>
        <select
          value={art}
          onChange={(e) => {
            setArt(e.target.value as SportArt)
            setStufe(0)
          }}
        >
          {SPORTARTEN.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>

      <div className="reihe">
        {def.eingabe === 'strecke' && (
          <label className="feld">
            <span>Strecke (km)</span>
            <input inputMode="decimal" value={km} onChange={(e) => setKm(e.target.value)} placeholder="6" />
          </label>
        )}
        <label className="feld">
          <span>Dauer (min)</span>
          <input inputMode="numeric" value={minuten} onChange={(e) => setMinuten(e.target.value)} placeholder="35" />
        </label>
        {def.eingabe === 'strecke' && art !== 'inline' && (
          <label className="feld">
            <span>Höhenmeter ↑</span>
            <input inputMode="numeric" value={hm} onChange={(e) => setHm(e.target.value)} placeholder="0" />
          </label>
        )}
        {def.eingabe === 'watt' && (
          <label className="feld">
            <span>Ø Watt</span>
            <input inputMode="numeric" value={watt} onChange={(e) => setWatt(e.target.value)} placeholder="120" />
          </label>
        )}
      </div>

      {art === 'rad' && (
        <label className="feld">
          <span>Fahrrad</span>
          <select value={rad} onChange={(e) => setRad(e.target.value as Radtyp)}>
            {RADTYPEN.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
      )}

      {def.stufen && (
        <div className="chips">
          {def.stufen.map((s, i) => (
            <button key={s.code} className={i === stufe ? 'chip an' : 'chip'} onClick={() => setStufe(i)}>
              {s.name}
            </button>
          ))}
        </div>
      )}

      {def.eingabe === 'uhr' && (
        <label className="feld">
          <span>Aktive kcal laut Uhr oder App</span>
          <input inputMode="numeric" value={uhr} onChange={(e) => setUhr(e.target.value)} />
        </label>
      )}

      <div className="reihe">
        {def.eingabe !== 'uhr' && (
          <label className="feld">
            <span>Ø Puls (freiwillig)</span>
            <input inputMode="numeric" value={puls} onChange={(e) => setPuls(e.target.value)} placeholder="–" />
          </label>
        )}
        {!(nurFavorit && startKg) && (
          <label className="feld">
            <span>Dein Gewicht (kg)</span>
            <input inputMode="decimal" value={kgText} onChange={(e) => setKgText(e.target.value)} />
          </label>
        )}
      </div>
      {opt(puls) !== undefined && (!profil?.geburtsjahr || !profil.geschlecht) && (
        <p className="hinweis">Für die Puls-Formel braucht die App Geschlecht und Geburtsjahr aus dem Bedarfsrechner (Reiter „Konto").</p>
      )}

      {erg ? (
        <div className="karte sport-ergebnis">
          <p className="ergebnis">
            <b>+{fmt(erg.netto, 0)} kcal</b> zusätzlich
          </p>
          <p className="hinweis">
            Gesamtverbrauch in der Zeit {fmt(erg.gesamt, 0)} kcal, davon {fmt(erg.gesamt - erg.netto, 0)} kcal
            Ruheumsatz, den dein Tagesziel schon enthält. Die {fmt(erg.netto, 0)} kcal kommen an diesem Tag zum Ziel dazu.
          </p>
          {erg.methoden.length > 1 && (
            <table className="tabelle">
              <tbody>
                {erg.methoden.map((m) => (
                  <tr key={m.name}>
                    <td>{m.name}</td>
                    <td>{fmt(m.gesamt, 0)} kcal</td>
                  </tr>
                ))}
                <tr className="an">
                  <td>Mittelwert (gesamt)</td>
                  <td>{fmt(erg.gesamt, 0)} kcal</td>
                </tr>
              </tbody>
            </table>
          )}
          {erg.methoden.length === 1 && <p className="hinweis">Berechnet nach: {erg.methoden[0].name}</p>}
          {erg.hinweis && <p className="hinweis">{erg.hinweis}</p>}
        </div>
      ) : (
        <p className="hinweis">
          {def.eingabe === 'strecke'
            ? 'Strecke, Dauer und Gewicht eingeben.'
            : def.eingabe === 'watt'
              ? 'Dauer, Watt und Gewicht eingeben.'
              : def.eingabe === 'uhr'
                ? 'Dauer, kcal und Gewicht eingeben.'
                : 'Dauer und Gewicht eingeben.'}
        </p>
      )}

      {nurFavorit && <p className="hinweis">Beim Eintragen rechnet die App immer mit deinem aktuellen Gewicht.</p>}
      {!fav && (
        <label className="haken">
          <input type="checkbox" checked={merken} onChange={(e) => setMerken(e.target.checked)} />
          ☆ Als Favorit merken (nächstes Mal mit einem Tipp eintragen)
        </label>
      )}
      {!fav && merken && nameFeld}
      {geaendert && !nurFavorit && (
        <label className="haken">
          <input type="checkbox" checked={merken} onChange={(e) => setMerken(e.target.checked)} />
          Änderungen auch im Favoriten speichern (sonst nur für heute)
        </label>
      )}

      <button className="knopf gross" disabled={!erg} onClick={speichern}>
        {b || nurFavorit ? 'Speichern' : 'Eintragen'}
      </button>
      {nurFavorit && (
        <button
          className="knopf gefahr"
          onClick={() => {
            if (confirm(`Favorit „${fav.name}" löschen? Bereits eingetragener Sport bleibt erhalten.`)) {
              sportFavoritLoeschen(fav.id)
              props.onZurUebersicht()
            }
          }}
        >
          Favorit löschen
        </button>
      )}
      {b && (
        <button
          className="knopf gefahr"
          onClick={() => {
            sportLoeschen(b.id)
            props.onFertig()
          }}
        >
          Löschen
        </button>
      )}

      <details>
        <summary className="hinweis">Wie wird gerechnet?</summary>
        <p className="hinweis">
          Laufen und Gehen: ACSM-Formel aus Tempo und Steigung, verglichen mit den MET-Werten des Compendium 2024 und der
          Faustregel 1 kcal je kg und km. Radfahren: benötigte Leistung aus Tempo, Radtyp, Gewicht und Höhenmetern (Roll-
          und Luftwiderstand), umgerechnet mit der ACSM-Ergometer-Formel, verglichen mit dem Compendium. Andere Sportarten:
          MET-Werte des Compendium 2024. Mit Puls kommt die Formel nach Keytel dazu. Angezeigt wird der Mittelwert.
        </p>
        <ul className="quellen">
          {QUELLEN.slice(5).map((q) => (
            <li key={q}>{q}</li>
          ))}
        </ul>
      </details>
    </Blatt>
  )
}
