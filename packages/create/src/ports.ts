import { connect } from 'node:net'

import type { StackPorts } from './stack.ts'

import { DEFAULT_PORTS } from './stack.ts'

const CONNECT_TIMEOUT_MS = 500
const MAX_ATTEMPTS = 100

type IsTaken = (port: number) => Promise<boolean>

function answersAt(port: number, host: string) {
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

/** Servers that listen on `localhost` hold only one of the two addresses. */
export async function isPortTaken(port: number) {
  const hosts = ['127.0.0.1', '::1']
  const answers = await Promise.all(hosts.map((host) => answersAt(port, host)))
  return answers.includes(true)
}

async function firstFree(
  port: number,
  last: number,
  assigned: number[],
  isTaken: IsTaken,
): Promise<number> {
  if (port > last) {
    throw new Error(
      `No free port on 127.0.0.1 between ${last - MAX_ATTEMPTS + 1} and ${last}; stop the processes holding them and rerun.`,
    )
  }
  if (!assigned.includes(port) && !(await isTaken(port))) return port
  return firstFree(port + 1, last, assigned, isTaken)
}

export async function pickPorts(
  defaults: StackPorts = DEFAULT_PORTS,
  isTaken: IsTaken = isPortTaken,
) {
  const services = Object.keys(defaults) as (keyof StackPorts)[]
  const ports = await services.reduce(async (previous, service) => {
    const assigned = await previous
    const start = defaults[service]
    const port = await firstFree(
      start,
      start + MAX_ATTEMPTS - 1,
      Object.values(assigned),
      isTaken,
    )
    return { ...assigned, [service]: port }
  }, Promise.resolve<Partial<StackPorts>>({}))
  return ports as StackPorts
}
