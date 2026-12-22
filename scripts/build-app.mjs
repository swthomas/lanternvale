import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { build } from 'esbuild'

rmSync('dist', { recursive: true, force: true })
mkdirSync('dist/assets', { recursive: true })

const built = await build({
  entryPoints: [{ in: 'src/main.ts', out: 'app' }],
  bundle: true,
  format: 'esm',
  target: 'safari15',
  minify: true,
  legalComments: 'none',
  outdir: 'dist/assets',
  entryNames: '[name]-[hash]',
  chunkNames: '[name]-[hash]',
  assetNames: '[name]-[hash]',
  metafile: true,
  loader: { '.ttf': 'file' },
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

const outputs = Object.keys(built.metafile.outputs)
const jsName = outputs.find((name) => name.endsWith('.js') && name.includes('/app-'))
const cssName = outputs.find((name) => name.endsWith('.css'))
if (!jsName || !cssName) throw new Error(`hashed build outputs missing: ${outputs.join(', ')}`)
const jsFile = jsName.split('/').pop()
const cssFile = cssName.split('/').pop()
const leftover = readdirSync('dist/assets').filter((name) => name === 'app.js' || name === 'app.css')
if (leftover.length) throw new Error(`unhashed assets remain: ${leftover.join(', ')}`)

const html = readFileSync('index.html', 'utf8')
  .replace(
    '<script type="module" src="/src/main.ts"></script>',
    `<link rel="stylesheet" href="/lanternvale/assets/${cssFile}" />\n    <script type="module" src="/lanternvale/assets/${jsFile}"></script>`,
  )
writeFileSync('dist/index.html', html)
console.log('built dist/')
