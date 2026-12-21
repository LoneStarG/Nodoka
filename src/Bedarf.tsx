import { useState } from 'react'
import {
  FORMELN,
  QUELLEN,
  TAETIGKEITEN,
  alterAus,
  bedarf,
  grundumsatz,
  pal,
  ruheStunden,
  type Formel,
  type Profil,
  type Tagesablauf,
} from './energie'
import { profilSetzen, useDaten } from './store'
import { fmt, heute, zahl } from './util'

const STANDARD: Profil = {
  geschlecht: 'm',
  geburtsjahr: 0,
  groesse: 0,
  gewicht: 0,
  formel: 'mifflin',
  arbeitstage: 5,
  arbeitstag: { schlaf: 7.5, sitzen: 8, stehen: 2, gehen: 1, schwer: 0 },
  freitag: { schlaf: 8.5, sitzen: 1, stehen: 3, gehen: 2, schwer: 0 },
  plan: 0,
}

/** Gespeichertes Profil mit Standardwerten auffüllen (auch bei kaputten Sicherungen) */
function vollstaendig(p?: Partial<Profil>): Profil {
  const tag = (t: Partial<Tagesablauf> | undefined, s: Tagesablauf): Tagesablauf => {
    const n = (k: keyof Tagesablauf) => (Number.isFinite(t?.[k]) && (t?.[k] as number) >= 0 ? (t?.[k] as number) : s[k])
    return { schlaf: n('schlaf'), sitzen: n('sitzen'), stehen: n('stehen'), gehen: n('gehen'), schwer: n('schwer') }
  }
  const zahlOder = (x: unknown, s: number) => (typeof x === 'number' && Number.isFinite(x) ? x : s)
  return {
    geschlecht: p?.geschlecht === 'w' ? 'w' : 'm',
    geburtsjahr: zahlOder(p?.geburtsjahr, 0),
    groesse: zahlOder(p?.groesse, 0),
    gewicht: zahlOder(p?.gewicht, 0),
    kfa: typeof p?.kfa === 'number' ? p.kfa : undefined,
    formel: FORMELN.some((f) => f.id === p?.formel) ? (p!.formel as Formel) : 'mifflin',
    arbeitstage: zahlOder(p?.arbeitstage, 5),
    arbeitstag: tag(p?.arbeitstag, STANDARD.arbeitstag),
    freitag: tag(p?.freitag, STANDARD.freitag),
    plan: zahlOder(p?.plan, 0),
  }
}

const txt = (n: number | undefined) => (n ? fmt(n, 1) : '')

/** Stunden-Eingaben für einen Tag */
function TagFelder(props: { tag: Tagesablauf; setTag: (t: Tagesablauf) => void }) {
  const { tag } = props
  const [texte, setTexte] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(tag).map(([k, v]) => [k, fmt(v, 1)])),
  )
  const ruhe = ruheStunden(tag)
  return (
    <div className="tagesablauf">
      {TAETIGKEITEN.map((t) => (
        <label className="std-zeile" key={t.id}>
          <span>
            {t.name}
            {t.bsp && <small>{t.bsp}</small>}
          </span>
          {t.id === 'ruhe' ? (
            <b className={ruhe < 0 ? 'fehler' : ''}>{fmt(Math.max(0, ruhe), 1)} h</b>
          ) : (
            <span className="std-eingabe">
              <input
                inputMode="decimal"
                value={texte[t.id] ?? ''}
                onChange={(e) => {
                  const id = t.id as keyof Tagesablauf
                  setTexte({ ...texte, [id]: e.target.value })
                  const n = zahl(e.target.value)
                  props.setTag({ ...tag, [id]: n >= 0 && n <= 24 ? n : 0 })
                }}
                aria-label={`${t.name} in Stunden`}
              />
              h
            </span>
          )}
        </label>
      ))}
      {ruhe < 0 ? (
        <p className="fehler">Zusammen sind das mehr als 24 Stunden.</p>
      ) : (
        <p className="hinweis">
          „Ruhig sitzen" ist der Rest bis 24 h. Bewegungsfaktor (PAL) dieses Tages: <b>{fmt(pal(tag), 2)}</b>
        </p>
      )}
    </div>
  )
}

