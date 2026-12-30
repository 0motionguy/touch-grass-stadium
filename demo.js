// The small stadium in your browser, in color:  node demo.js
// It uses port 8080, or any free one if that is taken. PORT sets another one.
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'

const script = 'text/javascript'
/** The only files it serves. */
const files = { '/': ['demo.html', 'text/html'], '/arena.js': ['arena.js', script], '/builder.js': ['builder.js', script], '/by-hand.js': ['by-hand.js', script], '/stadium.wasm': ['stadium.wasm', 'application/wasm'] }

const server = createServer(async (ask, answer) => {
  const [file, type] = files[ask.url] ?? []
  if (!file) return answer.writeHead(404).end()
  answer.writeHead(200, { 'content-type': type }).end(await readFile(new URL(file, import.meta.url)))
})
server.on('listening', () => console.log(`Open http://127.0.0.1:${server.address().port} in your browser. Ctrl+C stops it.`))
server.once('error', (fault) => {
  if (fault.code !== 'EADDRINUSE') throw fault
  server.listen(0, '127.0.0.1')
})
server.listen(process.env.PORT ?? 8080, '127.0.0.1')
