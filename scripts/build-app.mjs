import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { build } from 'esbuild'

const threeBuild = await build({
  entryPoints: ['node_modules/three/build/three.module.js'],
  bundle: true,
  format: 'esm',
  target: 'safari15',
  minify: true,
  legalComments: 'none',
  write: false,
})
mkdirSync('public/vendor', { recursive: true })
writeFileSync(
  'public/vendor/three.js',
  '/* three.js r187, MIT. See docs/licenses/three-MIT.txt */\n' + threeBuild.outputFiles[0].text,
)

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
    'import.meta.env.BASE_URL': '"./"',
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

cpSync('public', 'dist', { recursive: true })

const html = readFileSync('index.html', 'utf8')
  .replace(
    '<script type="module" src="/src/main.ts"></script>',
    '<link rel="stylesheet" href="./assets/app.css" />\n    <script type="module" src="./assets/app.js"></script>',
  )
writeFileSync('dist/index.html', html)
console.log('built dist/')
