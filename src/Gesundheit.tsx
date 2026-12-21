// Gesundheits-Tab: Ernährungs-Feedback im Wochenschnitt (keine Diagnose).
// Täglich zählen nur kcal und Makros (Tagebuch); hier geht es um Vitamine,
// Mineralstoffe, Ballaststoffe und Fettsäuren über 7, 14 oder 28 Tage.
import { useEffect, useMemo, useState } from 'react'
import { bericht, TAG_MIN_ANTEIL, type Ergebnis, type Offen, type Status } from './auswertung'
import { blsGeladen, blsMikroLaden, HERKUNFT_TEXT, offNachladen, type Herkunft } from './mikro'
import { GRUPPEN, mengeText, NDEF, person, type GesundheitsProfil, type NId } from './naehrstoffe'
import { Nachtragen } from './Nachtragen'
import { gesundheitSetzen, useDaten } from './store'
import { tipps } from './tipps'
import type { Lebensmittel } from './types'
import { fmt, heute, tagVerschieben, zahl } from './util'

const STATUS: Record<Status, string> = {
  gut: 'gut abgedeckt',
  blick: 'im Blick behalten',
  oefter: 'öfter einbauen',
  rahmen: 'im Rahmen',
  viel: 'eher viel',
  info: 'Info',
  praeparat: 'über Präparat',
  wenig: 'noch offen',
}

function pct(x: number): string {
  return `${Math.round(x * 100)} %`
}

/** Spanne in Prozent, auf 5 gerundet (die Genauigkeit ist ohnehin begrenzt) */
function spanne(e: Ergebnis): string {
  const r = e.ref!.wert
  const lo = Math.floor((e.lo / r) * 20) * 5
  const hi = Math.ceil((e.hi / r) * 20) * 5
  return `${lo}–${hi} %`
}

function Balken({ e }: { e: Ergebnis }) {
  if (!e.ref || e.status === 'info' || !e.genug) return null
  const max = Math.max(1.5, Math.min(3, e.hi / e.ref.wert))
  const x = (v: number) => `${Math.min(100, (v / e.ref!.wert / max) * 100)}%`
  return (
    <span className={`n-balken ${e.status}`} aria-hidden>
      <span className="n-band" style={{ left: x(e.lo), width: `calc(${x(e.hi)} - ${x(e.lo)})` }} />
      <span className="n-mitte" style={{ left: x(e.mitte) }} />
      <span className="n-ziel" style={{ left: x(e.ref.wert) }} />
    </span>
  )
}

function Zeile({ e, offen, onClick }: { e: Ergebnis; offen: boolean; onClick: () => void }) {
  const d = NDEF[e.id]
  const kurz =
    e.status === 'wenig'
      ? !e.genug
        ? 'noch zu wenig Tage'
        : 'zu wenig erfasst'
      : e.status === 'info' || !e.ref
        ? `Ø ${mengeText(e.mitte, d.einheit)}`
        : STATUS[e.status]
  return (
    <button className={offen ? 'n-zeile an' : 'n-zeile'} onClick={onClick} aria-expanded={offen}>
      <span className="n-name">{d.name}</span>
      <span className={`n-status ${e.status}`}>{kurz}</span>
      <Balken e={e} />
    </button>
  )
}

function herkunftText(h: Partial<Record<Herkunft, number>>): string {
  const summe = Object.values(h).reduce((s, x) => s + (x ?? 0), 0)
  if (!(summe > 0)) return ''
  return (Object.entries(h) as [Herkunft, number][])
    .sort((a, b) => b[1] - a[1])
    .filter(([, x]) => x / summe >= 0.05)
    .map(([k, x]) => `${pct(x / summe)} ${HERKUNFT_TEXT[k]}`)
    .join(', ')
}

