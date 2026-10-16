import { createServer, type IncomingMessage, type Server } from 'node:http'
import { AddressInfo } from 'node:net'

export interface LocalResponse {
  status?: number
  headers?: Record<string, string>
  body?: Buffer | string
  /** Sends the body and keeps the response open. */
  hold?: boolean
}

/** One loopback server per test; `listen` resolves its base URL and `close` tears it down. */
export function localServer(host = '127.0.0.1') {
  let server: Server | undefined
  return {
    listen(handler: (req: IncomingMessage) => LocalResponse) {
      return new Promise<string>((resolve) => {
        server = createServer((req, res) => {
          const outcome = handler(req)
          res.writeHead(outcome.status ?? 200, outcome.headers ?? {})
          if (outcome.hold) res.write(outcome.body ?? '')
          else res.end(outcome.body ?? '')
        })
        server.listen(0, '127.0.0.1', () => {
          const { port } = server!.address() as AddressInfo
          resolve(`http://${host}:${port}`)
        })
      })
    },
    close() {
      server?.closeAllConnections()
      server?.close()
      server = undefined
    },
  }
}
