import {
  type BridgeErrorInfo,
  type Catalog,
  type CatalogType,
  failure,
  type MessageEnvelope,
  type PayloadOutput,
  readMessage,
  readResult,
  replyTo,
  type ReplyInput,
  type RequestEnvelope,
  type RequestType,
} from '#protocol'

import type { EnvelopeHandler } from './transport.js'

import { BridgeError } from './bridge-error.js'

type Awaitable<T> = T | Promise<T>

/** Handles one message type: a request handler returns the reply, an event handler nothing. */
export type MessageHandler<C extends Catalog, T extends CatalogType<C>> = (
  payload: PayloadOutput<C, T>,
) => Awaitable<T extends RequestType<C> ? ReplyInput<C, T> : void>

/** The handlers of the message types a side takes; a type without handler is answered `unsupported`. */
export type MessageHandlers<C extends Catalog> = {
  readonly [T in CatalogType<C>]?: MessageHandler<C, T>
}

function errorInfo(error: unknown): BridgeErrorInfo {
  if (error instanceof BridgeError) return error.toInfo()
  return {
    code: 'internal',
    message: error instanceof Error ? error.message : String(error),
  }
}

function checkedReply<C extends Catalog>(
  catalog: C,
  request: RequestEnvelope<C>,
  result: unknown,
) {
  const checked = readResult(catalog, request.type, result)
  if (checked.ok) return replyTo(request, checked.result)
  throw new BridgeError({
    ...checked.error,
    code: 'internal',
    message: `The ${request.type} handler returned an invalid reply`,
  })
}

async function settle<C extends Catalog>(
  catalog: C,
  handlers: MessageHandlers<C>,
  envelope: MessageEnvelope<C>,
) {
  const handler = handlers[envelope.type] as
    | ((payload: unknown) => unknown)
    | undefined
  if (!handler) {
    throw new BridgeError({
      code: 'unsupported',
      message: `No handler for ${envelope.type}`,
    })
  }
  const result = await handler(envelope.payload)
  return envelope.kind === 'request'
    ? checkedReply(catalog, envelope, result)
    : null
}

/**
 * Answers what the other side sends: validates each envelope against
 * `catalog`, runs its handler and validates the reply. Every failure becomes
 * an error envelope; a handler throws a {@link BridgeError} to choose its code.
 */
export function createDispatcher<C extends Catalog>(
  catalog: C,
  handlers: MessageHandlers<C>,
): EnvelopeHandler {
  return async (raw) => {
    const read = readMessage(catalog, raw)
    if (!read.ok) return read.failure
    try {
      return await settle(catalog, handlers, read.envelope)
    } catch (error) {
      return failure(read.envelope, errorInfo(error))
    }
  }
}
