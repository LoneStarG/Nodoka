// Aktualisieren auf Wunsch (Herunterziehen, siehe Herunterziehen.tsx):
// Daten abgleichen, Mitteilungen zählen und nach einer neuen App-Version sehen.
import { zaehlerHolen } from './freunde'
import { backendAktiv, neuAbgleichen, syncStand } from './sync'

/** So lange höchstens auf eine Antwort warten, damit die Anzeige nicht hängen bleibt */
const ABGLEICH_MS = 15_000
const SUCHE_MS = 10_000
/** Eine neue Version lädt alle Dateien neu, das dauert bei schlechtem Netz */
const LADEN_MS = 45_000

const sw = typeof navigator === 'undefined' ? undefined : navigator.serviceWorker

// Eine neue Version richtet sich im Hintergrund selbst ein (autoUpdate), die offene
// Seite bleibt aber die alte, bis sie neu geladen wird. Das merken wir uns hier.
// Beim allerersten Besuch gibt es noch keine alte Version, dann zählt es nicht.
let hatteVersion = !!sw?.controller
let neueVersion = false
sw?.addEventListener('controllerchange', () => {
  if (hatteVersion) neueVersion = true
  hatteVersion = true
})

function hoechstens<T>(p: Promise<T>, ms: number, sonst: T): Promise<T> {
  return new Promise((fertig) => {
    const t = setTimeout(() => fertig(sonst), ms)
    p.catch(() => sonst).then((x) => {
      clearTimeout(t)
      fertig(x)
    })
  })
}

function eingerichtet(w: ServiceWorker): Promise<boolean> {
  return new Promise((fertig) => {
    const sehen = () => {
      if (w.state === 'activated') fertig(true)
      else if (w.state === 'redundant') fertig(false)
    }
    w.addEventListener('statechange', sehen)
    sehen()
  })
}

/** Gibt es eine neuere Version, die nach dem Neuladen gilt? */
async function versionHolen(onLaden: () => void): Promise<boolean> {
  if (neueVersion) return true
  if (!sw || !hatteVersion) return false
  const reg = await sw.getRegistration()
  if (!reg) return false
  await hoechstens(reg.update().then(() => undefined), SUCHE_MS, undefined)
  const neu = reg.installing ?? reg.waiting
  if (neu) {
    onLaden()
    if (await hoechstens(eingerichtet(neu), LADEN_MS, false)) return true
  }
  return neueVersion
}

export interface Ergebnis {
  /** Neue Version liegt bereit: Seite neu laden */
  neuLaden: boolean
  fehler: string | null
}

export async function aktualisieren(onNeueVersion: () => void): Promise<Ergebnis> {
  const [fehler, neuLaden] = await Promise.all([
    hoechstens(
      neuAbgleichen().then(() => syncStand().fehler),
      ABGLEICH_MS,
      'Keine Antwort vom Server.',
    ),
    versionHolen(onNeueVersion).catch(() => false),
    backendAktiv ? hoechstens(zaehlerHolen(), ABGLEICH_MS, undefined) : undefined,
  ])
  return { neuLaden, fehler: fehler ?? (navigator.onLine ? null : 'Offline') }
}
