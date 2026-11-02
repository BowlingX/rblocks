import {
  type Catalog,
  type EventType,
  message,
  type PayloadInput,
  readAck,
  type ReadAnswer,
  readReply,
  type ReplyOutput,
  type RequestType,
} from '#protocol'

import type { BridgeTransport } from './transport.js'

import { BridgeError } from './bridge-error.js'

/** Sends the messages of one side and reads their answers. */
export interface BridgeClient<C extends Catalog> {
  /** Sends an event; rejects with a {@link BridgeError} when the other side answers with an error. */
  emit<T extends EventType<C>>(
    type: T,
    payload: PayloadInput<C, T>,
  ): Promise<void>
  /** Sends a request and resolves with the validated reply; rejects with a {@link BridgeError} on an error answer. */
  request<T extends RequestType<C>>(
    type: T,
    payload: PayloadInput<C, T>,
  ): Promise<ReplyOutput<C, T>>
}

export interface BridgeClientOptions {
  /** Makes the id of each request; defaults to `req-1`, `req-2`, ... */
  nextId?: () => string
}

function sequentialIds() {
  let count = 0
  return () => `req-${++count}`
}

function resultOf<R>(answer: ReadAnswer<R>): R {
  if (!answer.ok) throw new BridgeError(answer.error)
  return answer.result
}

/** A client for the messages of `catalog` over `transport`. */
export function createBridgeClient<C extends Catalog>(
  catalog: C,
  transport: BridgeTransport,
  { nextId = sequentialIds() }: BridgeClientOptions = {},
): BridgeClient<C> {
  return {
    async emit(type, payload) {
      const sent = message<C>(type, payload)
      resultOf(readAck(sent, await transport.post(sent)))
    },
    async request(type, payload) {
      const sent = message<C>(type, payload, nextId())
      return resultOf(readReply(catalog, sent, await transport.post(sent)))
    },
  }
}
