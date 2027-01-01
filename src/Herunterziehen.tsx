import { useEffect, useRef, useState } from 'react'
import { aktualisieren } from './aktualisieren'

/** Ab diesem Weg (px, nach Bremsung) wird beim Loslassen aktualisiert */
const AUSLOESEN = 64
const HOECHSTENS = 96

type Stand =
  | { art: 'ruhe' }
  | { art: 'ziehen'; weg: number }
  | { art: 'laeuft'; text: string }
  | { art: 'fertig'; text: string }

/** Wird gerade etwas eingetippt oder ist eine Unterseite offen? Dann nicht stören. */
function beschaeftigt() {
  const a = document.activeElement
  return !!document.querySelector('.blatt') || !!a?.matches('input, textarea, select')
}

/**
 * Herunterziehen am oberen Rand aktualisiert die App. Selbst gebaut, weil es das in
 * der installierten App auf dem iPhone nicht gibt und die Browser-Geste nur neu lädt.
 */
export function Herunterziehen(props: { onFertig: () => void }) {
  const [stand, setStand] = useState<Stand>({ art: 'ruhe' })
  const onFertig = useRef(props.onFertig)
  useEffect(() => {
    onFertig.current = props.onFertig
  })

  useEffect(() => {
    let da = true
    let start: { x: number; y: number } | null = null
    let zieht = false
    let laeuft = false
    let weg = 0
    let timer: ReturnType<typeof setTimeout> | undefined

    const ruhe = () => setStand({ art: 'ruhe' })

    async function los() {
      laeuft = true
      clearTimeout(timer)
      setStand({ art: 'laeuft', text: 'Wird aktualisiert …' })
      const beginn = Date.now()
      const r = await aktualisieren(() => da && setStand({ art: 'laeuft', text: 'Neue Version wird geladen …' }))
      laeuft = false
      if (!da) return
      if (r.neuLaden && !beschaeftigt()) {
        location.reload()
        return
      }
      // nicht nur kurz aufblitzen
      await new Promise((f) => setTimeout(f, Math.max(0, 500 - (Date.now() - beginn))))
      if (!da) return
      onFertig.current()
      setStand({
        art: 'fertig',
        text: r.neuLaden ? 'Neue Version bereit, zum Laden noch einmal ziehen' : (r.fehler ?? 'Alles aktuell'),
      })
      timer = setTimeout(ruhe, r.neuLaden || r.fehler ? 3500 : 1500)
    }

    function anfang(e: TouchEvent) {
      if (zieht) return abbruch() // zweiter Finger
      start = null
      if (laeuft || e.touches.length !== 1 || window.scrollY > 0 || beschaeftigt()) return
      if ((window.visualViewport?.scale ?? 1) > 1.01) return
      start = { x: e.touches[0].clientX, y: e.touches[0].clientY }
    }

    function bewegung(e: TouchEvent) {
      if (!start) return
      const dx = e.touches[0].clientX - start.x
      const dy = e.touches[0].clientY - start.y
      if (!zieht) {
        if (dx === 0 && dy === 0) return
        // Nach oben, zur Seite oder schon am Scrollen: gehört dem Browser
        if (dy <= Math.abs(dx) || window.scrollY > 0 || !e.cancelable) {
          start = null
          return
        }
        zieht = true
        clearTimeout(timer)
      }
      if (e.cancelable) e.preventDefault()
      weg = Math.min(HOECHSTENS, Math.max(0, dy) * 0.5)
      setStand({ art: 'ziehen', weg })
    }

    function abbruch() {
      start = null
      if (!zieht) return
      zieht = false
      weg = 0
      ruhe()
    }

    function ende() {
      if (zieht && weg >= AUSLOESEN) {
        start = null
        zieht = false
        weg = 0
        void los()
      } else abbruch()
    }

    document.addEventListener('touchstart', anfang, { passive: true })
    document.addEventListener('touchmove', bewegung, { passive: false })
    document.addEventListener('touchend', ende)
    document.addEventListener('touchcancel', abbruch)
    return () => {
      da = false
      clearTimeout(timer)
      document.removeEventListener('touchstart', anfang)
      document.removeEventListener('touchmove', bewegung)
      document.removeEventListener('touchend', ende)
      document.removeEventListener('touchcancel', abbruch)
    }
  }, [])

  const weg = stand.art === 'ziehen' ? stand.weg : stand.art === 'ruhe' ? 0 : AUSLOESEN
  const bereit = weg >= AUSLOESEN
  const text =
    stand.art === 'ziehen' ? (bereit ? 'Loslassen zum Aktualisieren' : 'Zum Aktualisieren ziehen') : stand.art === 'ruhe' ? '' : stand.text
  return (
    <div
      className={`ziehen ${stand.art === 'ziehen' ? 'ziehen-jetzt' : stand.art}`}
      style={{ transform: `translate(-50%, ${weg - AUSLOESEN}px)`, opacity: Math.min(1, weg / 40) }}
    >
      {stand.art !== 'fertig' && (
        <svg viewBox="0 0 24 24" aria-hidden="true" style={stand.art === 'ziehen' ? { rotate: `${weg * 3}deg` } : undefined}>
          <circle
            cx="12"
            cy="12"
            r="9"
            pathLength="100"
            strokeDasharray={`${stand.art === 'laeuft' ? 70 : Math.min(1, weg / AUSLOESEN) * 85} 100`}
          />
        </svg>
      )}
      {/* Nur das Ergebnis vorlesen, nicht jede Bewegung */}
      <span role={stand.art === 'ziehen' ? undefined : 'status'}>{text}</span>
    </div>
  )
}
