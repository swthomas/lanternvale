import { defineConfig } from 'vite'

// Desktop `npm run dev` only. The iPad build is `npm run build` (esbuild, Safari 15).
// Vite's own production bundle of three.js crashes WebKit while the module is evaluated.
export default defineConfig({
  base: './',
  server: { host: '127.0.0.1' },
})
