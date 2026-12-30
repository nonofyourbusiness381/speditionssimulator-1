import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './', // funktioniert unter jeder GitHub-Pages-Adresse
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Speditionssimulator 1',
        short_name: 'Spedition',
        lang: 'de',
        display: 'standalone',
        start_url: './',
        scope: './',
        theme_color: '#1558b0',
        background_color: '#10151b',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,png}'], maximumFileSizeToCacheInBytes: 4_000_000 },
    }),
  ],
})
