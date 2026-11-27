import * as z from 'zod'

import type {
  Catalog,
  EventType,
  MessageDefinition,
  PayloadOutput,
  ReplyOutput,
  RequestDefinition,
  RequestType,
} from './catalog.js'

import { type FormIssue, formIssueSchema } from './inspector.js'
import { idSchema } from './primitives.js'
import { described, named, protocolRegistry } from './registry.js'

const BRIDGE_ERRORS = {
  invalid_envelope: 'not an envelope of this protocol',
  unknown_type: 'a type the receiver does not know',
  invalid_payload: 'the payload failed validation',
  unsupported: 'a known type the receiver does not handle',
  not_found: 'a node, field or collection that does not exist',
  rejected: 'the receiver refused, e.g. a move the drop rules forbid',
  read_only: 'editing is off',
  internal: 'anything else',
} as const

export type BridgeErrorCode = keyof typeof BRIDGE_ERRORS

/** Why a message failed. */
export const BRIDGE_ERROR_CODES = Object.keys(BRIDGE_ERRORS) as [
  BridgeErrorCode,
  ...BridgeErrorCode[],
]

const errorCodes = Object.entries(BRIDGE_ERRORS)
  .map(([code, reason]) => `${code}: ${reason}`)
  .join('; ')

export const bridgeErrorSchema = named(
  'BridgeError',
  z.strictObject({
    code: described(z.enum(BRIDGE_ERROR_CODES), `${errorCodes}.`),
    message: z.string(),
    issues: z.array(formIssueSchema).optional(),
  }),
)

export type BridgeErrorInfo = z.infer<typeof bridgeErrorSchema>

const errorEnvelopeSchema = named(
  'ErrorEnvelope',
  z.strictObject({
    kind: z.literal('error'),
    type: described(
      z.string().nullable(),
      'The type of the failed message; null for a message without one.',
    ),
    id: described(
      idSchema.nullable(),
      'The id of the failed request; null for an event or a message without id.',
    ),
    error: bridgeErrorSchema,
  }),
)

export type ErrorEnvelope = z.infer<typeof errorEnvelopeSchema>

export type EventEnvelope<
  C extends Catalog,
  T extends EventType<C> = EventType<C>,
> = {
  [K in T]: { kind: 'event'; type: K; payload: PayloadOutput<C, K> }
}[T]

export type RequestEnvelope<
  C extends Catalog,
  T extends RequestType<C> = RequestType<C>,
> = {
  [K in T]: {
    kind: 'request'
    type: K
    id: string
    payload: PayloadOutput<C, K>
  }
}[T]

export type ReplyEnvelope<
  C extends Catalog,
  T extends RequestType<C> = RequestType<C>,
> = {
  [K in T]: { kind: 'reply'; type: K; id: string; result: ReplyOutput<C, K> }
}[T]

/** An event or request of `C`, as a receiver reads it. */
export type MessageEnvelope<C extends Catalog> =
  | EventEnvelope<C>
  | RequestEnvelope<C>

/** Every envelope one side posts: the messages of `Sent`, replies to the requests of `Answered`, and errors. */
export type EnvelopeFrom<Sent extends Catalog, Answered extends Catalog> =
  | MessageEnvelope<Sent>
  | ReplyEnvelope<Answered>
  | ErrorEnvelope

type Variant = z.ZodObject

function perDefinition<D extends MessageDefinition>(
  build: (type: string, definition: D) => Variant,
) {
  const cache = new WeakMap<D, Map<string, Variant>>()
  return (type: string, definition: D) => {
    const variants = cache.get(definition) ?? new Map<string, Variant>()
    cache.set(definition, variants)
    const variant = variants.get(type) ?? build(type, definition)
    variants.set(type, variant)
    return variant
  }
}

const messageVariant = perDefinition((type, definition: MessageDefinition) => {
  const shape = { type: z.literal(type), payload: definition.payload }
  const variant =
    definition.kind === 'request'
      ? z.strictObject({ kind: z.literal('request'), id: idSchema, ...shape })
      : z.strictObject({ kind: z.literal('event'), ...shape })
  protocolRegistry.add(variant, { description: definition.description })
  return variant
})

const replyVariant = perDefinition((type, definition: RequestDefinition) =>
  z.strictObject({
    kind: z.literal('reply'),
    type: z.literal(type),
    id: idSchema,
    result: definition.reply,
  }),
)

function entriesOf<K extends MessageDefinition['kind']>(
  catalog: Catalog,
  kind: K,
) {
  return Object.entries(catalog).filter(
    (entry): entry is [string, Extract<MessageDefinition, { kind: K }>] =>
      entry[1].kind === kind,
  )
}

function byType(variants: Variant[]) {
  return z.discriminatedUnion('type', variants as [Variant, ...Variant[]])
}

/** The schema of {@link EnvelopeFrom}. */
export function envelopeSchema<S extends Catalog, A extends Catalog>(
  sent: S,
  answered: A,
) {
  const groups = [
    entriesOf(sent, 'event').map(([type, d]) => messageVariant(type, d)),
    entriesOf(sent, 'request').map(([type, d]) => messageVariant(type, d)),
    entriesOf(answered, 'request').map(([type, d]) => replyVariant(type, d)),
  ].filter((variants) => variants.length > 0)
  const schema = z.discriminatedUnion('kind', [
    errorEnvelopeSchema,
    ...groups.map((variants) => byType(variants)),
  ])
  return schema as unknown as z.ZodType<EnvelopeFrom<S, A>>
}

/** Answers `request` with `result`. */
export function replyTo<T extends string, R>(
  request: { readonly type: T; readonly id: string },
  result: R,
) {
  return { kind: 'reply', type: request.type, id: request.id, result } as const
}

