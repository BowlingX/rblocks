import type { BridgeTransport, EnvelopeHandler } from './transport.js'

interface ScriptMessageHandler {
  /** Takes an envelope as JSON text; resolves with the answer as JSON text, or nothing for a handled event. */
  postMessage(envelope: string): Promise<string | null | undefined>
}

/** The globals of a page in the native app's web view. */
export interface WebkitHost {
  webkit?: { messageHandlers?: { rblocks?: ScriptMessageHandler } }
  __rblocks?: { dispatch: EnvelopeHandler }
}

function answerOf(text: string | null | undefined): unknown {
  return text == null ? null : JSON.parse(text)
}

/**
 * The page end of the web view channel, or null outside the native app. It
 * posts each envelope as JSON text through `webkit.messageHandlers.rblocks`,
 * whose reply, JSON text as well, resolves the post, so both sides read
 * objects with their keys in order. It takes native's envelopes through
 * `window.__rblocks.dispatch`, whose result native awaits with
 * `callAsyncJavaScript`.
 */
export function webkitTransport(
  host: WebkitHost = globalThis as WebkitHost,
): BridgeTransport | null {
  const handler = host.webkit?.messageHandlers?.rblocks
  if (!handler) return null
  const send = handler.postMessage.bind(handler)
  return {
    async post(envelope) {
      return answerOf(await send(JSON.stringify(envelope)))
    },
    listen(dispatch) {
      const entry = { dispatch }
      host.__rblocks = entry
      return () => {
        if (host.__rblocks === entry) delete host.__rblocks
      }
    },
  }
}
