// Zeitabschnitte für das Tagesziel („abnehmen", „halten", „zunehmen") ansehen und bearbeiten
import { useState } from 'react'
import { Blatt } from './Blatt'
import { alterAus, bedarf } from './energie'
import { Chips } from './Fragen'
import { vollstaendig } from './profil'
import { gewichtFuer, useDaten, zielAbschnittLoeschen, zielAbschnittSpeichern } from './store'
import { fmt, heute, tagVerschieben, zahl } from './util'
import { einschaetzen, planAus } from './ziel'
import { abschnitte, amTag, einsetzen, richtungName, tagKurz, werteText, zeitraumText, zielwerteAm, type ZielAbschnitt } from './zielzeit'

const TAG = /^\d{4}-\d\d-\d\d$/

export function ZielAbschnitteKarte(props: { onBearbeiten: (a?: ZielAbschnitt) => void }) {
  const liste = abschnitte(useDaten())
  const jetzt = amTag(liste, heute())
  return (
    <section className="karte">
      <h3>Zeitabschnitte</h3>
      <p className="hinweis">
        Hier legst du fest, wann du abnehmen, halten oder zunehmen willst, auch im Voraus oder nachträglich. Jeder Tag wird mit dem
        Ziel gezählt, das für ihn gilt.
      </p>
      {liste.map((a, i) => (
        <button key={a.id} className={a === jetzt ? 'wahl-zeile an' : 'wahl-zeile'} onClick={() => props.onBearbeiten(a)}>
          <span className="wahl-text">
            <b>{richtungName(a.plan)}</b>
            {a === jetzt && liste.length > 1 && <span className="abschnitt-jetzt">jetzt</span>}
            <small>
              {zeitraumText(liste, i)}
              {a.plan ? ` · ${fmt(Math.abs(a.plan) / 1000, 2)} kg pro Woche` : ''}
            </small>
          </span>
          <span className="wahl-wert">{fmt(a.ziel, 0)} kcal</span>
          <span className="menue-pfeil" aria-hidden="true">
            ›
          </span>
        </button>
      ))}
      <button className="chip neu" onClick={() => props.onBearbeiten()}>
        + Zeitabschnitt hinzufügen
      </button>
    </section>
  )
}

type Richtung = 'ab' | 'halten' | 'zu'

