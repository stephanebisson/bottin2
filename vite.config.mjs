import { createHash } from 'node:crypto'
import { fileURLToPath, URL } from 'node:url'
import legacy from '@vitejs/plugin-legacy'
import Vue from '@vitejs/plugin-vue'
// Plugins
import AutoImport from 'unplugin-auto-import/vite'
import Fonts from 'unplugin-fonts/vite'
import Components from 'unplugin-vue-components/vite'
// Utilities
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import Layouts from 'vite-plugin-vue-layouts-next'
import Vuetify, { transformAssetUrls } from 'vite-plugin-vuetify'
import { VueRouterAutoImports } from 'vue-router/unplugin'
import VueRouter from 'vue-router/vite'

/**
 * @vitejs/plugin-legacy 8 prepends `import'data:text/javascript,…'` to the modern entry, a guard
 * that stops it on browsers without import.meta.resolve (they get the legacy build instead).
 * The CSP that initSecurity() adds at startup has no data: in script-src, and Chrome 158 checks
 * it again when a lazy page chunk imports the entry: the data: import is blocked and every page
 * fails to load (blank app). Serve the same guard as a file from the site ('self') instead.
 */
const LEGACY_GUARD_IMPORT = /^import'data:text\/javascript,(?:"[^"]*";)?(if\(!import\.meta\.resolve\)throw Error\("import\.meta\.resolve not supported"\))';/
const LEGACY_GUARD_CODE = 'if(!import.meta.resolve)throw Error("import.meta.resolve not supported")'
// Hashed like the other assets: /assets/ is served with a one-year immutable cache
const LEGACY_GUARD_FILE = `assets/legacy-guard-${createHash('sha256').update(LEGACY_GUARD_CODE).digest('hex').slice(0, 8)}.js`

/** The chunk's code with its data: guard import pointing at the guard file, or null if it has none */
function withGuardFromFile (code, fileName) {
  const match = code.match(LEGACY_GUARD_IMPORT)
  if (!match) {
    return null
  }
  if (match[1] !== LEGACY_GUARD_CODE) {
    throw new Error(`${fileName}: plugin-legacy changed its guard; update LEGACY_GUARD_CODE in vite.config.mjs`)
  }
  const fromDir = fileName.split('/').slice(0, -1).join('/')
  const specifier = fromDir === 'assets' ? `./${LEGACY_GUARD_FILE.slice('assets/'.length)}` : `/${LEGACY_GUARD_FILE}`
  return `import'${specifier}';` + code.slice(match[0].length)
}

