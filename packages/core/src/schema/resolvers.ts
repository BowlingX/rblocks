import type * as z from 'zod'

declare const resolverDataPhantom: unique symbol

export interface ResolverInput<
  TInput extends z.ZodType = z.ZodType,
  TData = unknown,
> {
  readonly name: string
  readonly inputSchema: TInput
  readonly [resolverDataPhantom]?: TData
}

export function defineResolverInput<TData>() {
  return <TInput extends z.ZodType>(config: {
    name: string
    input: TInput
  }): ResolverInput<TInput, TData> => ({
    name: config.name,
    inputSchema: config.input,
  })
}

export interface AdapterContext {
  signal: AbortSignal
  /** Set for an explicit refresh; a resolver that caches should bypass it. */
  refresh?: boolean
  concurrency?: number
  ctx?: unknown
}

/** A `signal` that aborts on request timeout, and whether this is an explicit `refresh`. */
export type ResolveOptions = Pick<AdapterContext, 'signal' | 'refresh'>

export type ResolverAdapter<TInput = unknown> = (
  inputs: TInput[],
  context: AdapterContext,
) => Promise<unknown[]>

export interface ResolverDefinition<
  TInput extends z.ZodType = z.ZodType,
  TData = unknown,
> extends ResolverInput<TInput, TData> {
  readonly concurrency?: number
  readonly adapter: ResolverAdapter
}

const RESOLVE_ERROR = '$resolveError'

/** Returned in place of one input's data to fail only that input. */
export function resolveError(message: string) {
  return { [RESOLVE_ERROR]: message }
}

/** The message of a `resolveError` result, or undefined for data. */
export function resolveErrorOf(value: unknown) {
  return value != null && typeof value === 'object' && RESOLVE_ERROR in value
    ? String((value as Record<string, unknown>)[RESOLVE_ERROR])
    : undefined
}
