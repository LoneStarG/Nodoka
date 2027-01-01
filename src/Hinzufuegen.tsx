import { useEffect, useMemo, useState } from 'react'
import { Blatt, LmZeile } from './Blatt'
import { blsLaden, blsSuche } from './bls'
import { GERICHTE } from './gerichte'
import { GruppeEditor, GruppeEintragen, GruppenZeile, portionEintragen, RezeptZeile } from './Favoriten'
import { LmEditor } from './LmEditor'
import { alleMahlzeiten } from './mahlzeiten'
import { MahlzeitWahl } from './MahlzeitenAnpassen'
import { Menge } from './Menge'
import { produktPerCode, produktSuche } from './off'
import { gemeinsamPerCode, gemeinsameSuche } from './gemeinsam'
import { produkteGeladen, produkteLaden, produkteSuche, produktOffline } from './produkte'
import { Scanner } from './Scanner'
import { eintragSpeichern, lmSpeichern, useDaten } from './store'
import { useSync } from './sync'
import type { Gruppe, GruppenTeil, Lebensmittel, Mahlzeit, Zutat } from './types'
import { fmt, neueId, normal, passt, zahl } from './util'

interface Props {
  modus: 'eintrag' | 'zutat' | 'teil'
  datum: string
  mahlzeit: Mahlzeit
  onZutat?: (z: Zutat) => void
  onTeil?: (t: GruppenTeil) => void
  onZurueck: () => void
}

export function leeresLm(teil: Partial<Lebensmittel> = {}): Lebensmittel {
  return {
    id: neueId(),
    name: '',
    basis: 'g',
    kcal100: NaN,
    einheiten: [],
    quelle: 'eigen',
    genutzt: 0,
    zuletzt: 0,
    ...teil,
  }
}

