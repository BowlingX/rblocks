import { connect } from 'node:net'

import { REQUIRED_PORTS } from './stack.ts'

const CONNECT_TIMEOUT_MS = 500

function isPortTaken(port: number, host = '127.0.0.1') {
  return new Promise<boolean>((resolve) => {
    const socket = connect({ port, host })
    const finish = (taken: boolean) => {
      socket.destroy()
      resolve(taken)
    }
    socket.setTimeout(CONNECT_TIMEOUT_MS, () => finish(false))
    socket.once('connect', () => finish(true))
    socket.once('error', () => finish(false))
  })
}

export async function takenPorts(ports = REQUIRED_PORTS) {
  const taken = await Promise.all(ports.map((port) => isPortTaken(port)))
  return ports.filter((_, index) => taken[index])
}