function Details({ e, gp }: { e: Ergebnis; gp: GesundheitsProfil }) {
  const d = NDEF[e.id]
  const m = (x: number) => mengeText(x, d.einheit)
  const monat = Number(heute().slice(5, 7)) - 1
  if (!e.genug)
    return (
      <div className="n-details">
        <p>
          Für eine Einschätzung braucht es mindestens {d.minTage} gut erfasste Tage in den letzten {e.zeitraum} Tagen (bisher{' '}
          {e.tage}). Ein Tag zählt, wenn mindestens {pct(TAG_MIN_ANTEIL)} deines Tagesziels eingetragen sind.
        </p>
      </div>
    )
  return (
    <div className="n-details">
      {e.id === 'VITD' ? (
        <p>
          Vitamin D bildet dein Körper vor allem mit Sonnenlicht, Essen liefert meist nur einen kleinen Teil. Deine Lebensmittel
          lieferten im Schnitt {m(e.mitte)} pro Tag.
          {(monat >= 9 || monat <= 2) &&
            ' Von Oktober bis März reicht die Sonne in Deutschland meist nicht. Ob du gut versorgt bist, zeigt nur ein Bluttest, das kannst du ärztlich besprechen.'}
        </p>
      ) : (
        <p>
          {e.id === 'NACL' ? 'Mindestens ' : 'Im Schnitt '}
          <b>{m(e.mitte)}</b> pro Tag aus deinen Einträgen (letzte {e.zeitraum} Tage, {e.tage} Tage gezählt)
          {e.id === 'NACL' ? '. Salz beim Kochen und am Tisch ist nicht enthalten.' : '.'}
        </p>
      )}
      {e.ref && e.id !== 'VITD' && (
        <p>
          {NDEF[e.id].art === 'grenze' ? 'Orientierung: höchstens ' : 'Referenzwert: '}
          {m(e.ref.wert)} ({e.ref.quelle}).{' '}
          {e.status !== 'praeparat' && (
            <>
              Das sind etwa <b>{pct(e.mitte / e.ref.wert)}</b>, realistisch {spanne(e)}.
            </>
          )}
        </p>
      )}
      {e.status === 'praeparat' && <p>Du hast angegeben, dass du dafür ein Präparat nimmst. Die App bewertet das deshalb nicht.</p>}
      <p>
        Erfasst: {pct(e.erfasst)} deines Essens hat hierfür einen Wert
        {e.erfasst < 0.98 ? ', der Rest ist hochgerechnet und macht die Spanne breiter' : ''}.
        {e.offenHi > 0 &&
          ` Dazu kommen vielleicht bis zu ${m(e.offenHi)} pro Tag aus Getränken ohne Angaben (siehe „Nicht mitgerechnet“).`}
      </p>
      {e.id === 'ID' && (
        <p>
          {gp.jodsalz === 'ja'
            ? 'Jodsalz beim Kochen ist mit etwa 30–60 µg pro Tag eingerechnet (rund 20 µg pro Gramm).'
            : gp.jodsalz === 'nein'
              ? 'Ohne Jodsalz im Haushalt kommt Jod vor allem aus Fisch, Milch und Eiern.'
              : 'Wenn du zu Hause Jodsalz nimmst, kommen etwa 20 µg pro Gramm dazu. Gib es unten bei „Angaben“ an, dann wird es eingerechnet.'}
        </p>
      )}
      {e.id === 'SUGAR' && (
        <p>
          Gezählt wird aller Zucker, auch der aus Obst und Milch. Die Empfehlung gilt eigentlich nur für zugesetzten Zucker, deshalb
          ist das nur eine grobe Orientierung.
        </p>
      )}
      {e.id === 'VITK' && <p>Einen Teil von Vitamin K bilden Darmbakterien, deshalb zeigt die App hier keine Bewertung.</p>}
      {e.quellen.length > 0 && (
        <p>
          Am meisten kam aus: {e.quellen.map((q) => `${q.name} (${m(q.menge)})`).join(', ')}.
        </p>
      )}
      {herkunftText(e.herkunft) && <p className="leise">Herkunft der Werte: {herkunftText(e.herkunft)}.</p>}
    </div>
  )
}

