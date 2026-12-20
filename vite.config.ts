import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// base './' damit die App auch unter github.io/<repo>/ funktioniert
export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'apple-touch-icon.png', 'icon-192.png'],
      workbox: {
        // bls.json mit einpacken, damit die Suche auch offline geht
        globPatterns: ['**/*.{js,css,html,png,svg,json}'],
      },
      manifest: {
        name: 'Kcal-Tracker',
        short_name: 'Kcal',
        description: 'Kalorien zählen: scannen, suchen, eintragen',
        lang: 'de',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#f4f7f3',
        theme_color: '#2e9e5b',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  server: { host: true },
})
