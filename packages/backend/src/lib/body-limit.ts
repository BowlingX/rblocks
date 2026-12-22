import { bodyLimit } from 'hono/body-limit'

/** What a request may send before its credential is known, and the largest GraphQL socket message. */
export const MAX_BODY_BYTES = 1024 * 1024

/** Largest socket message, which has to fit a whole document synchronized at once. */
export const MAX_SOCKET_MESSAGE_BYTES = 16 * 1024 * 1024

export const limitBody = bodyLimit({ maxSize: MAX_BODY_BYTES })