function ProfilKarte(props: { gp: GesundheitsProfil; brauchtBasis: boolean; frau: boolean }) {
  const { gp } = props
  const [jahr, setJahr] = useState(gp.geburtsjahr ? String(gp.geburtsjahr) : '')
  const setze = (x: Partial<GesundheitsProfil>) => gesundheitSetzen({ ...gp, ...x })
  const wahl = <T extends string | boolean | undefined>(wert: T, aktuell: T, text: string, x: Partial<GesundheitsProfil>) => (
    <button key={String(wert)} className={aktuell === wert ? 'chip an' : 'chip'} onClick={() => setze(x)}>
      {text}
    </button>
  )
  const praep = gp.praeparate ?? []
  const umPraep = (id: NId) => setze({ praeparate: praep.includes(id) ? praep.filter((x) => x !== id) : [...praep, id] })
  return (
    <div className="n-profil">
      {props.brauchtBasis && (
        <>
          <p className="hinweis">Für passende Referenzwerte braucht die App Geschlecht und Geburtsjahr (oder fülle den Bedarfsrechner unter „Konto“ aus).</p>
          <div className="chips">
            {wahl('w', gp.geschlecht, 'Frau', { geschlecht: 'w' })}
            {wahl('m', gp.geschlecht, 'Mann', { geschlecht: 'm' })}
          </div>
          <label className="feld">
            <span>Geburtsjahr</span>
            <input
              inputMode="numeric"
              value={jahr}
              onChange={(e) => setJahr(e.target.value)}
              onBlur={() => {
                const j = zahl(jahr)
                const jetzt = new Date().getFullYear()
                if (j >= jetzt - 110 && j <= jetzt - 10) setze({ geburtsjahr: Math.round(j) })
              }}
            />
          </label>
        </>
      )}
      {props.frau && (
        <>
          <h3>Regelblutung</h3>
          <div className="chips">
            {wahl(true, gp.menstruation, 'ja', { menstruation: true })}
            {wahl(false, gp.menstruation, 'nein', { menstruation: false })}
          </div>
          <h3>Schwanger oder stillend</h3>
          <div className="chips">
            {wahl(undefined, gp.phase, 'nein', { phase: undefined })}
            {wahl('schwanger', gp.phase, 'schwanger', { phase: 'schwanger' })}
            {wahl('stillend', gp.phase, 'stillend', { phase: 'stillend' })}
          </div>
        </>
      )}
      <h3>Rauchst du?</h3>
      <div className="chips">
        {wahl(false, gp.raucher ?? false, 'nein', { raucher: false })}
        {wahl(true, gp.raucher ?? false, 'ja', { raucher: true })}
      </div>
      <h3>Ernährung</h3>
      <div className="chips">
        {wahl('alles', gp.ernaehrung ?? 'alles', 'alles', { ernaehrung: 'alles' })}
        {wahl('vegetarisch', gp.ernaehrung ?? 'alles', 'vegetarisch', { ernaehrung: 'vegetarisch' })}
        {wahl('vegan', gp.ernaehrung ?? 'alles', 'vegan', { ernaehrung: 'vegan' })}
      </div>
      <h3>Jodsalz zu Hause</h3>
      <div className="chips">
        {wahl('ja', gp.jodsalz ?? 'unbekannt', 'ja', { jodsalz: 'ja' })}
        {wahl('nein', gp.jodsalz ?? 'unbekannt', 'nein', { jodsalz: 'nein' })}
        {wahl('unbekannt', gp.jodsalz ?? 'unbekannt', 'weiß nicht', { jodsalz: 'unbekannt' })}
      </div>
      <h3>Präparate (werden nicht bewertet)</h3>
      <div className="chips">
        {(['VITB12', 'VITD', 'ID', 'FE', 'MG'] as NId[]).map((id) => (
          <button key={id} className={praep.includes(id) ? 'chip an' : 'chip'} onClick={() => umPraep(id)}>
            {NDEF[id].name}
          </button>
        ))}
      </div>
      <button className="knopf zweit" onClick={() => setze({ aus: true })}>
        Gesundheits-Tab ausblenden
      </button>
      <p className="hinweis">Wieder einblenden kannst du ihn unter „Konto“.</p>
    </div>
  )
}

