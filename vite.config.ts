import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Sürüm etiketi: derlemenin yapıldığı an (Türkiye saati), uygulamanın en altında görünür
const BUILD_TIME = new Date().toLocaleString('tr-TR', {
  timeZone: 'Europe/Istanbul',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

// Sürüm kimliği: açılışta sunucudaki version.json ile karşılaştırılır (UpdateGate.tsx)
const BUILD_ID = String(Date.now())

export default defineConfig({
  define: {
    __BUILD_TIME__: JSON.stringify(BUILD_TIME),
    __BUILD_ID__: JSON.stringify(BUILD_ID),
  },
  plugins: [
    {
      name: 'version-json',
      // telefon önbelleğe almasın diye service worker'a eklenmez (globPatterns'te json yok)
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ id: BUILD_ID, time: BUILD_TIME }) })
      },
    },
    react(),
    tailwindcss(),
    // PWA: telefona "uygulama" olarak kurulabilmesi ve internetsiz çalışması için
    VitePWA({
      registerType: 'prompt', // sayfa kendiliğinden yenilenmez; yeni sürüm inince "Yenile" şeridi çıkar (UpdatePrompt.tsx)
      includeAssets: ['favicon-v2.svg', 'apple-touch-icon-v2.png'],
      manifest: {
        name: 'Briç Skor Akdeniz',
        short_name: 'Briç Skor', // ana ekranda simgenin altında görünen kısa ad
        description: 'Duplicate briç turnuvaları için skor giriş sistemi',
        lang: 'tr',
        start_url: '/',
        display: 'standalone', // tarayıcı çubuğu olmadan açılır
        orientation: 'portrait',
        background_color: '#ecfdf5',
        theme_color: '#047857',
        icons: [
          { src: 'icon-192-v2.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512-v2.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512-v2.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // tüm site dosyalarını telefona kaydet → internet yokken de açılır
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        // Yeni sürüm indiği anda devreye girsin: kullanıcı sayfayı yenileyince (F5) hemen yeni sürüm açılır.
        // Açık sayfa kendiliğinden yenilenmez; şerit haber verir.
        skipWaiting: true,
        clientsClaim: true,
      },
    }),
  ],
})
