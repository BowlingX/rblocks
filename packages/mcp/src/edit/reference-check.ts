import {
  acceptsDocumentType,
  AUTHORED_ASSET_KEYS,
  assetMarker,
  itemReference,
  linkMarker,
  withAuthoredAssetKeys,
} from '@rblocks/core/fields'

import type { FieldConstraints } from '#registry/field-constraints.js'
import type { ReferenceFieldConstraint } from '#registry/reference-fields.js'

import type { FieldResolutions } from './field-resolutions.js'
import type {
  ReferenceInsideWrite,
  ReferenceTarget,
} from './reference-targets.js'

import { entriesOf, idOf, scanBag } from './reference-targets.js'
import { unknownPageRowMessage } from './resolve-links.js'

export type ReferenceResolutions = Omit<FieldResolutions, 'lookups'>

const ACCEPTED_FORMS =
  'a reference field takes an id: `"<id>"`, `{ "id": "<id>" }` (plus any per-placement keys the schema lists under `AssetReference`), or null to clear it'

function builtItemReference(
  id: string,
  collection: string,
  resolutions: ReferenceResolutions,
) {
  if (resolutions.items.get(collection)?.has(id)) {
    return { value: itemReference(collection, id) }
  }
  return {
    problem: `no item "${id}" in collection "${collection}". find_collection_items {"collection":"${collection}"} lists its ids`,
  }
}

function builtReference(
  entry: unknown,
  id: string,
  constraint: ReferenceFieldConstraint,
  resolutions: ReferenceResolutions,
): { value?: unknown; problem?: string } {
  if (constraint.kind === 'item') {
    return builtItemReference(id, constraint.collection ?? '', resolutions)
  }
  if (constraint.kind === 'asset') {
    const asset = resolutions.assets.get(id)
    if (!asset) {
      return {
        problem: `asset "${id}" is not in the library, or is not ready yet. find_assets reports the state; write the \`assetId\` it reports`,
      }
    }
    // Authored keys pass through unvalidated: the field schema parses the rewritten bag next.
    return {
      value: withAuthoredAssetKeys(assetMarker(id, asset.kind), entry),
    }
  }

  const link = resolutions.links.get(id)
  if (!link) {
    return {
      problem: unknownPageRowMessage(id),
    }
  }
  if (!acceptsDocumentType(constraint, link.documentType)) {
    const types = (constraint.documentTypes ?? []).map((type) => `"${type}"`)
    return {
      problem: `page "${id}" is of type "${link.documentType ?? 'none'}"; this field links only ${types.join(', ')} pages. find_documents with \`type\` lists them`,
    }
  }
  return { value: linkMarker(link.documentId, link.slugPath) }
}

function shapeProblem(
  value: unknown,
  constraint: ReferenceFieldConstraint,
): string | null {
  const kind = constraint.kind
  if (Array.isArray(value) === constraint.multiple) return null
  return constraint.multiple
    ? `this field holds a list of ${kind} references; pass an array`
    : `this field holds one ${kind} reference, not a list`
}

function buildEntries(
  value: unknown,
  constraint: ReferenceFieldConstraint,
  resolutions: ReferenceResolutions,
): { built: unknown[]; problems: string[] } {
  const built: unknown[] = []
  const problems: string[] = []

  for (const entry of entriesOf(value)) {
    const id = idOf(entry)
    if (!id) {
      problems.push(ACCEPTED_FORMS)
      continue
    }
    const outcome = builtReference(entry, id, constraint, resolutions)
    if (outcome.problem) problems.push(outcome.problem)
    else built.push(outcome.value)
  }
  return { built, problems }
}

/** The snapshot the prop carries is what renders; nothing downstream re-reads the row it came from. */
function applyReferenceResolution(
  target: ReferenceTarget,
  resolutions: ReferenceResolutions,
): string[] {
  const { constraint, value } = target

  if (value === undefined) return []
  if (value === null) {
    target.replace(constraint.multiple ? [] : null)
    return []
  }
  const shape = shapeProblem(value, constraint)
  if (shape) return [shape]

  const { built, problems } = buildEntries(value, constraint, resolutions)
  if (problems.length > 0) return problems
  target.replace(constraint.multiple ? built : built[0])
  return []
}

export interface ReferenceOutcome {
  messages: string[]
  /** Paths left holding raw input, so a schema check there would describe what is never stored. */
  refused: string[]
}

function ambiguousMessage(group: ReferenceTarget[]): string {
  const kinds = [...new Set(group.map((target) => target.constraint.kind))]
  return `"${group[0]!.path}" is ${kinds.join(' or ')} depending on which branch of the union this value takes, and the write does not say which. Send the whole prop, including the field that selects the branch.`
}

const REFERENCE_NOUNS: Record<ReferenceFieldConstraint['kind'], string> = {
  asset: 'an asset',
  link: 'a page link',
  item: 'an item',
}

function insideMessage(write: ReferenceInsideWrite): string {
  const what = REFERENCE_NOUNS[write.constraint.kind]
  const authored =
    write.constraint.kind === 'asset'
      ? ` Only ${AUTHORED_ASSET_KEYS.map((key) => `\`${key}\``).join(', ')} may be set inside one; the rest come from the library row.`
      : ''
  return `"${write.path}" addresses a field inside ${what} reference, which builds half of one. Write the whole prop instead: \`{"${write.referencePath}": "<id>"}\`.${authored}`
}

export function referenceProblems(
  bag: Record<string, unknown>,
  descriptor: Pick<FieldConstraints, 'references'> | undefined,
  resolutions: ReferenceResolutions,
  props?: Record<string, unknown>,
): ReferenceOutcome {
  const scan = scanBag(bag, descriptor, props)
  const outcome: ReferenceOutcome = {
    messages: [
      ...scan.inside.map((write) => insideMessage(write)),
      ...scan.ambiguous.map((group) => ambiguousMessage(group)),
    ],
    refused: [
      ...scan.inside.map((write) => write.path),
      ...scan.ambiguous.map((group) => group[0]!.path),
    ],
  }

  for (const target of scan.targets) {
    const messages = applyReferenceResolution(target, resolutions)
    for (const message of messages) {
      outcome.messages.push(`"${target.path}": ${message}`)
    }
    if (messages.length > 0) outcome.refused.push(target.path)
  }
  return outcome
}
