import type { LookupOption } from '@rblocks/core/schema'

import {
  LOOKUP_RESOLVE_MAX,
  lookupValueKey,
  type LookupTransport,
} from '@rblocks/core/cms/lookups'
import { chunk } from 'es-toolkit'

import type { ComponentDescriptor } from '#registry/project-schema.js'

import type { EditOp, OpProblem } from './ops.js'

import { lookupTargets } from './lookup-check.js'
import { type Candidate, opTargets } from './reference-ids.js'
import { entriesOf } from './reference-targets.js'

export const LOOKUP_TIMEOUT_MS = 10_000

/** The options each lookup knows among the written values, by value key. */
export type LookupResolutions = Map<string, Map<string, LookupOption>>

interface WrittenLookup {
  values: Map<string, unknown>
  firstOp: { index: number; op: string }
}

function writtenLookups(
  ops: EditOp[],
  components: ComponentDescriptor[],
  documentTypes: Candidate[],
) {
  const written = new Map<string, WrittenLookup>()
  ops.forEach((op, index) => {
    for (const target of opTargets(
      op,
      components,
      documentTypes,
      lookupTargets,
    )) {
      const entry = written.get(target.constraint.lookup) ?? {
        values: new Map(),
        firstOp: { index, op: op.op },
      }
      for (const value of entriesOf(target.value)) {
        if (value != null) entry.values.set(lookupValueKey(value), value)
      }
      written.set(target.constraint.lookup, entry)
    }
  })
  return written
}

async function resolveWritten(
  transport: LookupTransport | undefined,
  lookup: string,
  values: unknown[],
  signal: AbortSignal,
) {
  if (!transport) throw new Error('this server has no lookups configured')
  const responses = await Promise.all(
    chunk(values, LOOKUP_RESOLVE_MAX).map((part) =>
      transport({ op: 'resolve', lookup, values: part }, signal),
    ),
  )
  return new Map(
    responses.flatMap((response) =>
      response.options.map((option) => [lookupValueKey(option.value), option]),
    ),
  )
}

/** Resolves every lookup value a batch writes, one request per lookup, before the room opens. */
export async function fetchLookupResolutions(
  transport: LookupTransport | undefined,
  ops: EditOp[],
  components: ComponentDescriptor[],
  documentTypes: Candidate[],
) {
  const resolutions: LookupResolutions = new Map()
  const problems: OpProblem[] = []
  const signal = AbortSignal.timeout(LOOKUP_TIMEOUT_MS)
  const written = [...writtenLookups(ops, components, documentTypes)].filter(
    ([, entry]) => entry.values.size > 0,
  )
  await Promise.all(
    written.map(async ([lookup, { values, firstOp }]) => {
      try {
        resolutions.set(
          lookup,
          await resolveWritten(transport, lookup, [...values.values()], signal),
        )
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error)
        problems.push({
          ...firstOp,
          message: `lookup "${lookup}" could not check the written values: ${reason}`,
        })
      }
    }),
  )
  return { resolutions, problems }
}
