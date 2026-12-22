// Erzeugt public/nodoka-3d.png: das stehende Bild des 3D-Maskottchens (src/nodoka3d.ts).
// Nach Änderungen am Modell neu ausführen. Vorher `npm run dev` starten, dann:
// node tools/logo/nodoka3d_bild.mjs [Adresse] (braucht Playwright, z. B. über `npx -p playwright`)
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright')
const adresse = process.argv[2] ?? 'http://localhost:5173/'

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const seite = await browser.newPage()
await seite.route('**/leer', (r) => r.fulfill({ contentType: 'text/html', body: '' }))
await seite.goto(new URL('leer', adresse).href)
const bild = await seite.evaluate(async () => {
  const { nodokaBauen } = await import('/src/nodoka3d.ts')
  const flaeche = document.createElement('canvas')
  nodokaBauen(flaeche, 232, 2).zeigen(0)
  return flaeche.toDataURL('image/png')
})
writeFileSync(new URL('../../public/nodoka-3d.png', import.meta.url), Buffer.from(bild.split(',')[1], 'base64'))
await browser.close()