/** Suchen, scannen oder schnell eintragen */
export function Hinzufuegen(props: Props) {
  const daten = useDaten()
  const [suche, setSuche] = useState('')
  const [online, setOnline] = useState<Lebensmittel[] | null>(null)
  const [laedt, setLaedt] = useState(false)
  const [fehler, setFehler] = useState('')
  const [gewaehlt, setGewaehlt] = useState<Lebensmittel | null>(null)
  const [scanner, setScanner] = useState(false)
  const [schnell, setSchnell] = useState(false)
  const [editor, setEditor] = useState<{ lm: Lebensmittel; hinweis: string } | null>(null)
  const [gruppe, setGruppe] = useState<Gruppe | null>(null)
  const [neueGruppe, setNeueGruppe] = useState<Gruppe | null>(null)
  const eintrag = props.modus === 'eintrag'
  const [ansicht, setAnsicht] = useState<'favoriten' | 'rezepte' | null>(null)
  const [mz, setMz] = useState(props.mahlzeit)
  /** Seit dem Öffnen schon etwas eingetragen? */
  const [dabei, setDabei] = useState(false)

  /** Nach dem Eintragen hier bleiben, damit man die ganze Mahlzeit am Stück eingeben kann */
  const eingetragen = (mahlzeit: Mahlzeit) => {
    setMz(mahlzeit)
    setDabei(true)
    setGewaehlt(null)
    setGruppe(null)
    setSchnell(false)
    setAnsicht(null)
    setSuche('')
    setOnline(null)
    setFehler('')
  }

  const eigene = daten.lebensmittel
  /** Eigene Fassung bevorzugen (dort stehen die eigenen Einheiten) */
  const eigeneFassung = (lm: Lebensmittel) =>
    eigene.find((x) => x.id === lm.id || (lm.barcode && x.barcode === lm.barcode)) ?? lm

  const lokal = useMemo(() => {
    const s = suche.trim()
    if (!s) return [...eigene].sort((a, b) => b.zuletzt - a.zuletzt).slice(0, 40)
    const ids = new Set(eigene.map((x) => x.id))
    const meine = eigene
      .filter((x) => passt(`${x.name} ${x.marke ?? ''}`, s))
      .sort((a, b) => b.genutzt - a.genutzt)
    const liste = GERICHTE.filter((x) => !ids.has(x.id) && passt(x.name, s))
    // Treffer am Wortanfang zuerst
    const vorn = (x: Lebensmittel) => (normal(x.name).startsWith(normal(s)) ? 0 : 1)
    liste.sort((a, b) => vorn(a) - vorn(b))
    return [...meine, ...liste]
  }, [suche, eigene])

  // Favoriten-Gruppen und Rezepte (nur beim Eintragen ins Tagebuch)
  const gruppen = useMemo(() => {
    if (!eintrag) return []
    const s = suche.trim()
    return daten.gruppen
      .filter((g) => !s || passt(`${g.name} ${g.teile.map((t) => t.name).join(' ')}`, s))
      .sort((a, b) => b.zuletzt - a.zuletzt)
  }, [suche, daten.gruppen, eintrag])
  const rezepte = useMemo(
    () =>
      eintrag
        ? eigene.filter((x) => x.quelle === 'rezept').sort((a, b) => b.zuletzt - a.zuletzt || a.name.localeCompare(b.name, 'de'))
        : [],
    [eigene, eintrag],
  )

  // Nährwertdatenbank BLS im Hintergrund laden
  const [blsBereit, setBlsBereit] = useState(false)
  useEffect(() => {
    let aktiv = true
    blsLaden().then(
      () => aktiv && setBlsBereit(true),
      () => {},
    )
    return () => {
      aktiv = false
    }
  }, [])
  const bls = useMemo(() => {
    const s = suche.trim()
    if (!blsBereit || s.length < 2) return []
    return blsSuche(s, new Set(eigene.map((x) => x.id)))
  }, [suche, eigene, blsBereit])

  // Gemeinsame Produktdatenbank (nur mit Konto)
  const konto = useSync().konto
  const [gemeinsam, setGemeinsam] = useState<{ text: string; liste: Lebensmittel[] }>({ text: '', liste: [] })
  useEffect(() => {
    const s = suche.trim()
    if (!konto || s.length < 2) return
    let aktiv = true
    const t = setTimeout(() => {
      gemeinsameSuche(s).then(
        (liste) => aktiv && setGemeinsam({ text: s, liste }),
        () => {},
      )
    }, 350)
    return () => {
      aktiv = false
      clearTimeout(t)
    }
  }, [suche, konto])
  const geteilt = useMemo(() => {
    if (!konto || gemeinsam.text !== suche.trim()) return []
    const ids = new Set(eigene.map((x) => x.id))
    const codes = new Set(eigene.map((x) => x.barcode).filter(Boolean))
    return gemeinsam.liste.filter((x) => !ids.has(x.id) && !(x.barcode && codes.has(x.barcode)))
  }, [gemeinsam, suche, eigene, konto])

  // Markenprodukte (Open Food Facts, offline) erst laden, wenn gesucht wird
  const [prodStatus, setProdStatus] = useState<'aus' | 'laedt' | 'bereit' | 'fehler'>(
    produkteGeladen() ? 'bereit' : 'aus',
  )
  const sucht = suche.trim().length >= 2
  useEffect(() => {
    if (!sucht || prodStatus !== 'aus') return
    setProdStatus('laedt')
    produkteLaden().then(
      () => setProdStatus('bereit'),
      () => setProdStatus('fehler'),
    )
  }, [sucht, prodStatus])
  const produkte = useMemo(() => {
    const s = suche.trim()
    if (prodStatus !== 'bereit' || s.length < 2) return []
    return produkteSuche(s, new Set(eigene.map((x) => x.id)))
  }, [suche, eigene, prodStatus])

  const onlineSuchen = async () => {
    setLaedt(true)
    setFehler('')
    try {
      setOnline(await produktSuche(suche.trim()))
    } catch {
      setFehler('Die Online-Suche hat nicht geklappt. Prüfe die Internetverbindung und versuche es noch einmal.')
    }
    setLaedt(false)
  }

  const codeGefunden = async (code: string) => {
    setScanner(false)
    setFehler('')
    const meins = eigene.find((x) => x.barcode === code)
    if (meins) return setGewaehlt(meins)
    setLaedt(true)
    try {
      // zuerst in der gemeinsamen Datenbank (dort stehen auch Korrekturen)
      let lm: Lebensmittel | null = await gemeinsamPerCode(code).catch(() => null)
      if (!lm) {
        try {
          lm = await produktPerCode(code)
        } catch (e) {
          // ohne Internet: in der Offline-Liste nachsehen
          await produkteLaden().catch(() => {})
          lm = produktOffline(code)
          if (!lm) throw e
        }
      }
      if (!lm) {
        await produkteLaden().catch(() => {})
        lm = produktOffline(code)
      }
      if (!lm)
        setEditor({
          lm: leeresLm({ barcode: code, quelle: 'scan' }),
          hinweis: `Der Code ${code} ist nicht in der Datenbank. Trage die Werte von der Packung einmal ein – beim nächsten Scannen kennt die App das Produkt.`,
        })
      else if (!Number.isFinite(lm.kcal100))
        setEditor({
          lm,
          hinweis: 'Zu diesem Produkt fehlen die kcal in der Datenbank. Trage sie von der Packung ein.',
        })
      else setGewaehlt(lm)
    } catch {
      setFehler('Das Produkt konnte nicht abgerufen werden. Prüfe die Internetverbindung.')
    }
    setLaedt(false)
  }

  if (gruppe)
    return (
      <GruppeEintragen
        gruppe={gruppe}
        datum={props.datum}
        mahlzeit={mz}
        onZurueck={() => setGruppe(null)}
        onFertig={eingetragen}
      />
    )

  if (neueGruppe)
    return (
      <GruppeEditor
        gruppe={neueGruppe}
        neu
        onZurueck={() => setNeueGruppe(null)}
        onGespeichert={(g) => {
          setNeueGruppe(null)
          setGruppe(g)
        }}
      />
    )

  if (scanner) return <Scanner onCode={codeGefunden} onZurueck={() => setScanner(false)} />

  if (editor)
    return (
      <LmEditor
        lm={editor.lm}
        titel="Neues Lebensmittel"
        hinweis={editor.hinweis || undefined}
        onZurueck={() => setEditor(null)}
        onSpeichern={(lm) => {
          lmSpeichern(lm)
          setEditor(null)
          setGewaehlt(lm)
        }}
      />
    )

  if (gewaehlt)
    return (
      <Menge
        lm={gewaehlt}
        modus={props.modus}
        datum={props.datum}
        mahlzeit={mz}
        onZurueck={() => setGewaehlt(null)}
        onFertig={eingetragen}
        onZutat={props.onZutat}
        onTeil={props.onTeil}
      />
    )

  if (schnell) return <Schnell datum={props.datum} mahlzeit={mz} onZurueck={() => setSchnell(false)} onFertig={eingetragen} />

  const neuerFavorit = () =>
    setNeueGruppe({ id: neueId(), name: '', mahlzeit: mz, teile: [], genutzt: 0, zuletzt: Date.now() })

  if (ansicht === 'favoriten')
    return (
      <Blatt key="favoriten" titel="★ Favoriten" onZurueck={() => setAnsicht(null)}>
        {!daten.gruppen.length && (
          <p className="hinweis">
            Isst du oft dasselbe, z. B. ein Frühstück mit Brot, Aufstrich und O-Saft? Trag es einmal ein und tippe dann
            im Tagebuch bei der Mahlzeit auf „☆ Als Favorit speichern". Oder stell ihn hier selbst zusammen.
          </p>
        )}
        <div className="liste">
          {[...daten.gruppen]
            .sort((a, b) => b.zuletzt - a.zuletzt)
            .map((g) => (
              <GruppenZeile key={g.id} gruppe={g} onClick={() => setGruppe(g)} />
            ))}
        </div>
        <button className="knopf zweit" onClick={neuerFavorit}>
          + Neuen Favoriten zusammenstellen
        </button>
      </Blatt>
    )

  if (ansicht === 'rezepte')
    return (
      <Blatt key="rezepte" titel="♨ Rezepte" onZurueck={() => setAnsicht(null)}>
        {!rezepte.length && (
          <p className="hinweis">
            Noch keine Rezepte. Lege sie im Reiter „Rezepte" unten an, dann kannst du hier mit „+ 1 Portion" direkt
            eintragen.
          </p>
        )}
        {rezepte.length > 0 && <p className="hinweis">„+ 1 Portion" trägt sofort ein. Für eine andere Menge den Namen antippen.</p>}
        <div className="liste">
          {rezepte.map((lm) => (
            <RezeptZeile
              key={lm.id}
              lm={lm}
              onClick={() => setGewaehlt(lm)}
              onPortion={() => {
                portionEintragen(lm, props.datum, mz)
                eingetragen(mz)
              }}
            />
          ))}
        </div>
      </Blatt>
    )

  const s = suche.trim()
  const mzName = alleMahlzeiten(daten).find((m) => m.id === mz)?.name ?? 'Hinzufügen'

  return (
    <Blatt
      key="suche" // eigener Schlüssel je Ansicht, sonst bleibt der Scrollstand der vorigen
      titel={props.modus === 'zutat' ? 'Zutat wählen' : props.modus === 'teil' ? 'Zur Gruppe hinzufügen' : mzName}
      onZurueck={props.onZurueck}
      aktion={
        dabei && (
          <button className="knopf fertig" onClick={props.onZurueck}>
            Fertig
          </button>
        )
      }
    >
      {dabei && <Bisher datum={props.datum} mahlzeit={mz} name={mzName} />}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (s.length >= 2) onlineSuchen()
        }}
      >
        <input
          className="suche"
          type="search"
          enterKeyHint="search"
          placeholder="Suchen, z. B. Döner oder Salami"
          value={suche}
          onChange={(e) => {
            setSuche(e.target.value)
            setOnline(null)
            setFehler('')
          }}
        />
      </form>
      <div className="schnellwahl">
        <button className="kachel" onClick={() => setScanner(true)}>
          <span className="kachel-bild">▮▯▮▮▯▮</span>
          Scannen
        </button>
        {props.modus === 'eintrag' && (
          <button className="kachel" onClick={() => setSchnell(true)}>
            <span className="kachel-bild">⚡</span>
            Schnelleintrag
          </button>
        )}
        <button className="kachel" onClick={() => setEditor({ lm: leeresLm({ name: s }), hinweis: '' })}>
          <span className="kachel-bild">＋</span>
          Neu anlegen
        </button>
      </div>
      {eintrag && (
        <div className="schnellwahl">
          <button className="kachel" onClick={() => setAnsicht('favoriten')}>
            <span className="kachel-bild">★</span>
            Favoriten{daten.gruppen.length ? ` (${daten.gruppen.length})` : ''}
          </button>
          <button className="kachel" onClick={() => setAnsicht('rezepte')}>
            <span className="kachel-bild">♨</span>
            Rezepte{rezepte.length ? ` (${rezepte.length})` : ''}
          </button>
        </div>
      )}

      {laedt && <p className="hinweis">Lädt …</p>}
      {fehler && <p className="fehler">{fehler}</p>}

      {eintrag && s && gruppen.length > 0 && (
        <>
          <h3>Favoriten</h3>
          <div className="liste">
            {gruppen.map((g) => (
              <GruppenZeile key={g.id} gruppe={g} onClick={() => setGruppe(g)} />
            ))}
          </div>
        </>
      )}

      {!s && <h3>{lokal.length ? 'Zuletzt gegessen' : 'So geht’s'}</h3>}
      {!s && !lokal.length && (
        <p className="hinweis">
          Tippe oben ein, was du gegessen hast (z. B. „Döner"), oder scanne den Strichcode einer Packung. Was du einmal
          eingetragen hast, steht danach hier zum schnellen Antippen.
        </p>
      )}
      <div className="liste">
        {lokal.map((lm) => (
          <LmZeile key={lm.id} lm={lm} onClick={() => setGewaehlt(lm)} />
        ))}
      </div>

      {geteilt.length > 0 && (
        <>
          <h3>Gemeinsame Datenbank</h3>
          <div className="liste">
            {geteilt.map((lm) => (
              <LmZeile key={lm.id} lm={lm} onClick={() => setGewaehlt(lm)} />
            ))}
          </div>
        </>
      )}

      {bls.length > 0 && (
        <>
          <h3>Nährwertdatenbank (BLS)</h3>
          <div className="liste">
            {bls.map((lm) => (
              <LmZeile key={lm.id} lm={lm} onClick={() => setGewaehlt(lm)} />
            ))}
          </div>
        </>
      )}

      {produkte.length > 0 && (
        <>
          <h3>Markenprodukte (Open Food Facts)</h3>
          <div className="liste">
            {produkte.map((lm) => (
              <LmZeile key={lm.id} lm={lm} onClick={() => setGewaehlt(eigeneFassung(lm))} />
            ))}
          </div>
        </>
      )}
      {s.length >= 2 && prodStatus === 'laedt' && (
        <p className="hinweis">Produktliste wird geladen (einmalig ca. 7 MB, danach auch offline) …</p>
      )}

      {s.length >= 2 && !online && !laedt && (
        <button className="knopf zweit" onClick={onlineSuchen}>
          Neueste Produkte online suchen: „{s}"
        </button>
      )}
      {online && (
        <>
          <h3>Online-Datenbank</h3>
          {!online.length && <p className="hinweis">Nichts gefunden. Du kannst es über „Neu anlegen" selbst eintragen.</p>}
          <div className="liste">
            {online.map((lm) => (
              <LmZeile key={lm.id} lm={lm} onClick={() => setGewaehlt(eigeneFassung(lm))} />
            ))}
          </div>
        </>
      )}
    </Blatt>
  )
}

/** Bestätigung nach dem Eintragen: was jetzt in der Mahlzeit steht, das Neueste zuerst */
function Bisher(props: { datum: string; mahlzeit: Mahlzeit; name: string }) {
  const liste = useDaten()
    .eintraege.filter((e) => e.datum === props.datum && e.mahlzeit === props.mahlzeit)
    .sort((a, b) => b.zeit - a.zeit)
  const kcal = liste.reduce((s, e) => s + e.kcal, 0)
  return (
    <div className="kasten bisher" role="status">
      <b>
        ✓ Eingetragen · {props.name} {fmt(kcal, 0)} kcal
      </b>
      <span>{liste.map((e) => e.name).join(', ')}</span>
    </div>
  )
}

/** Nur Name und kcal – ohne Datenbank */
function Schnell(props: { datum: string; mahlzeit: Mahlzeit; onZurueck: () => void; onFertig: (mahlzeit: Mahlzeit) => void }) {
  const daten = useDaten()
  const [name, setName] = useState('')
  const [kcalText, setKcalText] = useState('')
  const [mz, setMz] = useState(props.mahlzeit)
  const kcal = zahl(kcalText)
  const ok = name.trim() !== '' && kcal >= 0

  const speichern = () => {
    if (!ok) return
    const jetzt = Date.now()
    const n = name.trim()
    const alt = daten.lebensmittel.find((x) => x.quelle === 'schnell' && normal(x.name) === normal(n))
    const lm: Lebensmittel = {
      ...(alt ?? leeresLm({ quelle: 'schnell' })),
      name: n,
      kcal100: kcal,
      einheiten: [{ name: 'Portion', gramm: 100 }],
      nurPortion: true,
      proPortion: true,
      genutzt: (alt?.genutzt ?? 0) + 1,
      zuletzt: jetzt,
      letzteMenge: { einheit: 'Portion', anzahl: 1 },
    }
    lmSpeichern(lm)
    eintragSpeichern({
      id: neueId(),
      datum: props.datum,
      mahlzeit: mz,
      name: n,
      menge: '1 × Portion',
      kcal: Math.round(kcal),
      lmId: lm.id,
      einheit: 'Portion',
      anzahl: 1,
      zeit: jetzt,
    })
    props.onFertig(mz)
  }

  return (
    <Blatt titel="Schnelleintrag" onZurueck={props.onZurueck}>
      <p className="hinweis">Wenn du die kcal schon kennst oder schätzt: einfach Name und Zahl eintragen.</p>
      <label className="feld">
        <span>Was?</span>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Mittagessen Kantine" autoFocus />
      </label>
      <label className="feld">
        <span>kcal</span>
        <input inputMode="decimal" value={kcalText} onChange={(e) => setKcalText(e.target.value)} placeholder="z. B. 700" />
      </label>
      <MahlzeitWahl datum={props.datum} wert={mz} onWahl={setMz} />
      <button className="knopf gross" onClick={speichern} disabled={!ok}>
        Eintragen
      </button>
    </Blatt>
  )
}
