import type { GrafastExecutionArgs } from 'postgraphile/grafast'

import {
  context,
  ROOT_CONTEXT,
  SpanStatusCode,
  trace,
  type Span,
} from '@opentelemetry/api'
import { logger } from '@rblocks/core/logger'
import {
  graphqlOperationAttributes,
  withSpan,
} from '@rblocks/core/observability'
import { getOperationAST, GraphQLError } from 'graphql'
import { randomUUID } from 'node:crypto'
import { isSafeError } from 'postgraphile/grafast'
import { defaultMaskError } from 'postgraphile/grafserv'

function recordResult(span: Span, result: object) {
  if (
    !('errors' in result) ||
    !Array.isArray(result.errors) ||
    result.errors.length === 0
  )
    return
  span.setAttribute('graphql.error.count', result.errors.length)
  span.setStatus({ code: SpanStatusCode.ERROR })
  for (const error of result.errors.slice(0, 10)) {
    if (error instanceof Error) span.recordException(error)
  }
}

function traceStream<T extends object, R, N>(
  stream: AsyncGenerator<T, R, N>,
  attributes: Record<string, string>,
): AsyncGenerator<T, R, N> {
  const subscription = trace.getActiveSpan()?.spanContext()
  const links = subscription ? [{ context: subscription }] : []
  return {
    [Symbol.asyncIterator]() {
      return this
    },
    async [Symbol.asyncDispose]() {
      await stream[Symbol.asyncDispose]()
    },
    next: async (...args) => {
      const result = await stream.next(...args)
      if (!result.done)
        await context.with(ROOT_CONTEXT, () =>
          withSpan(
            'graphql.subscription.next',
            attributes,
            (span) => recordResult(span, result.value),
            { links },
          ),
        )
      return result
    },
    return: (value) => stream.return(value),
    throw: (error: unknown) => stream.throw(error),
  }
}

function traceExecution<S extends object, T extends object, R, N>(
  run: () => S | AsyncGenerator<T, R, N> | Promise<S | AsyncGenerator<T, R, N>>,
  args: GrafastExecutionArgs,
): Promise<S | AsyncGenerator<T, R, N>> {
  const attributes = graphqlOperationAttributes(
    getOperationAST(args.document, args.operationName),
  )
  return withSpan('graphql.execute', attributes, async (span) => {
    const result = await run()
    if (Symbol.asyncIterator in result)
      return traceStream(result as AsyncGenerator<T, R, N>, attributes)
    recordResult(span, result)
    return result
  })
}

export const ObservabilityPlugin: GraphileConfig.Plugin = {
  name: 'ObservabilityPlugin',
  grafast: {
    middleware: {
      execute: (next, { args }) => traceExecution(next, args),
      subscribe: (next, { args }) => traceExecution(next, args),
    },
  },
}

export function maskInternalError(error: GraphQLError) {
  if (!error.originalError || error.originalError instanceof GraphQLError)
    return error
  if (isSafeError(error.originalError)) return defaultMaskError(error)
  const errorId = randomUUID()
  logger.error(
    { err: error.originalError, errorId, component: 'graphql' },
    'GraphQL execution failed',
  )
  return new GraphQLError(`An internal error occurred (id: '${errorId}')`, {
    nodes: error.nodes,
    source: error.source,
    positions: error.positions,
    path: error.path,
    originalError: error.originalError,
    extensions: { errorId },
  })
}
