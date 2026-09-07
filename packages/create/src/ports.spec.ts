import { createServer, type AddressInfo } from 'node:net'
import { describe, expect, test } from 'vitest'

import { takenPorts } from './ports.ts'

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

describe('takenPorts', () => {
  test('reports a port held on every interface as taken', async () => {
    const server = await listen('0.0.0.0')
    try {
      expect(await takenPorts([server.port])).toEqual([server.port])
    } finally {
      await server.close()
    }
  })

  test('reports a closed port as free', async () => {
    const server = await listen('127.0.0.1')
    await server.close()
    expect(await takenPorts([server.port])).toEqual([])
  })
})
