import type { z } from 'zod'

export interface ResolverContext<TServices = unknown> {
  signal: AbortSignal
  concurrency?: number
  services: TServices
}

export type ResolverAdapter = (
  inputs: Record<string, unknown>[],
  context: ResolverContext,
) => Promise<unknown[]>

export interface ResolverDefinition<
  TInputShape extends z.ZodRawShape = z.ZodRawShape,
  TData = unknown,
  TServices = unknown,
> {
  readonly name: string
  readonly concurrency?: number
  readonly inputShape: TInputShape
  readonly adapter: ResolverAdapter
  readonly resolve?: (
    input: z.infer<z.ZodObject<TInputShape>>,
    context: ResolverContext<TServices>,
  ) => Promise<TData>
  readonly load?: (
    inputs: z.infer<z.ZodObject<TInputShape>>[],
    context: ResolverContext<TServices>,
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

export function defineResolver<
  TInputShape extends z.ZodRawShape,
  TData,
  TServices = unknown,
>(
  config: DefineResolverBase<TInputShape> & {
    resolve: (
      input: InferInput<TInputShape>,
      context: ResolverContext<TServices>,
    ) => Promise<TData>
  },
): ResolverDefinition<TInputShape, TData, TServices>
export function defineResolver<
  TInputShape extends z.ZodRawShape,
  TData,
  TServices = unknown,
>(
  config: DefineResolverBase<TInputShape> & {
    load: (
      inputs: InferInput<TInputShape>[],
      context: ResolverContext<TServices>,
    ) => Promise<TData[]>
  },
): ResolverDefinition<TInputShape, TData, TServices>
export function defineResolver<
  TInputShape extends z.ZodRawShape,
  TData,
  TServices = unknown,
>(
  config: DefineResolverBase<TInputShape> & {
    resolve?: (
      input: InferInput<TInputShape>,
      context: ResolverContext<TServices>,
    ) => Promise<TData>
    load?: (
      inputs: InferInput<TInputShape>[],
      context: ResolverContext<TServices>,
    ) => Promise<TData[]>
  },
): ResolverDefinition<TInputShape, TData, TServices> {
  const { load, resolve, concurrency: defaultConcurrency } = config

  const adapter: ResolverAdapter = load
    ? (inputs, context) =>
        load(
          inputs as InferInput<TInputShape>[],
          context as ResolverContext<TServices>,
        )
    : (inputs, context) => {
        const resolveFn = resolve as NonNullable<typeof resolve>
        const typedContext = context as ResolverContext<TServices>
        const limit = context.concurrency ?? defaultConcurrency ?? inputs.length
        return mapWithConcurrency(
          inputs,
          (input) => resolveFn(input as InferInput<TInputShape>, typedContext),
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
