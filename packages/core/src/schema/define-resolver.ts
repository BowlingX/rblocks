import * as z from 'zod'

import { captureInput, traceEvent, withSpan } from '#observability'
import { failureMessage } from '#utils/failure-message.js'

import type {
  ResolveOptions,
  ResolverAdapter,
  ResolverDefinition,
  ResolverInput,
} from './resolvers.js'

import { resolveError } from './resolvers.js'

export async function mapWithConcurrency<T, R>(
  items: T[],
  fn: (item: T) => Promise<R>,
  concurrency: number,
): Promise<R[]> {
  if (concurrency >= items.length) return Promise.all(items.map((i) => fn(i)))

  const results = Array.from<R>({ length: items.length })
  let nextIndex = 0

  async function worker(): Promise<void> {
    const i = nextIndex++
    if (i >= items.length) return
    results[i] = await fn(items[i]!)
    return worker()
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker()),
  )
  return results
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
    if (valid.length !== parsed.length)
      traceEvent('resolver.validation_failed', {
        'rblocks.resolver.name': name,
        'rblocks.resolver.invalid_count': parsed.length - valid.length,
      })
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
    traceInput?: (input: z.infer<TInput>) => unknown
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
    traceInput?: (input: z.infer<TInput>) => unknown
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
    traceInput?: (input: z.infer<TInput>) => unknown
  },
): ResolverDefinition<TInput, TData> {
  const { load, resolve, traceInput, concurrency: defaultConcurrency } = config

  const adapter: ResolverAdapter<z.infer<TInput>> = load
    ? (inputs, { ctx, signal, refresh }) =>
        withSpan(
          'rblocks.resolver.load',
          {
            'rblocks.resolver.name': input.name,
            'rblocks.resolver.input_count': inputs.length,
          },
          (span) => {
            captureInput(
              span,
              'rblocks.resolver.validated_inputs',
              inputs,
              traceInput
                ? (values) => values.map((value) => traceInput(value))
                : undefined,
            )
            return load(inputs, ctx as TContext, { signal, refresh })
          },
        )
    : (inputs, { ctx, signal, refresh, concurrency }) => {
        const resolveFn = resolve as NonNullable<typeof resolve>
        const limit = concurrency ?? defaultConcurrency ?? inputs.length
        return mapWithConcurrency(
          inputs,
          (item) =>
            withSpan(
              'rblocks.resolver.resolve',
              { 'rblocks.resolver.name': input.name },
              (span) => {
                captureInput(
                  span,
                  'rblocks.resolver.validated_input',
                  item,
                  traceInput,
                )
                return resolveFn(item, ctx as TContext, { signal, refresh })
              },
            ).catch((error: unknown) => resolveError(failureMessage(error))),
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
