import * as z from 'zod'

import { failureMessage } from '#utils/failure-message.js'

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

export async function mapWithConcurrency<T, R>(
  items: T[],
  fn: (item: T) => Promise<R>,
  concurrency: number,
): Promise<R[]> {
  if (concurrency >= items.length) return Promise.all(items.map((i) => fn(i)))

  const results = Array.from<R>({ length: items.length })
  let nextIndex = 0

  async function worker() {
    while (nextIndex < items.length) {
      const i = nextIndex++
      // oxlint-disable-next-line no-await-in-loop
      results[i] = await fn(items[i]!)
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker()),
  )
  return results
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

function withParsedInputs<TInput extends z.ZodType>(
  { name, inputSchema }: ResolverInput<TInput>,
  adapter: ResolverAdapter<z.infer<TInput>>,
): ResolverAdapter {
  return async (inputs, context) => {
    const parsed = await Promise.all(
      inputs.map((input) => inputSchema.safeParseAsync(input)),
    )
    const valid = parsed.flatMap((result) =>
      result.success ? [result.data] : [],
    )
    const resolved = valid.length > 0 ? await adapter(valid, context) : []
    let next = 0
    return parsed.map((result) =>
      result.success
        ? resolved[next++]
        : resolveError(
            `Invalid input for resolver "${name}":\n\n${z.prettifyError(result.error)}`,
          ),
    )
  }
}

export function defineResolver<
  TInput extends z.ZodType,
  TData,
  TContext = void,
>(
  input: ResolverInput<TInput, TData>,
  config: {
    resolve: (
      input: z.infer<TInput>,
      ctx: TContext,
      options: ResolveOptions,
    ) => Promise<TData>
    concurrency?: number
  },
): ResolverDefinition<TInput, TData>
export function defineResolver<
  TInput extends z.ZodType,
  TData,
  TContext = void,
>(
  input: ResolverInput<TInput, TData>,
  config: {
    load: (
      inputs: z.infer<TInput>[],
      ctx: TContext,
      options: ResolveOptions,
    ) => Promise<TData[]>
    concurrency?: number
  },
): ResolverDefinition<TInput, TData>
export function defineResolver<
  TInput extends z.ZodType,
  TData,
  TContext = void,
>(
  input: ResolverInput<TInput, TData>,
  config: {
    resolve?: (
      input: z.infer<TInput>,
      ctx: TContext,
      options: ResolveOptions,
    ) => Promise<TData>
    load?: (
      inputs: z.infer<TInput>[],
      ctx: TContext,
      options: ResolveOptions,
    ) => Promise<TData[]>
    concurrency?: number
  },
): ResolverDefinition<TInput, TData> {
  const { load, resolve, concurrency: defaultConcurrency } = config

  const adapter: ResolverAdapter<z.infer<TInput>> = load
    ? (inputs, { ctx, signal, refresh }) =>
        load(inputs, ctx as TContext, { signal, refresh })
    : (inputs, { ctx, signal, refresh, concurrency }) => {
        const resolveFn = resolve as NonNullable<typeof resolve>
        const limit = concurrency ?? defaultConcurrency ?? inputs.length
        return mapWithConcurrency(
          inputs,
          (item) =>
            resolveFn(item, ctx as TContext, {
              signal,
              refresh,
            }).catch((error: unknown) => resolveError(failureMessage(error))),
          limit,
        )
      }

  return {
    name: input.name,
    concurrency: defaultConcurrency,
    inputSchema: input.inputSchema,
    adapter: withParsedInputs(input, adapter),
  }
}