function OffenZeile({ o, onNachtragen }: { o: Offen; onNachtragen?: () => void }) {
  return (
    <div className="n-offen">
      <span className="eintrag-name">
        {o.name}
        <small>
          {o.anzahl}× in 4 Wochen
          {o.hinweis
            ? ` · enthält wahrscheinlich ${o.fehlt.map((id) => NDEF[id].name).join(', ')}`
            : o.kcal > 0
              ? ` · ${fmt(o.kcal, 0)} kcal ohne Nährstoffdaten`
              : ''}
        </small>
      </span>
      {onNachtragen && (
        <button className="text-knopf" onClick={onNachtragen}>
          Nachtragen
        </button>
      )}
    </div>
  )
}

export default function Gesundheit() {
  const daten = useDaten()
  const gp = daten.einstellungen.gesundheit ?? {}
  const p = person(daten.einstellungen.profil, gp)
  const [blsOk, setBlsOk] = useState(blsGeladen())
  const [neuGeladen, setNeuGeladen] = useState(0)
  const [offen, setOffen] = useState<NId | null>(null)
  const [profil, setProfil] = useState(!p)
  const [nachtragen, setNachtragen] = useState<Lebensmittel | null>(null)
  const [alleOffen, setAlleOffen] = useState(false)
  const h = heute()

  useEffect(() => {
    let aktiv = true
    void blsMikroLaden().then((ok) => aktiv && setBlsOk(ok))
    // Produkte aus der Offline-Liste haben keine Kategorien: bei Open Food Facts nachschlagen
    const seit = tagVerschieben(h, -27)
    const codes = daten.eintraege
      .filter((e) => e.datum >= seit && e.lmId?.startsWith('off:'))
      .map((e) => daten.lebensmittel.find((x) => x.id === e.lmId))
      .filter((lm): lm is Lebensmittel => !!lm?.barcode && !lm.kategorien && !lm.mikro)
      .map((lm) => lm.barcode!)
    if (codes.length) void offNachladen(codes).then((n) => aktiv && n > 0 && setNeuGeladen((x) => x + n))
    return () => {
      aktiv = false
    }
    // nur beim Öffnen des Tabs
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // blsOk und neuGeladen: neu rechnen, sobald Nährstoffdaten nachgeladen sind
  const b = useMemo(() => {
    void blsOk
    void neuGeladen
    return bericht(daten, person(daten.einstellungen.profil, daten.einstellungen.gesundheit ?? {}), h)
  }, [daten, blsOk, neuGeladen, h])
  const eigene = useMemo(() => new Map(daten.lebensmittel.map((x) => [x.id, x])), [daten.lebensmittel])
  const ideen = useMemo(() => (p ? tipps(b, p, eigene, (id) => NDEF[id].einheit) : []), [b, p, eigene])

  if (nachtragen) return <Nachtragen lm={nachtragen} onFertig={() => setNachtragen(null)} />

  const nach = (s: Status) => b.ergebnisse.filter((e) => e.status === s).map((e) => NDEF[e.id].name)
  const gut = [...nach('gut'), ...nach('rahmen')]
  const oefter = nach('oefter')
  const blick = [...nach('blick'), ...nach('viel')]
  const genugDaten = b.tage7 >= 4
  const schwanger = p?.geschlecht === 'w' && gp.phase
  const offenListe = alleOffen ? b.offen : b.offen.slice(0, 5)

  return (
    <div className="seite">
      <h1>Gesundheit</h1>
      <p className="hinweis">
        Ernährungs-Feedback aus deinen Einträgen, im Wochenschnitt. Einzelne Tage zählen hier nicht, es geht um Muster. Das ist
        eine Schätzung und keine medizinische Bewertung.
      </p>

      {!blsOk && (
        <p className="hinweis kasten">
          Die Nährstoffdaten aus dem Bundeslebensmittelschlüssel werden noch geladen oder fehlen. Bis dahin zählen nur Werte von
          Packungen und selbst nachgetragene.
        </p>
      )}
      {schwanger && (
        <p className="hinweis kasten">
          In der Schwangerschaft und Stillzeit gelten eigene Werte. Folsäure und Jod bitte ärztlich abstimmen, die App ersetzt das
          nicht.
        </p>
      )}

      <section className="karte">
        <h3>Letzte 7 Tage</h3>
        {!genugDaten ? (
          <p className="hinweis">
            Noch zu wenig Einträge für eine Einschätzung: {b.tage7} von mindestens 4 Tagen sind gut erfasst. Ein Tag zählt, wenn
            mindestens {pct(TAG_MIN_ANTEIL)} deines Tagesziels eingetragen sind.
          </p>
        ) : (
          <>
            <p>
              {b.tage7} Tage gezählt, im Schnitt {fmt(b.kcal7, 0)} kcal.
            </p>
            {gut.length > 0 && (
              <p>
                <b>Läuft gut:</b> {gut.join(', ')}.
              </p>
            )}
            {oefter.length > 0 && (
              <p>
                <b>Öfter einbauen:</b> {oefter.join(', ')}.
              </p>
            )}
            {blick.length > 0 && (
              <p>
                <b>Im Blick behalten:</b> {blick.join(', ')}.
              </p>
            )}
          </>
        )}
      </section>

      {genugDaten && ideen.length > 0 && (
        <section className="karte">
          <h3>Ideen für die nächsten Tage</h3>
          {ideen.map((t) => (
            <div key={t.id} className="n-tipp">
              <b>{NDEF[t.id].name}</b>
              <ul>
                {t.ideen.map((i) => (
                  <li key={i.name}>
                    {i.name}
                    {i.schonGegessen && <span className="n-schon"> isst du schon</span>}: {i.text}
                  </li>
                ))}
              </ul>
              {t.zusatz && <p className="hinweis">{t.zusatz}</p>}
            </div>
          ))}
        </section>
      )}

      {GRUPPEN.map((g) => (
        <section className="karte" key={g.id}>
          <h3>{g.name}</h3>
          {b.ergebnisse
            .filter((e) => NDEF[e.id].gruppe === g.id)
            .map((e) => (
              <div key={e.id}>
                <Zeile e={e} offen={offen === e.id} onClick={() => setOffen(offen === e.id ? null : e.id)} />
                {offen === e.id && <Details e={e} gp={gp} />}
              </div>
            ))}
        </section>
      ))}

      <section className="karte">
        <h3>Nicht mitgerechnet</h3>
        {b.offen.length === 0 ? (
          <p className="hinweis">In den letzten 4 Wochen haben alle Einträge Nährstoffdaten.</p>
        ) : (
          <>
            <p className="hinweis">
              Diese Einträge haben keine oder nur wenige Nährstoffwerte. Sie liefern vermutlich trotzdem etwas, deshalb ist die
              Spanne breiter. Mit Werten vom Etikett wird die Rechnung genauer.
            </p>
            {offenListe.map((o) => {
              const lm = o.lm && daten.lebensmittel.find((x) => x.id === o.lm!.id)
              return (
                <OffenZeile
                  key={o.lmId}
                  o={o}
                  onNachtragen={lm && !lm.rezept && !lm.nurPortion ? () => setNachtragen(lm) : undefined}
                />
              )
            })}
            {b.offen.length > offenListe.length && (
              <button className="text-knopf" onClick={() => setAlleOffen(true)}>
                Alle {b.offen.length} zeigen
              </button>
            )}
          </>
        )}
      </section>

      <section className="karte">
        <button className="n-zeile" onClick={() => setProfil(!profil)} aria-expanded={profil}>
          <span className="n-name">Angaben für passende Werte</span>
          <span className="n-status info">{profil ? 'zuklappen' : 'ändern'}</span>
        </button>
        {profil && (
          <ProfilKarte gp={gp} brauchtBasis={!daten.einstellungen.profil?.geburtsjahr} frau={(p?.geschlecht ?? gp.geschlecht) === 'w'} />
        )}
      </section>

      <p className="fuss">
        Referenzwerte: DGE/ÖGE 2025, für EPA+DHA EFSA. Nährstoffdaten: Bundeslebensmittelschlüssel (BLS) 4.0, Max Rubner-Institut,
        Lizenz CC BY 4.0; Open Food Facts (ODbL). Die Spannen sind eigene Abschätzungen. Werte unter dem Referenzwert bedeuten
        nicht, dass dir etwas fehlt; das kann nur ein Bluttest zeigen. Mehr dazu in docs/naehrstoffe.md im Projekt.
      </p>
    </div>
  )
}