/** Answers a failed message; a message without id, such as an event, is answered with id null. */
export function failure(
  failed: { readonly type: string | null; readonly id?: string | null },
  error: BridgeErrorInfo,
): ErrorEnvelope {
  return { kind: 'error', type: failed.type, id: failed.id ?? null, error }
}

function isPathSegment(segment: PropertyKey): segment is string | number {
  return typeof segment !== 'symbol'
}

function issuesOf(error: z.ZodError): FormIssue[] {
  return error.issues.map((issue) => ({
    code: issue.code,
    message: issue.message,
    path: issue.path.filter(isPathSegment),
  }))
}

function field(raw: unknown, key: string): unknown {
  return typeof raw === 'object' && raw !== null && Object.hasOwn(raw, key)
    ? (raw as Record<string, unknown>)[key]
    : undefined
}

function idOf(raw: unknown) {
  return idSchema.safeParse(field(raw, 'id')).data ?? null
}

const headerSchema = z.object({ type: z.string() })

export type ReadMessage<C extends Catalog> =
  | { ok: true; envelope: MessageEnvelope<C> }
  | { ok: false; failure: ErrorEnvelope }

function definitionOf(catalog: Catalog, type: string) {
  return Object.hasOwn(catalog, type) ? catalog[type] : undefined
}

function rejection(
  type: string | null,
  raw: unknown,
  error: BridgeErrorInfo,
): { ok: false; failure: ErrorEnvelope } {
  return { ok: false, failure: failure({ type, id: idOf(raw) }, error) }
}

function invalidCode(error: z.ZodError) {
  return error.issues.every((issue) => issue.path[0] === 'payload')
    ? 'invalid_payload'
    : 'invalid_envelope'
}

function readVariant<C extends Catalog>(
  type: string,
  definition: MessageDefinition,
  raw: unknown,
): ReadMessage<C> {
  const parsed = messageVariant(type, definition).safeParse(raw)
  if (parsed.success) {
    return { ok: true, envelope: parsed.data as MessageEnvelope<C> }
  }
  return rejection(type, raw, {
    code: invalidCode(parsed.error),
    message: `Invalid ${type} message`,
    issues: issuesOf(parsed.error),
  })
}

/** Validates an incoming event or request against the receiver's catalog; a failure is the error envelope to answer with. */
export function readMessage<C extends Catalog>(
  catalog: C,
  raw: unknown,
): ReadMessage<C> {
  const header = headerSchema.safeParse(raw)
  if (!header.success) {
    return rejection(null, raw, {
      code: 'invalid_envelope',
      message: 'Not a bridge envelope',
      issues: issuesOf(header.error),
    })
  }
  const { type } = header.data
  const definition = definitionOf(catalog, type)
  if (definition) return readVariant(type, definition, raw)
  return rejection(type, raw, {
    code: 'unknown_type',
    message: `Unknown message type ${type}`,
  })
}

export type ReadAnswer<R> =
  | { ok: true; result: R }
  | { ok: false; error: BridgeErrorInfo }

function invalidAnswer(message: string, error?: z.ZodError): ReadAnswer<never> {
  return {
    ok: false,
    error: {
      code: 'invalid_envelope',
      message,
      ...(error && { issues: issuesOf(error) }),
    },
  }
}

const mismatch = (type: string) =>
  invalidAnswer(`Answer does not match ${type}`)

function answeredError(
  sent: { readonly type: string; readonly id?: string },
  raw: unknown,
): ReadAnswer<never> | null {
  if (field(raw, 'kind') !== 'error') return null
  const parsed = errorEnvelopeSchema.safeParse(raw)
  if (!parsed.success) {
    return invalidAnswer(`Invalid error answer to ${sent.type}`, parsed.error)
  }
  return parsed.data.id === (sent.id ?? null)
    ? { ok: false, error: parsed.data.error }
    : mismatch(sent.type)
}

/** Validates the answer to an event: nothing, or the error the other side answered with. */
export function readAck(
  sent: { readonly type: string },
  raw: unknown,
): ReadAnswer<undefined> {
  if (raw == null) return { ok: true, result: undefined }
  return answeredError(sent, raw) ?? mismatch(sent.type)
}

/** Validates the answer to a request: the reply's result, or the error the other side answered with. */
export function readReply<C extends Catalog, T extends RequestType<C>>(
  catalog: C,
  sent: { readonly type: T; readonly id: string },
  raw: unknown,
): ReadAnswer<ReplyOutput<C, T>> {
  const error = answeredError(sent, raw)
  if (error) return error
  const definition = definitionOf(catalog, sent.type)
  if (definition?.kind !== 'request' || idOf(raw) !== sent.id) {
    return mismatch(sent.type)
  }
  const reply = replyVariant(sent.type, definition).safeParse(raw)
  return reply.success
    ? { ok: true, result: reply.data['result'] as ReplyOutput<C, T> }
    : invalidAnswer(`Invalid reply to ${sent.type}`, reply.error)
}

/** Validates the result of a request against its reply schema, applying its defaults. */
export function readResult<C extends Catalog, T extends RequestType<C>>(
  catalog: C,
  type: T,
  result: unknown,
): ReadAnswer<ReplyOutput<C, T>> {
  const definition = definitionOf(catalog, type)
  if (definition?.kind !== 'request') return mismatch(type)
  const parsed = definition.reply.safeParse(result)
  return parsed.success
    ? { ok: true, result: parsed.data as ReplyOutput<C, T> }
    : invalidAnswer(`Invalid result of ${type}`, parsed.error)
}
