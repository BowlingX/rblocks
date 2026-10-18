import * as z from 'zod'

import type { LookupResolver } from '#schema'

import { captureInput, withSpan } from '#observability'

import {
  LookupError,
  lookupOptionSchema,
  type LookupRegistry,
  LookupRequestSchema,
  type LookupTransport,
} from './types.js'

type ParsedRequest = z.output<typeof LookupRequestSchema>

function prepare(resolver: LookupResolver) {
  const { value } = resolver.contract
  return {
    resolver,
    values: z.array(value),
    options: z.array(lookupOptionSchema(value)),
  }
}

type PreparedLookup = ReturnType<typeof prepare>

function parsed<T>(
  result: z.ZodSafeParseResult<T>,
  status = 400,
  message?: string,
) {
  if (!result.success) {
    throw new LookupError(message ?? z.prettifyError(result.error), status, {
      cause: result.error,
    })
  }
  return result.data
}

async function run(
  { resolver, values }: PreparedLookup,
  request: ParsedRequest,
  signal: AbortSignal,
) {
  try {
    return request.op === 'search'
      ? await resolver.search(request.query, { signal, limit: request.limit })
      : await resolver.resolve(parsed(values.safeParse(request.values)), {
          signal,
        })
  } catch (error) {
    if (signal.aborted || error instanceof LookupError) throw error
    throw new LookupError(`Lookup "${resolver.contract.name}" failed.`, 502, {
      cause: error,
    })
  }
}

/** Runs lookups in process: validates the request, the values against the contract and the resolver's output. */
export function createLocalLookupTransport(
  registry: LookupRegistry,
): LookupTransport {
  const prepared = new Map(
    [...registry].map(([name, resolver]) => [name, prepare(resolver)]),
  )
  return async (body, signal) => {
    const request = parsed(LookupRequestSchema.safeParse(body))
    const lookup = prepared.get(request.lookup)
    if (!lookup) {
      throw new LookupError(`Unknown lookup "${request.lookup}".`, 404)
    }
    return await withSpan(
      'rblocks.lookup',
      {
        'rblocks.resolver.name': request.lookup,
        'rblocks.lookup.operation': request.op,
      },
      async (span) => {
        captureInput(span, 'rblocks.lookup.input', request)
        const result = await run(lookup, request, signal)
        const options = parsed(
          lookup.options.safeParse(result),
          502,
          `Lookup "${request.lookup}" returned options that do not match its contract.`,
        )
        const complete =
          request.op === 'search' &&
          lookup.resolver.contract.mode !== 'search' &&
          !request.query.trim()
        return { options, complete }
      },
    )
  }
}