export function ZielAbschnittBearbeiten(props: { alt?: ZielAbschnitt; onZurueck: () => void }) {
  const { alt } = props
  const daten = useDaten()
  const { profil, gesundheit } = daten.einstellungen
  const liste = abschnitte(daten)
  const i = alt ? liste.findIndex((x) => x.id === alt.id) : -1
  const erster = i === 0
  const letzter = !!alt && i === liste.length - 1
  const start = alt ?? zielwerteAm(daten, heute())

  const [richtung, setRichtung] = useState<Richtung | null>(
    start.plan === undefined ? null : start.plan < 0 ? 'ab' : start.plan > 0 ? 'zu' : 'halten',
  )
  const [tempo, setTempo] = useState(fmt(start.plan ? Math.abs(start.plan) / 1000 : 0.5, 2))
  const [von, setVon] = useState(alt?.ab ?? heute())
  const [bis, setBis] = useState(alt && !letzter ? tagVerschieben(liste[i + 1].ab, -1) : '')
  /** null = Vorschlag aus dem Bedarfsrechner */
  const [kcal, setKcal] = useState<string | null>(String(start.ziel))
  const [fehler, setFehler] = useState('')

  const t = zahl(tempo)
  const plan = richtung === null ? undefined : richtung === 'halten' ? 0 : planAus(richtung === 'ab' ? -t : t)
  const p = profil && plan !== undefined && Number.isFinite(plan) ? { ...vollstaendig(profil, gesundheit), plan } : null
  const kg = gewichtFuer(daten, TAG.test(von) ? von : heute())
  const vorschlag = p && kg ? bedarf(p, kg) : null
  const kcalText = kcal ?? (vorschlag?.brauchbar ? String(vorschlag.ziel) : '')
  const urteil =
    p && kg
      ? einschaetzen({ p, kg, alter: alterAus(p.geburtsjahr), phase: p.geschlecht === 'w' ? gesundheit?.phase : undefined }, p.plan)
      : null

  // Neue Richtung oder neues Tempo: kcal neu ausrechnen, falls der Bedarfsrechner ausgefüllt ist
  const neuRechnen = () => {
    if (profil) setKcal(null)
    setFehler('')
  }

  const zeitOk = TAG.test(von) && (bis === '' || (TAG.test(bis) && bis >= von))
  const neueListe = zeitOk ? einsetzen(daten, { ziel: zahl(kcalText) || 0, plan }, von, bis || undefined, alt) : null
  const danach = neueListe && bis ? amTag(neueListe, tagVerschieben(bis, 1)) : null
  const ersetzt = zeitOk ? liste.filter((x) => x.id !== alt?.id && x.ab >= von && (!bis || x.ab <= bis)) : []

  const speichern = () => {
    const ziel = Math.round(zahl(kcalText))
    if (richtung !== null && richtung !== 'halten' && !(t > 0 && t < 100)) return setFehler('Bitte gib ein Tempo ein, zum Beispiel 0,5.')
    if (!(ziel >= 500 && ziel <= 10000)) return setFehler('Das Tagesziel sollte zwischen 500 und 10 000 kcal liegen.')
    if (!TAG.test(von)) return setFehler('Bitte wähle den ersten Tag aus.')
    if (!zeitOk) return setFehler('Der letzte Tag liegt vor dem ersten.')
    zielAbschnittSpeichern({ ziel, ...(plan === undefined ? {} : { plan }) }, von, bis || undefined, alt)
    props.onZurueck()
  }

  const loeschen = () => {
    if (!alt) return
    const statt = erster ? liste[1] : liste[i - 1]
    if (!confirm(`Abschnitt löschen? In dieser Zeit gilt dann: ${werteText(statt)}.`)) return
    zielAbschnittLoeschen(alt.id)
    props.onZurueck()
  }

  return (
    <Blatt titel={alt ? 'Zeitabschnitt ändern' : 'Neuer Zeitabschnitt'} onZurueck={props.onZurueck}>
      <section className="karte">
        <h3>Was möchtest du in dieser Zeit?</h3>
        <Chips<Richtung>
          wahl={[
            { wert: 'ab', name: 'Abnehmen' },
            { wert: 'halten', name: 'Halten' },
            { wert: 'zu', name: 'Zunehmen' },
          ]}
          aktuell={richtung}
          onWahl={(r) => {
            if (r === richtung) return
            setRichtung(r)
            neuRechnen()
          }}
        />
        <div className="reihe">
          {richtung !== null && richtung !== 'halten' && (
            <label className="feld">
              <span>kg pro Woche</span>
              <input
                inputMode="decimal"
                value={tempo}
                onChange={(e) => {
                  setTempo(e.target.value)
                  neuRechnen()
                }}
              />
            </label>
          )}
          <label className="feld">
            <span>Tagesziel in kcal</span>
            <input
              inputMode="numeric"
              value={kcalText}
              onChange={(e) => {
                setKcal(e.target.value)
                setFehler('')
              }}
            />
          </label>
        </div>
        {!profil ? (
          <p className="hinweis">Mit ausgefülltem Bedarfsrechner schlägt dir die App die kcal vor.</p>
        ) : (
          vorschlag?.brauchbar &&
          kcal !== null &&
          zahl(kcal) !== vorschlag.ziel && (
            <button className="text-knopf" onClick={() => setKcal(null)}>
              Vorschlag aus deinem Bedarf übernehmen: {fmt(vorschlag.ziel, 0)} kcal
            </button>
          )
        )}
        {urteil && urteil.grad >= 2 && (
          <div className={`einschaetzung rand-${urteil.grad}`}>
            <p>{urteil.gruende[0]}</p>
          </div>
        )}
      </section>

      <section className="karte">
        <h3>Wann gilt das?</h3>
        {erster ? (
          <p className="hinweis">
            Das ist dein erster Abschnitt. Er gilt für alle Tage {letzter ? 'davor und danach' : 'bis zum letzten Tag unten'}.
          </p>
        ) : null}
        {!(erster && letzter) && (
          <div className="reihe">
            {!erster && (
              <label className="feld">
                <span>Erster Tag</span>
                <input type="date" value={von} onChange={(e) => setVon(e.target.value)} />
              </label>
            )}
            {!letzter && (
              <label className="feld">
                <span>Letzter Tag{alt ? '' : ' (freiwillig)'}</span>
                <input type="date" value={bis} min={von} onChange={(e) => setBis(e.target.value)} />
              </label>
            )}
          </div>
        )}
        {letzter ? (
          <p className="hinweis">Gilt bis auf Weiteres. Soll danach etwas anderes gelten, leg einen neuen Zeitabschnitt an.</p>
        ) : (
          zeitOk && (
            <p className="hinweis">
              {danach ? `Ab ${tagKurz(tagVerschieben(bis, 1))} gilt: ${werteText(danach)}.` : 'Ohne letzten Tag gilt das bis auf Weiteres.'}
            </p>
          )
        )}
        {ersetzt.length > 0 && (
          <p className="hinweis kasten">
            Überschneidet sich mit: {ersetzt.map((x) => `${richtungName(x.plan)} (${zeitraumText(liste, liste.indexOf(x))})`).join(', ')}. In
            deinem Zeitraum gilt dann nur noch dieser Abschnitt.
          </p>
        )}
      </section>

      {fehler && (
        <p className="fehler" role="alert">
          {fehler}
        </p>
      )}
      <button className="knopf gross" onClick={speichern}>
        Speichern
      </button>
      {alt && liste.length > 1 && (
        <button className="knopf gefahr" onClick={loeschen}>
          Abschnitt löschen
        </button>
      )}
    </Blatt>
  )
}
