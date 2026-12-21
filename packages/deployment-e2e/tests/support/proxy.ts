import type { AddressInfo } from 'node:net'

import { createServer, request } from 'node:http'

/** A local HTTP proxy whose upstream a test can switch, like a load balancer that moves a browser to another instance. */
export async function switchableProxy() {
  let upstream: URL | undefined
  const server = createServer((incoming, outgoing) => {
    if (!upstream) {
      outgoing.writeHead(503).end()
      return
    }
    const forwarded = request(
      {
        host: upstream.hostname,
        port: upstream.port,
        method: incoming.method,
        path: incoming.url,
        headers: incoming.headers,
      },
      (response) => {
        outgoing.writeHead(response.statusCode ?? 502, response.headers)
        response.pipe(outgoing)
      },
    )
    forwarded.on('error', () => outgoing.destroy())
    incoming.pipe(forwarded)
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  return {
    url: `http://127.0.0.1:${port}`,
    switchTo: (url: string) => {
      upstream = new URL(url)
    },
    close: () => server.close(),
  }
}
