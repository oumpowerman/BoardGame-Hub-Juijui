import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';

function createVersionManifestPlugin(appVersion: string, builtAt: string): Plugin {
  const payload = JSON.stringify({ version: appVersion, builtAt }, null, 2);

  return {
    name: 'tabletop-nexus-version-manifest',
    configureServer(server) {
      server.middlewares.use('/version.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.end(payload);
      });
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: payload,
      });
    },
  };
}

export default defineConfig(() => {
  const gitSha = (
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.COMMIT_REF ||
    ''
  )
    .trim()
    .slice(0, 8);
  const buildStamp = Date.now().toString(36);
  const appVersion = gitSha ? `${gitSha}-${buildStamp}` : `v-${buildStamp}`;
  const builtAt = new Date().toISOString();

  return {
    define: {
      __APP_VERSION__: JSON.stringify(appVersion),
      __APP_BUILT_AT__: JSON.stringify(builtAt),
    },
    plugins: [
      react(),
      tailwindcss(),
      createVersionManifestPlugin(appVersion, builtAt),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/',
          name: 'Boardgame ฮับ — เว็บบอร์ดเกม & Master Server ออนไลน์',
          short_name: 'Boardgame ฮับ',
          description:
            'แพลตฟอร์มคอมมูนิตี้บอร์ดเกมออนไลน์และ Master Server รองรับการเล่นสดบนโต๊ะและแท็บเล็ต',
          theme_color: '#FFFBEB',
          background_color: '#FFFBEB',
          display: 'standalone',
          orientation: 'any',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          navigateFallbackDenylist: [
            /^\/api\//,
            /^\/version\.json$/,
            /^\/manifest\.webmanifest$/,
          ],
          // Precache ONLY the lightweight App Shell + core vendors (icons & manifest
          // are added automatically via includeAssets / VitePWA manifest injection).
          // Individual game chunks, Three.js 3D stages, admin screens, and game covers
          // are cached on-demand via runtimeCaching when the user visits/plays them.
          globPatterns: [
            'index.html',
            'assets/index-*.{js,css}',
            'assets/rolldown-runtime-*.js',
            'assets/preload-helper-*.js',
            'assets/react-vendor-*.js',
            'assets/motion-vendor-*.js',
            'assets/icons-vendor-*.js',
            'assets/supabase-vendor-*.js',
          ],
          runtimeCaching: [
            {
              urlPattern: ({ url }) =>
                url.pathname.startsWith('/assets/') &&
                /\.(?:js|css)$/i.test(url.pathname),
              handler: 'CacheFirst',
              options: {
                cacheName: 'tabletop-game-chunks-v1',
                expiration: {
                  maxEntries: 80,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: ({ url }) =>
                (url.pathname.startsWith('/images/') ||
                  url.pathname.startsWith('/assets/')) &&
                /\.(?:webp|png|jpe?g|svg)$/i.test(url.pathname),
              handler: 'CacheFirst',
              options: {
                cacheName: 'tabletop-media-webp-v1',
                expiration: {
                  maxEntries: 60,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('/three/')) return 'three-vendor';
            if (id.includes('/@supabase/')) return 'supabase-vendor';
            if (id.includes('/firebase/') || id.includes('/@firebase/')) {
              return 'firebase-legacy-vendor';
            }
            if (id.includes('/motion/') || id.includes('/framer-motion/')) {
              return 'motion-vendor';
            }
            if (id.includes('/lucide-react/')) return 'icons-vendor';
            if (id.includes('/qrcode/')) return 'qrcode-vendor';
            if (
              id.includes('/react-dom/') ||
              id.includes('/react/') ||
              id.includes('/scheduler/')
            ) {
              return 'react-vendor';
            }
            return undefined;
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve('.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