/** Bedarfsrechner: Grundumsatz × Bewegungsfaktor aus dem echten Tagesablauf */
export function Bedarf(props: { onZiel: (kcal: number) => void }) {
  const daten = useDaten()
  const [p, setP] = useState<Profil>(() => vollstaendig(daten.einstellungen.profil))
  const [tagArt, setTagArt] = useState<'arbeit' | 'frei'>('arbeit')
  const [text, setText] = useState(() => ({
    jahr: p.geburtsjahr ? String(p.geburtsjahr) : '',
    groesse: txt(p.groesse),
    gewicht: txt(p.gewicht),
    kfa: txt(p.kfa),
  }))
  const [gespeichert, setGespeichert] = useState(false)

  // letztes Gewicht aus dem Tagebuch (bis heute)
  const h = heute()
  const letzter = Object.keys(daten.gewichte)
    .filter((d) => d <= h)
    .sort()
    .pop()
  const tagebuchKg = letzter ? daten.gewichte[letzter] : null
  const kg = tagebuchKg ?? p.gewicht
  const alter = p.geburtsjahr > 1900 ? alterAus(p.geburtsjahr) : 0
  const b = alter > 0 && alter < 120 ? bedarf(p, kg) : null
  const zuViel = ruheStunden(p.arbeitstag) < 0 || ruheStunden(p.freitag) < 0

  const aendern = (neu: Partial<Profil>) => {
    setP({ ...p, ...neu })
    setGespeichert(false)
  }

  const uebernehmen = () => {
    if (!b) return
    profilSetzen({ ...p, gewicht: kg })
    props.onZiel(b.ziel)
    setGespeichert(true)
  }

  return (
    <section className="karte">
      <h3>Bedarf ausrechnen</h3>
      <p className="hinweis">
        Grundumsatz × Bewegungsfaktor aus deinem echten Tagesablauf. Sport trägst du im Tagebuch extra ein – er erhöht
        dann das Ziel an dem Tag.
      </p>
      <div className="umschalter">
        <button className={p.geschlecht === 'm' ? 'an' : ''} onClick={() => aendern({ geschlecht: 'm' })}>
          Mann
        </button>
        <button className={p.geschlecht === 'w' ? 'an' : ''} onClick={() => aendern({ geschlecht: 'w' })}>
          Frau
        </button>
      </div>
      <div className="reihe">
        <label className="feld">
          <span>Geburtsjahr</span>
          <input
            inputMode="numeric"
            value={text.jahr}
            placeholder="1995"
            onChange={(e) => {
              setText({ ...text, jahr: e.target.value })
              aendern({ geburtsjahr: zahl(e.target.value) || 0 })
            }}
          />
        </label>
        <label className="feld">
          <span>Größe (cm)</span>
          <input
            inputMode="decimal"
            value={text.groesse}
            onChange={(e) => {
              setText({ ...text, groesse: e.target.value })
              aendern({ groesse: zahl(e.target.value) || 0 })
            }}
          />
        </label>
        <label className="feld">
          <span>{tagebuchKg !== null ? 'kg (Tagebuch)' : 'Gewicht (kg)'}</span>
          {tagebuchKg !== null ? (
            <input value={fmt(tagebuchKg)} readOnly title="Letztes Gewicht aus dem Tagebuch" />
          ) : (
            <input
              inputMode="decimal"
              value={text.gewicht}
              onChange={(e) => {
                setText({ ...text, gewicht: e.target.value })
                aendern({ gewicht: zahl(e.target.value) || 0 })
              }}
            />
          )}
        </label>
      </div>

      <h4>Wie sieht dein Tag aus?</h4>
      <label className="feld">
        <span>Arbeits- oder Schultage pro Woche</span>
        <select value={p.arbeitstage} onChange={(e) => aendern({ arbeitstage: Number(e.target.value) })}>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <div className="umschalter">
        <button className={tagArt === 'arbeit' ? 'an' : ''} onClick={() => setTagArt('arbeit')}>
          Arbeitstag
        </button>
        <button className={tagArt === 'frei' ? 'an' : ''} onClick={() => setTagArt('frei')}>
          Freier Tag
        </button>
      </div>
      {tagArt === 'arbeit' ? (
        <TagFelder key="a" tag={p.arbeitstag} setTag={(t) => aendern({ arbeitstag: t })} />
      ) : (
        <TagFelder key="f" tag={p.freitag} setTag={(t) => aendern({ freitag: t })} />
      )}
      <p className="hinweis">Sport hier nicht mitzählen. Fahrradfahren zur Arbeit zählt als Sport.</p>

      <h4>Genauigkeit</h4>
      <label className="feld">
        <span>Formel für den Grundumsatz</span>
        <select value={p.formel} onChange={(e) => aendern({ formel: e.target.value as Formel })}>
          {FORMELN.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </label>
      <label className="feld">
        <span>Körperfett in % (freiwillig, z. B. von der Waage)</span>
        <input
          inputMode="decimal"
          value={text.kfa}
          onChange={(e) => {
            setText({ ...text, kfa: e.target.value })
            const n = zahl(e.target.value)
            aendern({ kfa: n > 0 ? n : undefined })
          }}
        />
      </label>

      <label className="feld">
        <span>Ziel</span>
        <select value={p.plan} onChange={(e) => aendern({ plan: Number(e.target.value) })}>
          <option value={-500}>Abnehmen, ca. 0,5 kg pro Woche (−500 kcal)</option>
          <option value={-250}>Langsam abnehmen (−250 kcal)</option>
          <option value={0}>Gewicht halten</option>
          <option value={250}>Langsam zunehmen (+250 kcal)</option>
          <option value={500}>Zunehmen (+500 kcal)</option>
        </select>
      </label>

      {zuViel ? (
        <p className="fehler">Bitte die Stunden prüfen: Ein Tag hat höchstens 24 Stunden.</p>
      ) : b ? (
        <>
          <table className="tabelle rechnung">
            <tbody>
              <tr>
                <td>Grundumsatz</td>
                <td>{fmt(b.grundumsatz, 0)} kcal</td>
              </tr>
              <tr>
                <td>× Bewegungsfaktor (Wochenschnitt)</td>
                <td>{fmt(b.pal, 2)}</td>
              </tr>
              <tr>
                <td>= Bedarf ohne Sport</td>
                <td>{fmt(b.alltag, 0)} kcal</td>
              </tr>
              {p.plan !== 0 && (
                <tr>
                  <td>{p.plan < 0 ? 'Abnehmen' : 'Zunehmen'}</td>
                  <td>
                    {p.plan > 0 ? '+' : '−'}
                    {fmt(Math.abs(p.plan), 0)} kcal
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          <div className="reihe">
            <p className="ergebnis">
              <b>{fmt(b.ziel, 0)} kcal</b> pro Tag
            </p>
            <button className="knopf" onClick={uebernehmen}>
              Als Ziel übernehmen
            </button>
          </div>
          {gespeichert && <p className="hinweis">Tagesziel und Angaben gespeichert.</p>}
          <details>
            <summary className="hinweis">Formeln im Vergleich</summary>
            <table className="tabelle">
              <tbody>
                {FORMELN.map((f) => {
                  const gu = grundumsatz(f.id, p.geschlecht, kg, p.groesse, alter, p.kfa)
                  return (
                    <tr key={f.id} className={f.id === p.formel ? 'an' : ''}>
                      <td>{f.name}</td>
                      <td>{gu === null ? '–' : `${fmt(gu, 0)} kcal`}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <p className="hinweis">
              Mifflin-St Jeor trifft in Vergleichsstudien bei den meisten Erwachsenen am besten. Müller wurde an
              Deutschen entwickelt. Katch-McArdle passt für sehr sportliche oder muskulöse Menschen, aber nur mit
              zuverlässigem Körperfettwert. Alle Formeln liegen bei einzelnen Menschen oft 10 % daneben: Vergleiche nach 2–3
              Wochen dein Gewicht im Verlauf und passe das Ziel an.
            </p>
          </details>
        </>
      ) : (
        <p className="hinweis">Bitte Geburtsjahr, Größe und Gewicht eingeben.</p>
      )}
      <details>
        <summary className="hinweis">Quellen</summary>
        <ul className="quellen">
          {QUELLEN.map((q) => (
            <li key={q}>{q}</li>
          ))}
        </ul>
      </details>
    </section>
  )
}