function legacyGuardWithoutDataUrl () {
  let used = false
  return {
    name: 'b2:legacy-guard-without-data-url',
    apply: 'build',
    renderChunk: {
      order: 'post',
      handler (code, chunk) {
        const rewritten = withGuardFromFile(code, chunk.fileName)
        if (rewritten === null) {
          return null
        }
        used = true
        return { code: rewritten, map: null }
      },
    },
    generateBundle: {
      order: 'post',
      handler (_, bundle) {
        for (const file of Object.values(bundle)) {
          if (file.type !== 'chunk' || file.fileName.includes('-legacy')) {
            continue
          }
          // Chunks built apart and added whole (modernPolyfills) never go through renderChunk
          const rewritten = withGuardFromFile(file.code, file.fileName)
          if (rewritten !== null) {
            file.code = rewritten
            file.map = null
            used = true
          }
          // The guard must not survive in any modern chunk: fail the build rather than ship a blank app
          if (file.code.includes('import\'data:text/javascript')) {
            // eslint-disable-next-line unicorn/no-this-outside-of-class -- Rolldown hooks expose emitFile/error on `this`
            this.error(`${file.fileName} still imports a data: URL`)
          }
        }
        if (used) {
          // eslint-disable-next-line unicorn/no-this-outside-of-class -- Rolldown hooks expose emitFile/error on `this`
          this.emitFile({ type: 'asset', fileName: LEGACY_GUARD_FILE, source: LEGACY_GUARD_CODE })
        }
      },
    },
  }
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    // Only affects the experimental resolver (unused); explicit to silence the v6-default warning
    VueRouter({ caseSensitive: false }),
    Layouts(),
    Vue({
      template: { transformAssetUrls },
    }),
    // https://github.com/vuetifyjs/vuetify-loader/tree/master/packages/vite-plugin#readme
    Vuetify({
      autoImport: true,
      styles: {
        configFile: 'src/styles/settings.scss',
      },
    }),
    Components(),
    Fonts({
      google: {
        families: [{
          name: 'Roboto',
          styles: 'wght@100;300;400;500;700;900',
        }],
        preconnect: true,
        display: 'swap',
      },
    }),
    AutoImport({
      imports: [
        'vue',
        VueRouterAutoImports,
        {
          pinia: ['defineStore', 'storeToRefs'],
        },
      ],
      eslintrc: {
        enabled: true,
      },
      vueTemplate: true,
    }),
    legacy({
      targets: ['Chrome >= 90', 'Firefox >= 88', 'Safari >= 14', 'Edge >= 90'],
      additionalLegacyPolyfills: ['regenerator-runtime/runtime'],
      renderModernChunks: true,
      // Browsers that pass the modern check (Chrome 105+, Safari 16.4+) can still lack newer methods
      // the code uses: these three came in Chrome 110. Listed rather than `true`, whose usage
      // detection matches names like .map( and adds 46 polyfills (+20 kB gzip) for every visitor.
      modernPolyfills: ['es.array.to-sorted', 'es.array.to-reversed', 'es.array.to-spliced'],
    }),
    legacyGuardWithoutDataUrl(),
    VitePWA({
      // Unregisters previously installed service workers and clears their caches;
      // the app needs Firestore anyway, and offline caching kept serving stale versions
      selfDestroying: true,
      includeAssets: ['favicon.svg', 'favicon.ico', 'icons/*.png'],
      manifestFilename: 'manifest.webmanifest',
      manifest: {
        name: 'Bottin Étoile filante',
        short_name: 'Bottin Étoile filante',
        description: 'Bottin Étoile filante',
        theme_color: '#ffffff',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait-primary',
        scope: '/',
        start_url: '/',
        icons: [
          { src: '/icons/icon-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          // Extra margin so Android's circle or rounded-square crop never cuts the logo
          { src: '/icons/icon-maskable-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: '/icons/icon-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        categories: ['education', 'utilities'],
        lang: 'fr-CA',
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  optimizeDeps: {
    // Vuetify 4: avoid duplicate overlay stacks in dev (nested overlays rendering behind dialogs)
    include: [
      'vuetify/components/VOverlay',
      'vuetify/components/VDialog',
      'vuetify/components/VMenu',
      'vuetify/components/VSelect',
      'vuetify/components/VTooltip',
    ],
    exclude: [
      'vue-router',
    ],
  },
  define: { 'process.env': {} },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('src', import.meta.url)),
    },
    extensions: [
      '.js',
      '.json',
      '.jsx',
      '.mjs',
      '.ts',
      '.tsx',
      '.vue',
    ],
  },
  server: {
    port: 3000,
  },
  build: {
    rolldownOptions: {
      output: {
        // Vendor chunks for large libraries, to reduce main bundle size
        codeSplitting: {
          groups: [
            { name: 'vendor-firebase', test: /node_modules[\\/].*firebase/, priority: 3 },
            { name: 'vendor-vuetify', test: /node_modules[\\/].*vuetify/, priority: 2 },
            { name: 'vendor', test: /node_modules/, priority: 1 },
          ],
        },
      },
    },
    // Disable preloading of icon fonts to avoid unused preload warnings
    cssCodeSplit: true,
    // Vite 8 minifies CSS with Lightning CSS, which (for the legacy plugin's old CSS target)
    // expands Vuetify's :dir() and logical properties into long :lang() fallbacks, +17% gzipped.
    // esbuild keeps the CSS as Vite 7 built it.
    cssMinify: 'esbuild',
  },
  css: {
    preprocessorOptions: {
      sass: {
        api: 'modern-compiler',
      },
      scss: {
        api: 'modern-compiler',
      },
    },
  },
})
