import { useEffect, useRef, useState } from 'react'
import { Blatt } from './Blatt'

interface Detektor {
  detect(quelle: HTMLVideoElement): Promise<{ rawValue?: string }[]>
}
interface DetektorKlasse {
  new (opt: { formats: string[] }): Detektor
  getSupportedFormats(): Promise<string[]>
}

const FORMATE = ['ean_13', 'ean_8', 'upc_a', 'upc_e']

/** Kamera-Scanner für Strichcodes (EAN) auf Verpackungen */
export function Scanner(props: { onCode: (code: string) => void; onZurueck: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const onCode = useRef(props.onCode)
  useEffect(() => {
    onCode.current = props.onCode
  })
  const [fehler, setFehler] = useState('')
  const [hand, setHand] = useState('')

  useEffect(() => {
    let aktiv = true
    let stream: MediaStream | null = null
    let stopZxing: (() => void) | null = null
    let timer = 0

    const fertig = (code: string) => {
      if (!aktiv) return
      aktiv = false
      navigator.vibrate?.(60)
      onCode.current(code)
    }

    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsicher')
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        })
        const video = videoRef.current
        if (!aktiv || !video) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        video.srcObject = stream
        await video.play()

        // 1. Wahl: eingebaute Erkennung des Browsers (Android/Chrome)
        const BD = (window as unknown as { BarcodeDetector?: DetektorKlasse }).BarcodeDetector
        let nativ: Detektor | null = null
        if (BD) {
          try {
            const kann = await BD.getSupportedFormats()
            if (kann.includes('ean_13')) nativ = new BD({ formats: FORMATE.filter((f) => kann.includes(f)) })
          } catch {
            nativ = null
          }
        }
        if (nativ) {
          const det = nativ
          const runde = async () => {
            if (!aktiv) return
            try {
              const treffer = await det.detect(video)
              const code = treffer[0]?.rawValue
              if (code) return fertig(code)
            } catch {
              // einzelnes Bild nicht lesbar → weiter
            }
            timer = window.setTimeout(runde, 150)
          }
          runde()
          return
        }

        // 2. Wahl: Erkennung per Bibliothek (iPhone/Safari, Firefox)
        const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
          import('@zxing/browser'),
          import('@zxing/library'),
        ])
        const hinweise = new Map<number, unknown>()
        hinweise.set(DecodeHintType.POSSIBLE_FORMATS, [
          BarcodeFormat.EAN_13,
          BarcodeFormat.EAN_8,
          BarcodeFormat.UPC_A,
          BarcodeFormat.UPC_E,
        ])
        const leser = new BrowserMultiFormatReader(hinweise as never)
        const steuerung = await leser.decodeFromVideoElement(video, (ergebnis) => {
          if (ergebnis) fertig(ergebnis.getText())
        })
        stopZxing = () => steuerung.stop()
        if (!aktiv) steuerung.stop()
      } catch (e) {
        if (!aktiv) return
        const name = e instanceof Error ? e.name : ''
        if (e instanceof Error && e.message === 'unsicher')
          setFehler('Die Kamera geht nur über eine sichere Verbindung (https). Tippe den Code unten ein.')
        else if (name === 'NotAllowedError')
          setFehler('Kein Zugriff auf die Kamera. Erlaube ihn in den Browser-Einstellungen oder tippe den Code ein.')
        else if (name === 'NotFoundError') setFehler('Keine Kamera gefunden. Tippe den Code unten ein.')
        else setFehler('Die Kamera konnte nicht gestartet werden. Tippe den Code unten ein.')
      }
    }
    start()

    return () => {
      aktiv = false
      window.clearTimeout(timer)
      stopZxing?.()
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  const handCode = hand.replace(/\D/g, '')

  return (
    <Blatt titel="Strichcode scannen" onZurueck={props.onZurueck}>
      <div className="scanner">
        <video ref={videoRef} playsInline muted />
        {!fehler && <div className="scanner-rahmen" />}
      </div>
      {fehler ? <p className="fehler">{fehler}</p> : <p className="hinweis">Halte den Strichcode der Packung in den Rahmen.</p>}
      <form
        className="reihe"
        onSubmit={(e) => {
          e.preventDefault()
          if (handCode.length >= 8) props.onCode(handCode)
        }}
      >
        <input
          inputMode="numeric"
          placeholder="Oder Nummer unter dem Strichcode eintippen"
          value={hand}
          onChange={(e) => setHand(e.target.value)}
        />
        <button className="knopf" disabled={handCode.length < 8}>
          OK
        </button>
      </form>
    </Blatt>
  )
}
