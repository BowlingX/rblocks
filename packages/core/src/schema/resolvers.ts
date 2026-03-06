import type { z } from 'zod'

declare const resolverDataPhantom: unique symbol

export interface ResolverInput<
  TInputShape extends z.ZodRawShape = z.ZodRawShape,
  TData = unknown,
> {
  readonly name: string
  readonly inputShape: TInputShape
  readonly [resolverDataPhantom]?: TData
}

export function defineResolverInput<TData>() {
  return <TInputShape extends z.ZodRawShape>(config: {
    name: string
    input: TInputShape
  }): ResolverInput<TInputShape, TData> => ({
    name: config.name,
    inputShape: config.input,
  })
}

export interface AdapterContext {
  signal: AbortSignal
  concurrency?: number
  ctx?: unknown
}

export type ResolverAdapter = (
  inputs: Record<string, unknown>[],
  context: AdapterContext,
) => Promise<unknown[]>

export interface ResolverDefinition<
  TInputShape extends z.ZodRawShape = z.ZodRawShape,
  TData = unknown,
> extends ResolverInput<TInputShape, TData> {
  readonly concurrency?: number
  readonly adapter: ResolverAdapter
}

export async function mapWithConcurrency<T, R>(
  items: T[],
  fn: (item: T) => Promise<R>,
  concurrency: number,
): Promise<R[]> {
  if (concurrency >= items.length) return Promise.all(items.map(fn))

  const results = new Array<R>(items.length)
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

type InferInput<T extends z.ZodRawShape> = z.infer<z.ZodObject<T>>

export function defineResolver<
  TInputShape extends z.ZodRawShape,
  TData,
  TContext = void,
>(
  input: ResolverInput<TInputShape, TData>,
  config: {
    resolve: (input: InferInput<TInputShape>, ctx: TContext) => Promise<TData>
    concurrency?: number
  },
): ResolverDefinition<TInputShape, TData>
export function defineResolver<
  TInputShape extends z.ZodRawShape,
  TData,
  TContext = void,
>(
  input: ResolverInput<TInputShape, TData>,
  config: {
    load: (inputs: InferInput<TInputShape>[], ctx: TContext) => Promise<TData[]>
    concurrency?: number
  },
): ResolverDefinition<TInputShape, TData>
export function defineResolver<
  TInputShape extends z.ZodRawShape,
  TData,
  TContext = void,
>(
  input: ResolverInput<TInputShape, TData>,
  config: {
    resolve?: (input: InferInput<TInputShape>, ctx: TContext) => Promise<TData>
    load?: (
      inputs: InferInput<TInputShape>[],
      ctx: TContext,
    ) => Promise<TData[]>
    concurrency?: number
  },
): ResolverDefinition<TInputShape, TData> {
  const { load, resolve, concurrency: defaultConcurrency } = config

  const adapter: ResolverAdapter = load
    ? (inputs, context) =>
        load(inputs as InferInput<TInputShape>[], context.ctx as TContext)
    : (inputs, context) => {
        const resolveFn = resolve as NonNullable<typeof resolve>
        const limit = context.concurrency ?? defaultConcurrency ?? inputs.length
        return mapWithConcurrency(
          inputs,
          (input) =>
            resolveFn(
              input as InferInput<TInputShape>,
              context.ctx as TContext,
            ),
          limit,
        )
      }

  return {
    name: input.name,
    concurrency: defaultConcurrency,
    inputShape: input.inputShape,
    adapter,
  }
}
