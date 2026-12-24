// Prüft die Wissensdatenbank (wissen/*.json) und vergleicht sie mit den Werten im Code.
//   npm run wissen                 prüfen, Fehler = Exit 1
//   npm run wissen -- --schreiben  prüfen und wissen/UEBERSICHT.md neu erzeugen
//   npm run wissen -- --faellig    zusätzlich zeigen, was zuerst nachrecherchiert werden soll
// Aufbau der Einträge und Regeln: wissen/README.md
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { createServer } from 'vite'

const WURZEL = new URL('../../', import.meta.url)
const ORDNER = new URL('wissen/', WURZEL)
const UEBERSICHT = new URL('UEBERSICHT.md', ORDNER)

/** Sicherheit → Monate bis zur nächsten Prüfung */
const FRIST = { belegt: 12, abgeleitet: 12, geschaetzt: 6, offen: 1 }
const GELESEN = ['original', 'abstract', 'sekundaer', 'suchtreffer']
const FELDER = ['id', 'name', 'einheit', 'werte', 'sicherheit', 'app', 'abweichung', 'quellen', 'notiz', 'geprueft']

const fehler = []
const melde = (id, text) => fehler.push(`${id}: ${text}`)

// ───────── Einträge laden und Form prüfen ─────────
const bereiche = readdirSync(ORDNER)
  .filter((d) => d.endsWith('.json'))
  .sort()
  .map((datei) => ({ datei, ...JSON.parse(readFileSync(new URL(datei, ORDNER), 'utf8')) }))
const eintraege = bereiche.flatMap((b) => b.eintraege)

