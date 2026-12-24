// Production : sert le jeu compilé et le multijoueur sur un seul port.
import { readdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, sep } from 'node:path'
import { attachRooms } from './rooms.ts'

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8',
}
const dir = process.env.STATIC_DIR ?? 'dist'
// Tout est lu au démarrage (environ 2 Mo) : aucune adresse demandée ne touche au disque.
const files = new Map(readdirSync(dir, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => {
  const path = join(f.parentPath, f.name)
  return ['/' + path.slice(join(dir, '/').length).split(sep).join('/'), { type: TYPES[extname(path)] ?? 'application/octet-stream', body: readFileSync(path) }]
}))

const http = createServer((req, res) => {
  const path = (req.url ?? '/').split('?')[0], file = files.get(path === '/' ? '/index.html' : path)
  if (!file) { res.writeHead(404).end(); return }
  // Les fichiers de assets/ portent une empreinte dans leur nom : ils ne changent jamais.
  res.writeHead(200, { 'content-type': file.type, 'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' })
  res.end(req.method === 'HEAD' ? undefined : file.body)
})
attachRooms(http)
http.listen(Number(process.env.PORT ?? 3000), () => console.log(`${files.size} fichiers servis`))
process.on('SIGTERM', () => process.exit(0))
