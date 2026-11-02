import type { BridgeTransport, EnvelopeHandler } from './transport.js'

interface ScriptMessageHandler {
  postMessage(envelope: object): Promise<unknown>
}

/** The globals of a page in the native app's web view. */
export interface WebkitHost {
  webkit?: { messageHandlers?: { rblocks?: ScriptMessageHandler } }
  __rblocks?: { dispatch: EnvelopeHandler }
}

/**
 * The page end of the web view channel, or null outside the native app. It
 * posts through `webkit.messageHandlers.rblocks`, whose reply resolves the
 * post, and takes native's envelopes through `window.__rblocks.dispatch`,
 * whose result native awaits with `callAsyncJavaScript`.
 */
export function webkitTransport(
  host: WebkitHost = globalThis as WebkitHost,
): BridgeTransport | null {
  const handler = host.webkit?.messageHandlers?.rblocks
  if (!handler) return null
  return {
    post: handler.postMessage.bind(handler),
    listen(dispatch) {
      const entry = { dispatch }
      host.__rblocks = entry
      return () => {
        if (host.__rblocks === entry) delete host.__rblocks
      }
    },
  }
}
