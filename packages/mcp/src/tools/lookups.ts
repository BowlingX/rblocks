import type { LookupOption } from '@rblocks/core/schema'

import {
  LookupError,
  LOOKUP_LIMIT_MAX,
  LOOKUP_QUERY_MAX,
  LOOKUP_RESOLVE_MAX,
  lookupOptionSchema,
  lookupValueKey,
  type LookupTransport,
} from '@rblocks/core/cms/lookups'
import * as z from 'zod'

import type { FieldConstraints } from '#registry/field-constraints.js'

import { indented, issueLines } from '#edit/issue-lines.js'
import { LOOKUP_TIMEOUT_MS } from '#edit/lookup-values.js'

import type { ToolServer } from './guard.js'

import { jsonResult, ToolError } from './result.js'

const OutputSchema = z.object({
  options: z
    .array(lookupOptionSchema(z.unknown()).omit({ image: true }))
    .describe(
      'Tree options name their `parent`; never write one with `selectable: false`.',
    ),
  complete: z
    .boolean()
    .describe('True when `options` holds every option of the lookup.'),
  missing: z
    .array(z.unknown())
    .optional()
    .describe('Requested `values` the lookup does not know.'),
})

export const SEARCH_LOOKUP_DESCRIPTION = [
  'Find valid values for a lookup prop (the `lookups` entries of',
  'describe_component and list_document_types). Pass `query` to search, or',
  'omit it on a `list` or `tree` lookup to get every option; pass `values`',
  'instead to label values already stored. Write an option `value` exactly as',
  'returned; edits refuse values the lookup does not know.',
].join(' ')

/** The tool input naming every lookup the descriptors use; null without any. */
export function searchLookupInput(
  descriptors: readonly Pick<FieldConstraints, 'lookups'>[],
) {
  const [first, ...rest] = new Set(
    descriptors.flatMap((descriptor) =>
      (descriptor.lookups ?? []).map((field) => field.lookup),
    ),
  )
  if (first === undefined) return null
  return z
    .strictObject({
      lookup: z.enum([first, ...rest]).describe('Name from a `lookups` entry.'),
      query: z
        .string()
        .max(LOOKUP_QUERY_MAX)
        .optional()
        .describe('Text to search for.'),
      values: z
        .array(z.unknown())
        .min(1)
        .max(LOOKUP_RESOLVE_MAX)
        .optional()
        .describe('Stored values to label instead of searching.'),
      limit: z
        .number()
        .int()
        .min(1)
        .max(LOOKUP_LIMIT_MAX)
        .optional()
        .describe('Most options a `search` lookup returns. Defaults to 20.'),
    })
    .refine(
      (input) => input.query === undefined || input.values === undefined,
      {
        message: 'Pass `query` or `values`, not both.',
      },
    )
}

type SearchLookupSchema = NonNullable<ReturnType<typeof searchLookupInput>>

function toolOption({ image: _image, ...option }: LookupOption) {
  return option
}

type SearchLookupInput = z.infer<SearchLookupSchema>

function refusal(error: unknown, input: SearchLookupInput) {
  if (!(error instanceof LookupError) || error.status >= 500) return error
  const what = input.values ? '`values`' : 'the search'
  const reasons =
    error.cause instanceof z.ZodError
      ? issueLines(error.cause.issues, input.values ? ['values'] : [])
      : [error.message]
  return new ToolError(
    `Lookup "${input.lookup}" refused ${what}:\n${indented(reasons)}`,
  )
}

export async function searchLookup(
  transport: LookupTransport,
  input: SearchLookupInput,
  signal: AbortSignal,
) {
  const response = await transport(
    input.values
      ? { op: 'resolve', lookup: input.lookup, values: input.values }
      : {
          op: 'search',
          lookup: input.lookup,
          query: input.query ?? '',
          limit: input.limit,
        },
    signal,
  ).catch((error: unknown) => {
    throw refusal(error, input)
  })
  const options = response.options.map((option) => toolOption(option))
  const known = new Set(response.options.map((o) => lookupValueKey(o.value)))
  const missing = (input.values ?? []).filter(
    (value) => !known.has(lookupValueKey(value)),
  )
  return {
    options,
    complete: response.complete,
    ...(missing.length > 0 ? { missing } : {}),
  }
}

export function registerLookupTool(
  server: ToolServer,
  transport: LookupTransport,
  inputSchema: SearchLookupSchema,
) {
  server.registerTool(
    'search_lookup',
    {
      title: 'Search lookup',
      description: SEARCH_LOOKUP_DESCRIPTION,
      inputSchema,
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async (input, ctx) =>
      jsonResult(
        await searchLookup(
          transport,
          input,
          AbortSignal.any([
            ctx.mcpReq.signal,
            AbortSignal.timeout(LOOKUP_TIMEOUT_MS),
          ]),
        ),
      ),
  )
}
