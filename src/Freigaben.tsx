// Schalter pro Freund: Was darf diese Person von mir sehen? Anfangs ist alles aus.
import { useState } from 'react'
import { berichtTeilen } from './freundbericht'
import { FREIGABE_GRUPPEN, FREIGABEN, freigabeNamen, freigabenSchalten, type Freigabe, type FreigabeArt } from './freunde'
import { gesundheitSichtbar } from './naehrstoffe'
import { useDaten } from './store'

/** So lange gilt eine Zustimmung für weitere Schalter beim selben Freund */
const RUHE_MINUTEN = 15
/** Freund → Zeitpunkt der letzten Zustimmung; nach einem Neustart der App wird wieder gefragt */
const zugestimmt = new Map<string, number>()

export function Freigaben(props: { id: string; wer: string; teile: Freigabe; onGeaendert: (f: Freigabe) => void }) {
  const { wer, teile } = props
  const [warte, setWarte] = useState(false)
  const [fehler, setFehler] = useState('')
  const gesundheitAus = !gesundheitSichtbar(useDaten().einstellungen.gesundheit)
  const an = freigabeNamen(teile).length

  const schalten = async (arten: FreigabeArt[], ein: boolean) => {
    setWarte(true)
    setFehler('')
    const r = await freigabenSchalten(props.id, arten, ein)
    setWarte(false)
    if (!r.ok) return setFehler(r.fehler)
    props.onGeaendert({ ...teile, ...Object.fromEntries(arten.map((a) => [a, ein])) })
    if (ein && arten.includes('gesundheit')) void berichtTeilen()
  }

  const umschalten = (f: (typeof FREIGABEN)[number]) => {
    const ein = !teile[f.id]
    if (ein && Date.now() - (zugestimmt.get(props.id) ?? -Infinity) >= RUHE_MINUTEN * 60_000) {
      const ok = confirm(
        `${wer} sieht dann: ${f.info}.\n\nDas sind persönliche Daten. Du kannst die Freigabe jederzeit wieder ausschalten, ` +
          'dann sind sie sofort nicht mehr sichtbar.\n\n' +
          `Schaltest du für ${wer} in den nächsten ${RUHE_MINUTEN} Minuten noch mehr ein, gilt das ohne neue Nachfrage.\n\nEinverstanden?`,
      )
      if (!ok) return
      zugestimmt.set(props.id, Date.now())
    }
    void schalten([f.id], ein)
  }

  return (
    <>
      <p className="hinweis">
        {an
          ? `${wer} sieht gerade ${an} von ${FREIGABEN.length} Bereichen.`
          : `${wer} sieht gerade nichts von dir. Schalte einzeln ein, was du zeigen möchtest.`}
      </p>
      {fehler && <p className="fehler">{fehler}</p>}
      {FREIGABE_GRUPPEN.map((g) => (
        <section className="karte" key={g.name}>
          <h3>{g.name}</h3>
          {g.arten.map((f) => (
            <label className="schalter-zeile" key={f.id}>
              <span>
                {f.name}
                <small>{f.info}</small>
                {f.id === 'gesundheit' && gesundheitAus && (
                  <small>Dein Gesundheits-Tab ist ausgeblendet, deshalb gibt es gerade keine Auswertung zu sehen.</small>
                )}
              </span>
              <input type="checkbox" role="switch" checked={!!teile[f.id]} disabled={warte} onChange={() => umschalten(f)} />
            </label>
          ))}
        </section>
      ))}
      {an > 0 && (
        <button className="knopf zweit" disabled={warte} onClick={() => schalten(FREIGABEN.map((f) => f.id), false)}>
          Alles ausschalten
        </button>
      )}
      <p className="hinweis">
        Die Schalter gelten nur für {wer}. Kommen später neue Bereiche in die App, sind sie hier erst einmal aus.
      </p>
    </>
  )
}
