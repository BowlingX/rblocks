import type { BridgeTransport, EnvelopeHandler } from './transport.js'

interface Mailbox {
  handler: EnvelopeHandler | null
}

function overJson(value: unknown): unknown {
  if (value === undefined) return null
  const serialized = JSON.stringify(value)
  return JSON.parse(serialized)
}

function memoryEnd(own: Mailbox, peer: Mailbox): BridgeTransport {
  return {
    async post(envelope) {
      const { handler } = peer
      if (!handler) throw new Error('Nothing listens on the other end')
      return overJson(await handler(overJson(envelope)))
    },
    listen(handler) {
      own.handler = handler
      return () => {
        if (own.handler === handler) own.handler = null
      }
    },
  }
}

/** Both ends of an in-process channel, for tests and Storybook; envelopes and answers cross it as JSON text, as through WebKit, and no answer as null. */
export function createMemoryChannel(): {
  page: BridgeTransport
  native: BridgeTransport
} {
  const page: Mailbox = { handler: null }
  const native: Mailbox = { handler: null }
  return { page: memoryEnd(page, native), native: memoryEnd(native, page) }
}
