import { createConnection, createServer, type AddressInfo } from 'node:net'
import { afterEach, expect, test } from 'vitest'
import { WebSocket } from 'ws'

import type { AppEvent } from './protocol.ts'

import { openBridge } from './bridge.ts'

const code = 'abcdefghijklmnop'
const open: { close: () => void }[] = []

afterEach(() => {
  for (const each of open.splice(0)) each.close()
})

function freePort() {
  return new Promise<number>((resolve) => {
    const server = createServer().listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo
      server.close(() => resolve(port))
    })
  })
}

async function bridge() {
  const port = await freePort()
  const commands: string[] = []
  const opened = await openBridge({
    port,
    code,
    onCommand: (data) => commands.push(data),
    onConnection: () => {},
  })
  open.push(opened)
  return { ...opened, port, commands }
}

const authorized = { authorization: `Bearer ${code}` }

function connect(port: number, headers: Record<string, string>, query = '') {
  const socket = new WebSocket(`ws://127.0.0.1:${port}/${query}`, { headers })
  open.push({ close: () => socket.terminate() })
  const events: (AppEvent & { seq: number })[] = []
  socket.on('message', (data) => events.push(JSON.parse(String(data))))
  const outcome = new Promise<string>((resolve) => {
    socket.once('open', () => resolve('open'))
    socket.once('unexpected-response', (_, response) =>
      resolve(String(response.statusCode)),
    )
    socket.once('error', () => resolve('error'))
  })
  return { socket, events, outcome }
}

test('only the app with the code gets in, and no web page', async () => {
  const { port } = await bridge()
  const outcomes = [
    connect(port, authorized),
    connect(port, {}),
    connect(port, { authorization: 'Bearer wrong-code-abcdef' }),
    connect(port, { ...authorized, origin: 'https://example.com' }),
    connect(port, { ...authorized, host: `evil.example:${port}` }),
  ].map(({ outcome }) => outcome)
  expect(await Promise.all(outcomes)).toEqual([
    'open',
    '401',
    '401',
    '403',
    '403',
  ])
})

test('an app that comes back gets what it missed, once', async () => {
  const { port, run, send, commands } = await bridge()
  send({ type: 'checked' })
  const first = connect(port, authorized)
  await first.outcome
  await expect.poll(() => first.events).toHaveLength(1)
  first.socket.send('{"type":"check"}')
  await expect.poll(() => commands).toEqual(['{"type":"check"}'])
  first.socket.terminate()
  send({ type: 'output', text: 'while away' })
  const second = connect(port, authorized, `?run=${run}&after=1`)
  await second.outcome
  send({ type: 'checked' })
  await expect
    .poll(() => second.events)
    .toEqual([
      { type: 'output', text: 'while away', seq: 2 },
      { type: 'checked', seq: 3 },
    ])
})

test('an app that knew an earlier run gets everything', async () => {
  const { port, send } = await bridge()
  send({ type: 'checked' })
  const { events } = connect(port, authorized, '?run=earlier&after=500')
  await expect.poll(() => events).toEqual([{ type: 'checked', seq: 1 }])
})

test('a refused connection that breaks off does no harm', async () => {
  const { port } = await bridge()
  for (let count = 0; count < 20; count += 1) {
    const socket = createConnection(port, '127.0.0.1', () => {
      socket.write(
        'GET / HTTP/1.1\r\nHost: evil\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n',
      )
      socket.resetAndDestroy()
    })
    socket.on('error', () => {})
  }
  expect(await connect(port, authorized).outcome).toBe('open')
})

test('a newer connection replaces the one before', async () => {
  const { port, send } = await bridge()
  const first = connect(port, authorized)
  await first.outcome
  const closed = new Promise<number>((resolve) => {
    first.socket.once('close', resolve)
  })
  const second = connect(port, authorized)
  await second.outcome
  expect(await closed).toBe(4000)
  send({ type: 'checked' })
  await expect.poll(() => second.events).toHaveLength(1)
})

test('keeps every step but only the latest output', async () => {
  const { port, send } = await bridge()
  send({ type: 'step', id: 'files', state: 'running' })
  for (let line = 0; line < 2100; line += 1) {
    send({ type: 'output', text: `${line}` })
  }
  const { events } = connect(port, authorized)
  await expect.poll(() => events.length).toBe(2001)
  expect(events[0]).toMatchObject({ type: 'step', seq: 1 })
  expect(events[1]).toMatchObject({ text: '100' })
})
