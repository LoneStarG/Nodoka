import { useId, useState } from 'react'
import type { Ref } from 'react'

/** Passwortfeld mit Augensymbol zum Ein- und Ausblenden */
export function PasswortFeld(props: {
  name: string
  wert: string
  onWert: (wert: string) => void
  /** Hilft Passwort-Managern: neues oder bestehendes Passwort */
  art: 'new-password' | 'current-password'
  feld?: Ref<HTMLInputElement>
  autoFocus?: boolean
}) {
  const id = useId()
  const [sichtbar, setSichtbar] = useState(false)
  return (
    <div className="feld">
      <label htmlFor={id}>{props.name}</label>
      <div className="passwort-feld">
        <input
          id={id}
          ref={props.feld}
          type={sichtbar ? 'text' : 'password'}
          autoComplete={props.art}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoFocus={props.autoFocus}
          value={props.wert}
          onChange={(e) => props.onWert(e.target.value)}
        />
        <button
          type="button"
          aria-label={sichtbar ? 'Passwort verbergen' : 'Passwort anzeigen'}
          aria-controls={id}
          // Feld behält den Fokus, damit die Handy-Tastatur offen bleibt
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setSichtbar(!sichtbar)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" />
            <circle cx="12" cy="12" r="3" />
            {sichtbar && <path d="M4 4l16 16" />}
          </svg>
        </button>
      </div>
    </div>
  )
}
