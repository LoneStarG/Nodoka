// Erzeugt die App-Icons in public/ aus nodoka.svg.
// Aufruf: node tools/logo/icons_bauen.mjs (braucht Playwright, z. B. über `npx -p playwright`)
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright')
const ordner = new URL('../../public/', import.meta.url)
const svg = readFileSync(new URL('./nodoka.svg', import.meta.url), 'utf8')

// groesse = Figur im Verhältnis zur Vorlage; „maskable“ bleibt kleiner,
// weil Android die Ränder rund abschneidet. rund = eigene abgerundete Ecken.
const ICONS = [
  { datei: 'nodoka-192.png', px: 192, groesse: 1.12, rund: true },
  { datei: 'nodoka-512.png', px: 512, groesse: 1.12, rund: true },
  { datei: 'nodoka-maskable-512.png', px: 512, groesse: 0.98 },
  { datei: 'apple-touch-icon.png', px: 180, groesse: 1.12 },
  { datei: 'favicon.png', px: 64, groesse: 1.25, rund: true },
]

const browser = await chromium.launch()
for (const { datei, px, groesse, rund } of ICONS) {
  const seite = await browser.newPage({ viewport: { width: px, height: px } })
  const bild = svg.replace('id="onigiri"', `transform="translate(512 512) scale(${groesse}) translate(-512 -500)"`)
  await seite.setContent(
    `<style>body{margin:0;background:transparent}svg{display:block;width:${px}px;height:${px}px;border-radius:${rund ? '22%' : 0}}</style>${bild}`,
  )
  await seite.screenshot({ path: new URL(datei, ordner).pathname, omitBackground: true })
  await seite.close()
}
await browser.close()
