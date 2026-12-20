import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'

const args = process.argv.slice(2)
function flag(name, fallback) {
  const index = args.indexOf(name)
  return index >= 0 ? args[index + 1] : fallback
}

const host = flag('--host', '127.0.0.1')
const port = Number(flag('--port', '4173'))
const root = join(process.cwd(), 'dist')
const siteBase = '/lanternvale'
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.m4a': 'audio/mp4',
  '.ttf': 'font/ttf',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
}

createServer((request, response) => {
  let raw = decodeURIComponent((request.url || '/').split('?')[0])
  if (raw === siteBase || raw.startsWith(`${siteBase}/`)) raw = raw.slice(siteBase.length) || '/'
  let path = normalize(join(root, raw))
  if (!path.startsWith(root)) {
    response.writeHead(403)
    response.end()
    return
  }
  if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html')
  if (!existsSync(path)) {
    response.writeHead(404)
    response.end('Not found')
    return
  }
  response.writeHead(200, {
    'content-type': types[extname(path)] || 'application/octet-stream',
    'cache-control': 'no-cache',
  })
  createReadStream(path).pipe(response)
}).listen(port, host, () => {
  console.log(`Lanternvale preview at http://${host}:${port}/lanternvale/`)
})
