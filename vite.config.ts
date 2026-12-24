import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// base './' damit die App auch unter github.io/<repo>/ funktioniert
export default defineConfig({
  base: './',
  // Tag des Builds, steht bei „Problem/Idee melden“ dabei
  define: { __APP_STAND__: JSON.stringify(new Date().toISOString().slice(0, 10)) },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'apple-touch-icon.png', 'nodoka-192.png'],
      workbox: {
        // bls.json mit einpacken, damit die Suche auch offline geht
        globPatterns: ['**/*.{js,css,html,png,svg,json}'],
        // Die große Produktliste (Open Food Facts) erst beim ersten Suchen laden
        // und dann behalten; eine neue Fassung hat eine andere ?v=-Angabe.
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.endsWith('/produkte.txt'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'produkte',
              expiration: { maxEntries: 1 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
      manifest: {
        name: 'Nodoka – Kalorienzähler',
        short_name: 'Nodoka',
        description: 'Kalorien zählen: scannen, suchen, eintragen',
        lang: 'de',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#f4f7f3',
        theme_color: '#2e9e5b',
        // Neues Icon? Dann auch neue Dateinamen: Chrome bemerkt sonst nicht, dass sich das Bild geändert hat.
        icons: [
          { src: 'nodoka-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'nodoka-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'nodoka-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  server: { host: true },
})
