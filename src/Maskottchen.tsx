import { useEffect, useRef, useState } from 'react'
import './maskottchen.css'

/** Kantenlänge in CSS-Pixeln, passend zu .nodoka in maskottchen.css */
const GROESSE = 232
/** Mindestabstand zweier Bilder: 60 pro Sekunde, auf 120-Hz-Displays nur jedes zweite (spart Akku) */
const BILD_MS = 10
/** Schafft das Gerät im Schnitt nur so lange Bilder, bleibt Nodoka stehen, damit das Anmelden flüssig geht */
const ZU_LANGSAM_MS = 75
const MESSEN = 40

/**
 * Nodoka in 3D: atmet, winkt, schaut sich um und zwinkert (nodoka3d.ts).
 * Bis das Modell geladen ist, ohne WebGL und bei reduzierter Bewegung steht dort
 * ein Bild davon (erzeugt mit tools/logo/nodoka3d_bild.mjs).
 */
export function Maskottchen() {
  const buehne = useRef<HTMLDivElement>(null)
  const [bewegt, setBewegt] = useState(false)

  useEffect(() => {
    const ruhig = window.matchMedia('(prefers-reduced-motion: reduce)')
    let aus = () => {}
    let weg = false

    const los = async () => {
      if (ruhig.matches) return
      const { nodokaBauen } = await import('./nodoka3d')
      if (weg) return
      const flaeche = document.createElement('canvas')
      const modell = nodokaBauen(flaeche, GROESSE, Math.min(window.devicePixelRatio || 1, 2))
      let bild = 0
      let zuletzt = 0
      let zeit = 0
      let gemessen = 0
      let summe = 0
      const weiter = (jetzt: number) => {
        bild = requestAnimationFrame(weiter)
        const vergangen = jetzt - zuletzt
        if (vergangen < BILD_MS) return
        zuletzt = jetzt
        // die ersten Bilder und Pausen im Hintergrund zählen nicht
        if (zeit > 0.3 && vergangen < 1000) {
          gemessen++
          summe += vergangen
          if (gemessen === MESSEN) {
            if (summe / MESSEN > ZU_LANGSAM_MS) return aus()
            gemessen = summe = 0
          }
        }
        // Nach einer Pause (App im Hintergrund) dort weitermachen, wo Nodoka war
        zeit += Math.min(vergangen, 100) / 1000
        modell.zeigen(zeit)
      }
      const anhalten = () => {
        cancelAnimationFrame(bild)
        flaeche.remove()
        setBewegt(false)
      }
      // Nimmt das Gerät der App die Grafik weg, bleibt das stehende Bild
      flaeche.addEventListener('webglcontextlost', anhalten)
      aus = () => {
        aus = () => {}
        flaeche.removeEventListener('webglcontextlost', anhalten)
        anhalten()
        modell.ende()
      }
      modell.zeigen(0)
      buehne.current?.append(flaeche)
      setBewegt(true)
      bild = requestAnimationFrame(weiter)
    }
    los().catch((e) => console.warn('Maskottchen bleibt stehen', e))

    return () => {
      weg = true
      aus()
    }
  }, [])

  return (
    <div className="nodoka" ref={buehne} role="img" aria-label="Nodoka, ein freundliches Onigiri, winkt dir zu">
      <img src="./nodoka-3d.png" alt="" width={GROESSE} height={GROESSE} hidden={bewegt} />
    </div>
  )
}
