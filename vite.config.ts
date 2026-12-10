import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Versão mostrada no app (data/hora do build, horário de Brasília)
const versao = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })

export default defineConfig({
  define: { __VERSAO__: JSON.stringify(versao) },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // O registro é feito em src/lib/atualizacao.ts, que recarrega o app quando há versão nova
      injectRegister: false,
      includeAssets: ['favicon.png', 'apple-touch-icon.png', 'marca/*.png'],
      manifest: {
        name: 'Jéssica Llovet Hair',
        short_name: 'Jéssica Hair',
        description: 'Gestão de noivas, eventos e cursos de penteado',
        lang: 'pt-BR',
        theme_color: '#F4EDE6',
        background_color: '#F4EDE6',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallback: '/index.html',
        // Imagens e fontes do PDF do cronograma também ficam disponíveis offline
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,ttf,woff2,webmanifest}'],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        // Dados do Supabase nunca ficam em cache: só o app em si.
        runtimeCaching: [],
      },
    }),
  ],
})
