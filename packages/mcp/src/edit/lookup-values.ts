import type { LookupOption } from '@rblocks/core/schema'

import {
  LOOKUP_RESOLVE_MAX,
  lookupValueKey,
  type LookupTransport,
} from '@rblocks/core/cms/lookups'
import { failureMessage } from '@rblocks/core/internal/utils/failure-message.js'
import { mapWithConcurrency } from '@rblocks/core/schema'
import { chunk } from 'es-toolkit'

import type { ComponentDescriptor } from '#registry/project-schema.js'

import type { EditOp } from './ops.js'

import { lookupTargets } from './lookup-check.js'
import { RESOLVE_CONCURRENCY } from './ops.js'
import { type Candidate, opTargets } from './reference-ids.js'
import { entriesOf } from './reference-targets.js'

export const LOOKUP_TIMEOUT_MS = 10_000

/** The options each lookup knows among the written values, by value key; the reason when it could not be asked. */
export type LookupResolutions = Map<string, Map<string, LookupOption> | string>

function writtenLookups(
  ops: EditOp[],
  components: ComponentDescriptor[],
  documentTypes: Candidate[],
) {
  const written = new Map<string, Map<string, unknown>>()
  for (const op of ops) {
    for (const target of opTargets(
      op,
      components,
      documentTypes,
      lookupTargets,
    )) {
      const values = written.get(target.constraint.lookup) ?? new Map()
      for (const value of entriesOf(target.value)) {
        if (value != null) values.set(lookupValueKey(value), value)
      }
      written.set(target.constraint.lookup, values)
    }
  }
  return written
}

async function resolvePart(
  transport: LookupTransport | undefined,
  lookup: string,
  values: unknown[],
  signal: AbortSignal,
) {
  if (!transport) throw new Error('this server has no lookups configured')
  const response = await transport({ op: 'resolve', lookup, values }, signal)
  return response.options
}

/**
 * Resolves every lookup value a batch writes before the room opens, in parts the endpoint
 * accepts. `set_props` targets are speculative, so only a target that uses a failed lookup reports it.
 */
export async function fetchLookupResolutions(
  transport: LookupTransport | undefined,
  ops: EditOp[],
  components: ComponentDescriptor[],
  documentTypes: Candidate[],
) {
  const resolutions: LookupResolutions = new Map()
  const signal = AbortSignal.timeout(LOOKUP_TIMEOUT_MS)
  const parts = [...writtenLookups(ops, components, documentTypes)].flatMap(
    ([lookup, values]) =>
      chunk([...values.values()], LOOKUP_RESOLVE_MAX).map((part) => ({
        lookup,
        part,
      })),
  )
  await mapWithConcurrency(
    parts,
    async ({ lookup, part }) => {
      try {
        const options = await resolvePart(transport, lookup, part, signal)
        const known = resolutions.get(lookup) ?? new Map()
        if (typeof known === 'string') return
        for (const option of options) {
          known.set(lookupValueKey(option.value), option)
        }
        resolutions.set(lookup, known)
      } catch (error) {
        resolutions.set(lookup, failureMessage(error))
      }
    },
    RESOLVE_CONCURRENCY,
  )
  return resolutions
}
