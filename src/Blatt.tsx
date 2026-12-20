import type { ReactNode } from 'react'
import type { Lebensmittel } from './types'
import { fmt } from './util'

/** Bildschirmfüllende Ansicht mit Zurück-Knopf */
export function Blatt(props: { titel: string; onZurueck: () => void; children: ReactNode; aktion?: ReactNode }) {
  return (
    <div className="blatt">
      <header className="blatt-kopf">
        <button className="zurueck" onClick={props.onZurueck} aria-label="Zurück">
          ‹
        </button>
        <h2>{props.titel}</h2>
        <div className="blatt-aktion">{props.aktion}</div>
      </header>
      <div className="blatt-inhalt">{props.children}</div>
    </div>
  )
}

/** Kurze kcal-Angabe für Listen */
export function kurzinfo(lm: Lebensmittel): string {
  if (lm.nurPortion) return `${fmt(lm.kcal100, 0)} kcal pro ${lm.einheiten[0]?.name ?? 'Portion'}`
  const u = lm.einheiten.find((x) => x.name !== 'Packung')
  const pro100 = `${fmt(lm.kcal100, 0)} kcal / 100 ${lm.basis}`
  if (!u) return pro100
  return `${fmt((lm.kcal100 * u.gramm) / 100, 0)} kcal pro ${u.name} · ${pro100}`
}

export function LmZeile(props: { lm: Lebensmittel; onClick: () => void }) {
  const { lm } = props
  return (
    <button className="zeile" onClick={props.onClick}>
      <span className="zeile-name">
        {lm.name}
        {lm.marke ? <span className="marke"> · {lm.marke}</span> : null}
      </span>
      <span className="zeile-info">{kurzinfo(lm)}</span>
    </button>
  )
}
