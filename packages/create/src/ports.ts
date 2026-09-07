import { createServer } from 'node:net'

import { REQUIRED_PORTS } from './stack.ts'

function isPortFree(port: number, host = '127.0.0.1') {
  return new Promise<boolean>((resolve) => {
    const server = createServer()
    server.once('error', () => resolve(false))
    server.listen(port, host, () => server.close(() => resolve(true)))
  })
}

export async function takenPorts(ports = REQUIRED_PORTS) {
  const free = await Promise.all(ports.map((port) => isPortFree(port)))
  return ports.filter((_, index) => !free[index])
}
