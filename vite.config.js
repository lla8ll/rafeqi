import suiteApps from './scripts/suite-apps.mjs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { readFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

const centersPreview = process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_GIT_COMMIT_REF === 'preview/family-goals-centers'
export default defineConfig({
  define: {
    __CENTERS_TRIAL__:JSON.stringify(centersPreview),
    ...(centersPreview ? { 'import.meta.env.VITE_SUPABASE_URL':'""', 'import.meta.env.VITE_SUPABASE_ANON_KEY':'""' } : {}),
    __CENTER_REVISION__: JSON.stringify((process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || 'local').slice(0, 12)), __APP_VERSION__: JSON.stringify(pkg.version) },
  test: { environment: 'node', include: ['src/**/*.test.js', 'api/**/*.test.js'] },
  build: {
    chunkSizeWarningLimit: 800,
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'supabase', test: /node_modules[\\/]@supabase/ }, { name: 'leaflet', test: /node_modules[\\/](leaflet|react-leaflet)/ }, { name: 'adhkar', test: /sakina[\\/]adhkar/ }] } } },
  },
  plugins: [
    react(),
    suiteApps(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'favicon.ico', 'apple-touch-icon.png', 'theme-init.js'],
      manifest: {
        name: 'رفيقي — نظّم حياتك',
        short_name: 'رفيقي',
        description: 'منظّم حياة شخصي عربي يعمل دون اتصال: عبادة وأجندة ومهام وصحة وحسابات و24 قسمًا إضافيًا — بياناتك على جهازك ومزامنة اختيارية.',
        lang: 'ar',
        dir: 'rtl',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#F5F7FF',
        theme_color: '#101C42',
        // استقبال روابط من مشاركة أندرويد (يتطلب تثبيت PWA): تصل إلى /links?url=&title=&text=
        // وتُعرض ورقة حفظ معبّأة لا يُحفظ منها شيء إلا بتأكيد المستخدم.
        share_target: {
          action: '/links',
          method: 'GET',
          enctype: 'application/x-www-form-urlencoded',
          params: { title: 'title', text: 'text', url: 'url' },
        },
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2,webmanifest}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/privacy\.html$/, /^\/\.well-known\//],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/tile\.openstreetmap\.org\/.*/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'osm-tiles',
              expiration: { maxEntries: 600, maxAgeSeconds: 60 * 60 * 24 * 14 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
})
