import * as z from 'zod'

import type { LookupMode, LookupOption, LookupResolver } from '#schema'

export const LOOKUP_QUERY_MAX = 200
export const LOOKUP_LIMIT_MAX = 50
/** Most values one resolve request may name. */
export const LOOKUP_RESOLVE_MAX = 100

export const LookupRequestSchema = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('search'),
    lookup: z.string().min(1),
    query: z.string().max(LOOKUP_QUERY_MAX),
    limit: z.number().int().min(1).max(LOOKUP_LIMIT_MAX).default(20),
  }),
  z.object({
    op: z.literal('resolve'),
    lookup: z.string().min(1),
    values: z.array(z.unknown()).min(1).max(LOOKUP_RESOLVE_MAX),
  }),
])

/** Validates options whose values match the contract's `value` schema. */
export function lookupOptionSchema<T extends z.ZodType>(value: T) {
  return z.object({
    value,
    label: z.string(),
    description: z.string().optional(),
    image: z.string().optional(),
    parent: value.optional(),
    selectable: z.boolean().optional(),
  })
}

export type LookupRequest = z.input<typeof LookupRequestSchema>

export interface LookupResponse {
  options: LookupOption[]
  /** True when `options` holds every option of the lookup. */
  complete: boolean
}

/** Runs a lookup request: in process on the server, over HTTP in the editor. */
export type LookupTransport = (
  request: LookupRequest,
  signal: AbortSignal,
) => Promise<LookupResponse>

export type LookupRegistry = ReadonlyMap<string, LookupResolver>

/** A lookup bound to a transport, typed by the value it stores. */
export interface LookupHandle<V = unknown> {
  readonly mode: LookupMode
  /** Search lookups answer with at most `limit` options, the transport's default without one; list and tree lookups with every match. */
  search(
    query: string,
    signal: AbortSignal,
    limit?: number,
  ): Promise<readonly LookupOption<V>[]>
  resolve(values: V[], signal: AbortSignal): Promise<readonly LookupOption<V>[]>
}

export class LookupError extends Error {
  constructor(
    message: string,
    readonly status: number,
    options?: ErrorOptions,
  ) {
    super(message, options)
    this.name = 'LookupError'
  }
}
