// Gesundheits-Auswertung für Freunde: Die Rechnung braucht die Nährstofftabellen und
// das ganze Tagebuch, deshalb macht sie das eigene Handy und legt nur das Ergebnis
// (Prozent vom Referenzwert) auf dem Server ab. Ohne Freigabe passiert hier nichts.
import { berichtNoetig, berichtSetzen, type GesundheitsBericht } from './freunde'
import { gesundheitSichtbar, person } from './naehrstoffe'
import { holeDaten } from './store'
import { abgleichen } from './sync'
import { heute } from './util'

const ABSTAND_MS = 60 * 60 * 1000

async function berechnen(): Promise<GesundheitsBericht | null> {
  const daten = holeDaten()
  const gp = daten.einstellungen.gesundheit ?? {}
  if (!gesundheitSichtbar(gp)) return null
  // Erst hier laden, damit die App ohne diese Freigabe klein bleibt
  const [{ bericht }, { blsMikroLaden }] = await Promise.all([import('./auswertung'), import('./mikro')])
  if (!(await blsMikroLaden())) throw new Error('Nährstoffdaten fehlen')
  const b = bericht(daten, person(daten.einstellungen.profil, gp), heute())
  return {
    tage: b.tage7,
    werte: b.ergebnisse.flatMap((e) =>
      // „über Präparat“ und Referenzwerte (z. B. in der Schwangerschaft) bleiben privat
      e.ref && e.genug && !['info', 'wenig', 'praeparat'].includes(e.status)
        ? [{ id: e.id, status: e.status, prozent: Math.round((e.mitte / e.ref.wert) * 100) }]
        : [],
    ),
  }
}

/** Auswertung neu rechnen und ablegen, falls ein Freund sie sehen darf */
export async function berichtTeilen(): Promise<boolean> {
  try {
    const noetig = await berichtNoetig()
    if (!noetig.ok || !noetig.wert) return false
    // Einträge von anderen Geräten sollen mitzählen
    await abgleichen()
    return (await berichtSetzen(await berechnen())).ok
  } catch (e) {
    console.error('Auswertung nicht geteilt', e)
    return false
  }
}

/** Kurz nach dem Start und danach höchstens stündlich; gibt die Aufräum-Funktion zurück */
export function berichtRegelmaessig(): () => void {
  let zuletzt = 0
  const los = () => {
    if (document.visibilityState !== 'visible' || Date.now() - zuletzt < ABSTAND_MS) return
    zuletzt = Date.now()
    void berichtTeilen()
  }
  const start = setTimeout(los, 10 * 1000)
  const takt = setInterval(los, 5 * 60 * 1000)
  return () => {
    clearTimeout(start)
    clearInterval(takt)
  }
}
