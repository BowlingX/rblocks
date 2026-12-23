import { createServer, type AddressInfo } from 'node:net'
import { describe, expect, test } from 'vitest'

import { pickPorts } from './ports.ts'
import { DEFAULT_PORTS } from './stack.ts'

function listen(host: string) {
  return new Promise<{ port: number; close: () => Promise<void> }>(
    (resolve) => {
      const server = createServer()
      server.listen(0, host, () => {
        resolve({
          port: (server.address() as AddressInfo).port,
          close: () =>
            new Promise((done) => {
              server.close(() => done())
            }),
        })
      })
    },
  )
}

const takenBy =
  (ports: number[]) =>
  (port: number): Promise<boolean> =>
    Promise.resolve(ports.includes(port))

describe('pickPorts', () => {
  test.each(['0.0.0.0', '::1'])(
    'moves past a port held on %s',
    async (host) => {
      const server = await listen(host)
      try {
        const defaults = { ...DEFAULT_PORTS, backend: server.port }
        const ports = await pickPorts(defaults)
        expect(ports.backend).not.toBe(server.port)
      } finally {
        await server.close()
      }
    },
  )

  test('keeps the defaults when they are free', async () => {
    expect(await pickPorts(DEFAULT_PORTS, takenBy([]))).toEqual(DEFAULT_PORTS)
  })

  test('skips ports taken or already assigned to another service', async () => {
    const defaults = { ...DEFAULT_PORTS, s3: 9006 }
    const ports = await pickPorts(defaults, takenBy([9005, 9007]))
    expect(ports).toEqual({
      ...DEFAULT_PORTS,
      backend: 9006,
      s3: 9008,
      imgproxy: 9020,
      mail: 1080,
    })
  })

  test('gives up when no port in range is free', async () => {
    await expect(
      pickPorts(DEFAULT_PORTS, () => Promise.resolve(true)),
    ).rejects.toThrow('No free port on 127.0.0.1 between 3000 and 3099')
  })
})
