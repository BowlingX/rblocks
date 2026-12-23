import type { IncomingMessage } from 'node:http'

import { randomUUID, timingSafeEqual } from 'node:crypto'
import { createServer } from 'node:http'
import { type WebSocket, WebSocketServer } from 'ws'

import type { AppAddress } from '../args.ts'
import type { AppEvent } from './protocol.ts'

const HOST = '127.0.0.1'
const MAX_COMMAND_BYTES = 64 * 1024
const KEPT_OUTPUTS = 2000

export type Send = (event: AppEvent) => void

interface BridgeOptions extends AppAddress {
  onCommand: (data: string) => void
  onConnection: (isConnected: boolean) => void
}

type Numbered = AppEvent & { seq: number }

function isSameCode(given: string, expected: string) {
  const [left, right] = [Buffer.from(given), Buffer.from(expected)]
  return left.length === right.length && timingSafeEqual(left, right)
}

/** Browsers send an Origin with every socket, so a web page never gets in; Host stops DNS rebinding. */
function refusal({ headers }: IncomingMessage, { port, code }: AppAddress) {
  if (headers.origin !== undefined || headers.host !== `${HOST}:${port}`) {
    return '403 Forbidden'
  }
  const given = /^Bearer (\S+)$/u.exec(headers.authorization ?? '')?.[1] ?? ''
  return isSameCode(given, code) ? undefined : '401 Unauthorized'
}

/** The last event the app saw of this run; a restarted CLI counts from 1 again. */
function lastSeen({ url }: IncomingMessage, run: string) {
  const { searchParams } = new URL(url ?? '/', `http://${HOST}`)
  return searchParams.get('run') === run ? Number(searchParams.get('after')) : 0
}

/** Numbers the events and keeps them for a reconnect, of the terminal output only the latest. */
function eventLog() {
  const events: Numbered[] = []
  let seq = 0
  let outputs = 0
  return {
    add(event: AppEvent): Numbered {
      const numbered = { ...event, seq: (seq += 1) }
      events.push(numbered)
      if (event.type === 'output' && (outputs += 1) > KEPT_OUTPUTS) {
        events.splice(
          events.findIndex(({ type }) => type === 'output'),
          1,
        )
        outputs -= 1
      }
      return numbered
    },
    after: (last: number) => events.filter((event) => event.seq > last),
  }
}

/** The app's one connection. An app that reconnects with `?run=<run>&after=<seq>` gets what it missed; a newer connection replaces the one before. */
export async function openBridge(options: BridgeOptions) {
  const log = eventLog()
  const run = randomUUID()
  let app: WebSocket | undefined
  const http = createServer((_, response) => response.writeHead(404).end())
  const sockets = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_COMMAND_BYTES,
  })

  function connect(next: WebSocket, last: number) {
    app?.close(4000, 'replaced')
    app = next
    for (const event of log.after(last)) next.send(JSON.stringify(event))
    options.onConnection(true)
    next.on('message', (data) => options.onCommand(String(data)))
    next.on('error', () => next.terminate())
    next.on('close', () => {
      if (app !== next) return
      app = undefined
      options.onConnection(false)
    })
  }

  http.on('upgrade', (request, socket, head) => {
    socket.on('error', () => socket.destroy())
    const refused = refusal(request, options)
    if (refused) {
      socket.end(`HTTP/1.1 ${refused}\r\nConnection: close\r\n\r\n`)
      return
    }
    sockets.handleUpgrade(request, socket, head, (next) =>
      connect(next, lastSeen(request, run)),
    )
  })

  await new Promise<void>((resolve, reject) => {
    http.once('error', reject)
    http.listen(options.port, HOST, resolve)
  })

  const send: Send = (event) => {
    const numbered = log.add(event)
    app?.send(JSON.stringify(numbered))
  }
  return {
    run,
    send,
    close() {
      app?.terminate()
      http.close()
    },
  }
}