const heute = new Date().toISOString().slice(0, 10)
const zahlOk = (w) => Number.isFinite(w) || (Array.isArray(w) && w.length === 2 && w.every(Number.isFinite))
const ids = new Set()
for (const e of eintraege) {
  const id = e.id ?? '(ohne id)'
  if (!/^[a-z]+\.[a-z0-9-]+$/.test(id)) melde(id, 'id muss „bereich.kurzname“ sein')
  if (ids.has(id)) melde(id, 'id doppelt')
  ids.add(id)
  for (const k of Object.keys(e)) if (!FELDER.includes(k)) melde(id, `unbekanntes Feld „${k}“`)
  for (const k of ['name', 'einheit', 'notiz']) if (typeof e[k] !== 'string') melde(id, `„${k}“ fehlt`)
  if (!(e.sicherheit in FRIST)) melde(id, `Sicherheit „${e.sicherheit}“ gibt es nicht`)
  if (!/^\d{4}-\d\d-\d\d$/.test(e.geprueft ?? '') || !Number.isFinite(Date.parse(e.geprueft)) || e.geprueft > heute)
    melde(id, 'Prüfdatum fehlt, ist ungültig oder liegt in der Zukunft')
  if (!Array.isArray(e.werte) || !e.werte.every((w) => w.fuer && zahlOk(w.wert))) melde(id, '„werte“ ungültig')
  if (!Array.isArray(e.app)) melde(id, '„app“ fehlt (leere Liste, wenn die App den Wert nicht nutzt)')
  if (!Array.isArray(e.quellen)) melde(id, '„quellen“ fehlt')
  for (const q of e.quellen ?? []) {
    if (!q.titel || !/^https:\/\//.test(q.url ?? '')) melde(id, 'Quelle braucht Titel und https-Link')
    if (!GELESEN.includes(q.gelesen)) melde(id, `Quelle „${q.titel}“: „gelesen“ ungültig`)
  }
  if (e.sicherheit === 'belegt' && !e.quellen?.some((q) => q.gelesen !== 'suchtreffer'))
    melde(id, '„belegt“ braucht mindestens eine gelesene Quelle')
  if (e.sicherheit === 'belegt' && !e.werte?.length) melde(id, '„belegt“ braucht Werte aus der Quelle')
}

// ───────── Mit dem Code vergleichen ─────────
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }
const server = await createServer({
  root: WURZEL.pathname,
  configFile: false,
  appType: 'custom',
  logLevel: 'error',
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
})
try {
  const lade = (n) => server.ssrLoadModule(`/src/${n}.ts`)
  const m = {}
  for (const n of ['energie', 'naehrstoffe', 'masse', 'mikro', 'auswertung', 'ziel', 'profil']) m[n] = await lade(n)

  const gefragt = { naehrstoffe: new Set(), sport: new Set(), regeln: new Set() }
  const rund = (x) =>
    typeof x === 'number' ? Number(x.toPrecision(10)) : Array.isArray(x) ? x.map(rund)
      : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, rund(v)])) : x
  const hilfen = {
    ...m,
    /** Referenzwert, z. B. ref('ZN', 'w', 30, { ernaehrung: 'vegan' }) */
    ref: (id, geschlecht, alter, gp = {}, kcal = 2000) => {
      gefragt.naehrstoffe.add(id)
      return m.naehrstoffe.referenz(id, { geschlecht, alter, gp }, kcal)?.wert ?? null
    },
    /** Referenzwerte aller Gruppen; Zahl = Alter */
    refs: (id) => {
      const r = hilfen.ref
      return {
        m20: r(id, 'm', 20), m30: r(id, 'm', 30), m55: r(id, 'm', 55), m70: r(id, 'm', 70),
        w20: r(id, 'w', 20), w30: r(id, 'w', 30), w55: r(id, 'w', 55), w70: r(id, 'w', 70),
        schwanger: r(id, 'w', 30, { phase: 'schwanger' }), stillend: r(id, 'w', 30, { phase: 'stillend' }),
      }
    },
    /** Haushaltsmaße der Regel, die für diesen Namen gilt */
    mass: (name, kcal, basis = 'g') => {
      const r = m.masse.regelFuer(name, kcal)
      if (!r) throw new Error(`keine Regel für „${name}“`)
      gefragt.regeln.add(r)
      const { einheiten } = m.masse.haushaltsmasse({
        id: 'x', name, basis, kcal100: kcal, einheiten: [], quelle: 'eigen', genutzt: 0, zuletzt: 0,
      })
      return Object.fromEntries(einheiten.map((u) => [u.name, u.gramm]))
    },
    /** MET je Stufe einer Sportart */
    stufen: (art) => {
      gefragt.sport.add(art)
      return Object.fromEntries(m.energie.SPORTARTEN.find((s) => s.id === art).stufen.map((s) => [`${s.name} (${s.code})`, s.met]))
    },
    /** Tempo-Tabelle (km/h → MET) einer Sportart */
    tempo: (art) => {
      gefragt.sport.add(art)
      return m.energie[{ laufen: 'LAUFEN_MET', gehen: 'GEHEN_MET', rad: 'RAD_MET', inline: 'INLINE_MET' }[art]]
    },
  }
  const namen = Object.keys(hilfen)
  const texte = {}
  let verglichen = 0
  for (const e of eintraege)
    for (const a of e.app ?? []) {
      verglichen++
      try {
        if (a.ausdruck) {
          const ist = rund(new Function(...namen, `return (${a.ausdruck})`)(...Object.values(hilfen)))
          if (!isDeepStrictEqual(ist, rund(a.wert)))
            melde(e.id, `App-Wert weicht ab (${a.ausdruck})\n    Datenbank: ${JSON.stringify(a.wert)}\n    App:       ${JSON.stringify(ist)}`)
        } else if (a.datei && a.text) {
          texte[a.datei] ??= readFileSync(new URL(a.datei, WURZEL), 'utf8')
          if (!texte[a.datei].includes(a.text)) melde(e.id, `Stelle nicht mehr in ${a.datei}: ${a.text}`)
        } else melde(e.id, '„app“ braucht ausdruck + wert oder datei + text')
      } catch (x) {
        melde(e.id, `${a.ausdruck ?? a.datei}: ${x.message}`)
      }
    }

  // Neues im Code, das noch keinen Eintrag hat
  for (const d of m.naehrstoffe.NAEHRSTOFFE) if (!gefragt.naehrstoffe.has(d.id)) melde('naehrstoffe', `${d.name} (${d.id}) hat keinen Eintrag`)
  for (const s of m.energie.SPORTARTEN)
    if (s.eingabe !== 'uhr' && s.eingabe !== 'watt' && !gefragt.sport.has(s.id)) melde('sport', `${s.name} (${s.id}) hat keinen Eintrag`)
  for (const r of m.masse.REGELN) if (!gefragt.regeln.has(r)) melde('masse', `Regel ohne Eintrag: ${r.wort} ab ${r.kcal[0]} kcal`)

  // ───────── Übersicht ─────────
  const plusMonate = (tag, n) => {
    const d = new Date(`${tag}T00:00:00Z`)
    d.setUTCMonth(d.getUTCMonth() + n)
    return d.toISOString().slice(0, 10)
  }
  const RANG = { offen: 0, geschaetzt: 1, abgeleitet: 2, belegt: 3 }
  const faelligAb = (e) => plusMonate(e.geprueft, FRIST[e.sicherheit])
  const zelle = (s) => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ')
  const zahl = (w) => (Array.isArray(w) ? w.map(zahl).join(' bis ') : String(w).replace('.', ','))
  const anzahl = (s) => eintraege.filter((e) => e.sicherheit === s).length
  const md = [
    '# Übersicht der Wissensdatenbank', '',
    '<!-- Erzeugt mit „npm run wissen -- --schreiben“. Nicht von Hand ändern. -->', '',
    `${eintraege.length} Einträge: ${anzahl('belegt')} belegt, ${anzahl('abgeleitet')} abgeleitet, ${anzahl('geschaetzt')} geschätzt, ${anzahl('offen')} offen. Was die Stufen bedeuten, steht in [README.md](README.md).`, '',
    '## Noch offen', '',
    ...eintraege.filter((e) => e.sicherheit === 'offen').map((e) => `- **${e.name}** (\`${e.id}\`): ${e.notiz}`), '',
    '## Bekannte Abweichungen', '',
    'Hier rechnet die App bewusst oder vorerst anders als die Quelle.', '',
    ...eintraege.filter((e) => e.abweichung).map((e) => `- **${e.name}** (\`${e.id}\`): ${e.abweichung}`), '',
    ...bereiche.flatMap((b) => [
      `## ${b.titel}`, '', b.beschreibung, '',
      '| Wert | Laut Quelle | Einheit | Sicherheit | Geprüft | Quellen |', '| --- | --- | --- | --- | --- | --- |',
      ...b.eintraege.map((e) =>
        `| ${[
          zelle(e.name),
          e.werte.map((w) => `${zelle(w.fuer)}: ${zahl(w.wert)}`).join('<br>') || '–',
          zelle(e.einheit), e.sicherheit, e.geprueft,
          e.quellen.map((q) => `[${zelle(q.titel).replace(/[[\]]/g, '')}](${q.url.replace(/\(/g, '%28').replace(/\)/g, '%29')})`).join('<br>') || 'eigene Festlegung',
        ].join(' | ')} |`), '',
    ]),
  ].join('\n')
  if (process.argv.includes('--schreiben')) writeFileSync(UEBERSICHT, md)
  else {
    let alt = ''
    try { alt = readFileSync(UEBERSICHT, 'utf8') } catch { /* fehlt noch */ }
    if (alt !== md) melde('UEBERSICHT.md', 'veraltet, bitte „npm run wissen -- --schreiben“ ausführen')
  }

  if (process.argv.includes('--faellig')) {
    const liste = eintraege.filter((e) => faelligAb(e) <= heute).sort((a, b) => RANG[a.sicherheit] - RANG[b.sicherheit] || (a.geprueft < b.geprueft ? -1 : 1))
    console.log(liste.length ? `Fällig (${liste.length}):` : 'Nichts fällig.')
    for (const e of liste) console.log(`  ${e.id} (${e.sicherheit}, geprüft ${e.geprueft}): ${e.name}`)
  }
  if (fehler.length) {
    console.error(`${fehler.length} Problem(e):\n- ${fehler.join('\n- ')}`)
    process.exitCode = 1
  } else console.log(`In Ordnung: ${eintraege.length} Einträge, ${verglichen} Vergleiche mit der App.`)
} finally {
  await server.close()
}
