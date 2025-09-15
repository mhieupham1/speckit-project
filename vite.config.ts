import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { resolve } from 'path';

export default defineConfig({
  plugins: [
    preact(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'masked-icon.svg'],
      manifest: {
        name: 'Piano Learning Tool',
        short_name: 'PianoTool',
        description: 'Browser-based piano learning tool with low-latency audio',
        theme_color: '#ffffff',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/.*\.(mp3|wav|ogg)$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'audio-cache',
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60 * 24 * 7 // 1 week
              }
            }
          }
        ]
      }
    })
  ],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src')
    }
  },
  build: {
    target: 'esnext',
    cssCodeSplit: true,

    // Bundle size optimization
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
        pure_funcs: ['console.log']
      },
      format: {
        comments: false
      }
    },

    // Code splitting configuration
    rollupOptions: {
      output: {
        // Manual chunking strategy
        manualChunks: {
          // Vendor chunk for large dependencies
          'vendor-core': ['preact', 'preact/hooks'],
          'vendor-state': ['zustand'],
          'vendor-ui': ['preact/compat'],

          // Audio engine chunk
          'audio-engine': [
            './src/services/audio-engine.ts',
            './src/services/recording-engine.ts',
            './src/services/metronome-engine.ts',
            './src/services/sample-manager.ts'
          ],

          // Storage and data chunk
          'storage-data': [
            './src/services/storage-engine.ts',
            './src/services/db-schema.ts',
            './src/services/data-access.ts',
            './src/models/recording.ts',
            './src/models/preset.ts',
            './src/models/lesson.ts',
            './src/models/note-event.ts',
            './src/models/key-mapping.ts'
          ],

          // Input handling chunk
          'input-handlers': [
            './src/services/input-engine.ts',
            './src/services/midi-engine.ts',
            './src/services/key-mappings.ts'
          ],

          // Lessons system chunk (lazy loaded)
          'lessons': [
            './src/services/lesson-engine.ts',
            './src/services/ear-training.ts',
            './src/data/lesson-library.ts'
          ],

          // Accessibility utilities chunk
          'accessibility': [
            './src/utils/accessibility.ts',
            './src/utils/keyboard-nav.ts',
            './src/utils/screen-reader.ts',
            './src/utils/focus-trap.ts'
          ],

          // Mobile-specific chunk
          'mobile': [
            './src/utils/touch-gestures.ts',
            './src/components/MobileLayout.tsx'
          ],

          // Performance utilities chunk
          'performance': [
            './src/utils/memory-manager.ts',
            './src/utils/wav-export.ts'
          ]
        },

        // Chunk naming strategy
        chunkFileNames: (chunkInfo) => {
          // Keep vendor chunks recognizable
          if (chunkInfo.name?.startsWith('vendor-')) {
            return `assets/${chunkInfo.name}-[hash].js`;
          }

          // Feature-based naming for app chunks
          const facadeModuleId = chunkInfo.facadeModuleId;
          if (facadeModuleId) {
            const fileName = facadeModuleId.split('/').pop()?.replace(/\.(ts|tsx)$/, '');
            if (fileName && fileName !== 'index') {
              return `assets/${fileName}-[hash].js`;
            }
          }

          // Default naming
          return `assets/[name]-[hash].js`;
        },

        // Entry point naming
        entryFileNames: 'assets/app-[hash].js',

        // Asset naming (CSS, images, etc.)
        assetFileNames: (assetInfo) => {
          const fileName = assetInfo.names?.[0] || 'asset';
          const info = fileName.split('.');
          const ext = info[info.length - 1];

          if (['css'].includes(ext)) {
            return `assets/styles-[hash].[ext]`;
          }

          if (['png', 'jpg', 'jpeg', 'svg', 'gif', 'webp'].includes(ext)) {
            return `assets/images/[name]-[hash].[ext]`;
          }

          if (['woff', 'woff2', 'ttf', 'otf'].includes(ext)) {
            return `assets/fonts/[name]-[hash].[ext]`;
          }

          if (['mp3', 'wav', 'ogg'].includes(ext)) {
            return `assets/audio/[name]-[hash].[ext]`;
          }

          return `assets/${fileName}-[hash].[ext]`;
        }
      },

      // External dependencies (if using CDN)
      external: [],

      // Tree shaking optimization
      treeshake: {
        moduleSideEffects: false,
        propertyReadSideEffects: false,
        unknownGlobalSideEffects: false
      }
    },

    // Chunk size warnings
    chunkSizeWarningLimit: 1000,

    // Source maps for production debugging (optional)
    sourcemap: process.env.NODE_ENV === 'development',

    // Asset inlining threshold (4KB default)
    assetsInlineLimit: 4096,

    // CSS code splitting
    cssTarget: 'esnext',

    // Enable/disable module preload
    modulePreload: {
      polyfill: true
    },

    // Report compressed size
    reportCompressedSize: true,

    // Emit assets manifest
    manifest: true,

    // Write bundle info
    write: true
  },

  // Optimization for development
  optimizeDeps: {
    include: [
      'preact',
      'preact/hooks',
      'zustand',
      'zustand/middleware'
    ],
    exclude: [
      // Exclude large optional dependencies
    ]
  },

  // Performance optimizations
  server: {
    fs: {
      // Optimize file system access
      strict: false
    }
  },

  // Define feature flags for tree shaking
  define: {
    __DEV__: process.env.NODE_ENV === 'development',
    __TEST__: process.env.NODE_ENV === 'test',
    __MOBILE__: 'typeof window !== "undefined" && /Mobi|Android/i.test(navigator.userAgent)',
    __AUDIO_WORKLET_SUPPORT__: 'typeof window !== "undefined" && "AudioWorklet" in window'
  }
});