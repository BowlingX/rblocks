import { createServer } from 'node:http'
import { connect, createServer as createTcpServer } from 'node:net'

const closers = new Set()
let open = true

createTcpServer((client) => {
  if (!open) return client.destroy()
  const upstream = connect(9005, 'backend')
  const close = () => {
    client.destroy()
    upstream.destroy()
    closers.delete(close)
  }
  closers.add(close)
  client.on('error', close).on('close', close)
  upstream.on('error', close).on('close', close)
  client.pipe(upstream).pipe(client)
}).listen(9005)

const controls = {
  'POST /close': () => {
    open = false
    for (const close of closers) close()
  },
  'POST /open': () => {
    open = true
  },
}

createServer((request, response) => {
  controls[`${request.method} ${request.url}`]?.()
  response.writeHead(200, { 'content-type': 'application/json' })
  response.end(JSON.stringify({ open }))
}).listen(9090)
