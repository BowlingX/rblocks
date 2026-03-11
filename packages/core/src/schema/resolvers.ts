import type { z } from 'zod'

declare const resolverDataPhantom: unique symbol

export interface ResolverInput<
  TInput extends z.ZodTypeAny = z.ZodTypeAny,
  TData = unknown,
> {
  readonly name: string
  readonly inputSchema: TInput
  readonly [resolverDataPhantom]?: TData
}

export function defineResolverInput<TData>() {
  return <TInput extends z.ZodTypeAny>(config: {
    name: string
    input: TInput
  }): ResolverInput<TInput, TData> => ({
    name: config.name,
    inputSchema: config.input,
  })
}

export interface AdapterContext {
  signal: AbortSignal
  concurrency?: number
  ctx?: unknown
}

export type ResolverAdapter = (
  inputs: unknown[],
  context: AdapterContext,
) => Promise<unknown[]>

export interface ResolverDefinition<
  TInput extends z.ZodTypeAny = z.ZodTypeAny,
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
  if (concurrency >= items.length) return Promise.all(items.map(fn))

  const results = Array.from<R>({ length: items.length })
  let nextIndex = 0

  async function worker() {
    while (nextIndex < items.length) {
      const i = nextIndex++
      results[i] = await fn(items[i])
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker()),
  )
  return results
}

export function defineResolver<
  TInput extends z.ZodTypeAny,
  TData,
  TContext = void,
>(
  input: ResolverInput<TInput, TData>,
  config: {
    resolve: (input: z.infer<TInput>, ctx: TContext) => Promise<TData>
    concurrency?: number
  },
): ResolverDefinition<TInput, TData>
export function defineResolver<
  TInput extends z.ZodTypeAny,
  TData,
  TContext = void,
>(
  input: ResolverInput<TInput, TData>,
  config: {
    load: (inputs: z.infer<TInput>[], ctx: TContext) => Promise<TData[]>
    concurrency?: number
  },
): ResolverDefinition<TInput, TData>
export function defineResolver<
  TInput extends z.ZodTypeAny,
  TData,
  TContext = void,
>(
  input: ResolverInput<TInput, TData>,
  config: {
    resolve?: (input: z.infer<TInput>, ctx: TContext) => Promise<TData>
    load?: (inputs: z.infer<TInput>[], ctx: TContext) => Promise<TData[]>
    concurrency?: number
  },
): ResolverDefinition<TInput, TData> {
  const { load, resolve, concurrency: defaultConcurrency } = config

  const adapter: ResolverAdapter = load
    ? (inputs, context) =>
        load(inputs as z.infer<TInput>[], context.ctx as TContext)
    : (inputs, context) => {
        const resolveFn = resolve as NonNullable<typeof resolve>
        const limit = context.concurrency ?? defaultConcurrency ?? inputs.length
        return mapWithConcurrency(
          inputs,
          (input) =>
            resolveFn(input as z.infer<TInput>, context.ctx as TContext),
          limit,
        )
      }

  return {
    name: input.name,
    concurrency: defaultConcurrency,
    inputSchema: input.inputSchema,
    adapter,
  }
}
