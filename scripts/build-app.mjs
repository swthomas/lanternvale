import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { build } from 'esbuild'

rmSync('dist', { recursive: true, force: true })
mkdirSync('dist/assets', { recursive: true })

await build({
  entryPoints: ['src/main.ts'],
  bundle: true,
  format: 'esm',
  target: 'safari15',
  minify: true,
  legalComments: 'none',
  outfile: 'dist/assets/app.js',
  loader: { '.ttf': 'file' },
  assetNames: '[name]-[hash]',
  define: {
    // Must match Vite `base` so audio and other root files resolve on GitHub Pages.
    'import.meta.env.BASE_URL': '"/lanternvale/"',
  },
  plugins: [
    {
      name: 'three-external',
      setup(esbuild) {
        esbuild.onResolve({ filter: /^three$/ }, () => ({
          path: '../vendor/three.js',
          external: true,
        }))
      },
    },
  ],
})

cpSync('public', 'dist', {
  recursive: true,
  filter: (source) =>
    !/\/(outpost-tent|outpost-interior|hat-sun|hat-cap|hat-captain|hat-crown|companion-puppy|companion-kitten|companion-turtle|companion-bluebird|barn-interior|bakery-interior|lighthouse-interior|range-interior)\.(png|jpg)$/.test(source) &&
    !/\/(hut_interior|market_interior|treehouse_interior)\.webp$/.test(source) &&
    !source.endsWith('.ogg'),
})

const html = readFileSync('index.html', 'utf8')
  .replace(
    '<script type="module" src="/src/main.ts"></script>',
    '<link rel="stylesheet" href="/lanternvale/assets/app.css" />\n    <script type="module" src="/lanternvale/assets/app.js"></script>',
  )
writeFileSync('dist/index.html', html)
console.log('built dist/')
