import { failureMessage } from '#utils/failure-message.js'

/** `fetch` rejected without an answer, such as on a refused connection or a failed DNS lookup. */
export class NetworkRequestError extends Error {
  constructor(label: string, cause: unknown) {
    super(`${label} failed: ${failureMessage(cause)}`, { cause })
    this.name = 'NetworkRequestError'
  }
}

/** Sends a request and turns a rejected `fetch` into a {@link NetworkRequestError}; an abort stays as it is. */
export async function fetchResponse(
  label: string,
  send: () => Promise<Response>,
) {
  try {
    return await send()
  } catch (error) {
    throw error instanceof TypeError
      ? new NetworkRequestError(label, error)
      : error
  }
}
