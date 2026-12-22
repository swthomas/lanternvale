import { defineConfig } from 'vite'

// Desktop `npm run dev` only. The iPad build is `npm run build` (esbuild, Safari 15).
// Vite's own production bundle of three.js crashes WebKit while the module is evaluated.
export default defineConfig({
  // GitHub Pages project site: https://swthomas.github.io/lanternvale/
  base: '/lanternvale/',
  server: { host: '127.0.0.1' },
  build: {
    rollupOptions: {
      output: {
        entryFileNames: 'assets/app-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
})
