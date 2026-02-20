import type { z } from 'zod'

export interface ResolverContext {
  signal: AbortSignal
  concurrency?: number
}

export type ResolverAdapter = (
  inputs: Record<string, unknown>[],
  context: ResolverContext,
) => Promise<unknown[]>

export interface ResolverDefinition<
  TInputShape extends z.ZodRawShape = z.ZodRawShape,
  TData = unknown,
> {
  readonly name: string
  readonly concurrency?: number
  readonly inputShape: TInputShape
  readonly adapter: ResolverAdapter
  readonly resolve?: (
    input: z.infer<z.ZodObject<TInputShape>>,
    context: ResolverContext,
  ) => Promise<TData>
  readonly load?: (
    inputs: z.infer<z.ZodObject<TInputShape>>[],
    context: ResolverContext,
  ) => Promise<TData[]>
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

interface DefineResolverBase<TInputShape extends z.ZodRawShape> {
  name: string
  input: TInputShape
  concurrency?: number
}

export function defineResolver<TInputShape extends z.ZodRawShape, TData>(
  config: DefineResolverBase<TInputShape> & {
    resolve: (
      input: InferInput<TInputShape>,
      context: ResolverContext,
    ) => Promise<TData>
  },
): ResolverDefinition<TInputShape, TData>
export function defineResolver<TInputShape extends z.ZodRawShape, TData>(
  config: DefineResolverBase<TInputShape> & {
    load: (
      inputs: InferInput<TInputShape>[],
      context: ResolverContext,
    ) => Promise<TData[]>
  },
): ResolverDefinition<TInputShape, TData>
export function defineResolver<TInputShape extends z.ZodRawShape, TData>(
  config: DefineResolverBase<TInputShape> & {
    resolve?: (
      input: InferInput<TInputShape>,
      context: ResolverContext,
    ) => Promise<TData>
    load?: (
      inputs: InferInput<TInputShape>[],
      context: ResolverContext,
    ) => Promise<TData[]>
  },
): ResolverDefinition<TInputShape, TData> {
  const { load, resolve, concurrency: defaultConcurrency } = config

  const adapter: ResolverAdapter = load
    ? (inputs, context) => load(inputs as InferInput<TInputShape>[], context)
    : (inputs, context) => {
        const resolveFn = resolve as NonNullable<typeof resolve>
        const limit = context.concurrency ?? defaultConcurrency ?? inputs.length
        return mapWithConcurrency(
          inputs,
          (input) => resolveFn(input as InferInput<TInputShape>, context),
          limit,
        )
      }

  return {
    name: config.name,
    concurrency: defaultConcurrency,
    inputShape: config.input,
    adapter,
    resolve: config.resolve,
    load: config.load,
  }
}
