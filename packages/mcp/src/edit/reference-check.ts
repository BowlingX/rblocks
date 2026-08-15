import { isDescriptorInScope } from '@rblocks/core/cms/external-data'
import {
  AUTHORED_ASSET_KEYS,
  assetMarker,
  linkMarker,
  withAuthoredAssetKeys,
} from '@rblocks/core/fields'
import { set } from 'es-toolkit/compat'

import type { ComponentDescriptor } from '../registry/project-schema.js'
import type { ReferenceFieldConstraint } from '../registry/reference-fields.js'
import type { EditOp } from './ops.js'
import type {
  ReferenceInsideWrite,
  ReferenceScan,
  ReferenceTarget,
} from './reference-targets.js'
import type { ResolvedAsset } from './resolve-assets.js'
import type { LinkTarget } from './resolve-links.js'

import { propBagOf } from './ops.js'
import { scanReferences } from './reference-targets.js'

export interface ReferenceResolutions {
  assets: Map<string, ResolvedAsset>
  links: Map<string, LinkTarget>
}

export interface ReferenceIds {
  assets: string[]
  links: string[]
}

const ACCEPTED_FORMS =
  'a reference field takes an id: `"<id>"`, `{ "id": "<id>" }` (plus any per-placement keys describe_component lists), or null to clear it'

function idOf(entry: unknown): string | null {
  if (typeof entry === 'string') return entry.trim() || null
  if (typeof entry !== 'object' || entry === null) return null
  const id = (entry as Record<string, unknown>)['id']
  return typeof id === 'string' && id.trim() ? id.trim() : null
}

function entriesOf(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [value]
}

function idsIn(value: unknown): string[] {
  if (value === null || value === undefined) return []
  return entriesOf(value).flatMap((entry) => {
    const id = idOf(entry)
    return id ? [id] : []
  })
}

/** The props the bag describes, so a union branch can be read the way core reads it. */
function propsFrom(bag: Record<string, unknown>): Record<string, unknown> {
  const props: Record<string, unknown> = {}
  for (const [path, value] of Object.entries(bag)) {
    set(props, path.split('.'), value)
  }
  return props
}

/**
 * Union options share the path they sit at, so one write can match two fields
 * of different kinds. Only the branch the value selects applies.
 */
function narrowToBranch(
  targets: ReferenceTarget[],
  props: Record<string, unknown>,
): { targets: ReferenceTarget[]; ambiguous: ReferenceTarget[][] } {
  const byPath = new Map<string, ReferenceTarget[]>()
  for (const target of targets) {
    byPath.set(target.path, [...(byPath.get(target.path) ?? []), target])
  }

  const resolved: ReferenceTarget[] = []
  const ambiguous: ReferenceTarget[][] = []

  for (const group of byPath.values()) {
    if (group.length === 1) {
      resolved.push(group[0]!)
      continue
    }
    const inScope = group.filter((target) =>
      isDescriptorInScope(props, {
        path: target.constraint.path.split('.'),
        scope: target.constraint.scope,
      }),
    )
    if (inScope.length === 1) resolved.push(inScope[0]!)
    else ambiguous.push(group)
  }
  return { targets: resolved, ambiguous }
}

interface BagScan extends ReferenceScan {
  ambiguous: ReferenceTarget[][]
}

function scanBag(
  bag: Record<string, unknown>,
  descriptor: ComponentDescriptor | undefined,
): BagScan {
  const scans = Object.keys(bag).map((path) =>
    scanReferences(descriptor, path, bag[path], (next) => {
      bag[path] = next
    }),
  )
  const narrowed = narrowToBranch(
    scans.flatMap((scan) => scan.targets),
    propsFrom(bag),
  )
  return {
    targets: narrowed.targets,
    ambiguous: narrowed.ambiguous,
    inside: scans.flatMap((scan) => scan.inside),
  }
}

/**
 * A set_props op names a node, not a type, and the document is not open yet, so
 * every component declaring that path is a candidate. Over-fetching costs a
 * lookup; the room decides which fields really apply.
 */
function opTargets(
  op: EditOp,
  components: ComponentDescriptor[],
): ReferenceTarget[] {
  const bag = propBagOf(op)
  if (!bag) return []
  const candidates =
    op.op === 'add_component'
      ? components.filter((component) => component.type === op.type)
      : components
  return candidates.flatMap((descriptor) => scanBag(bag, descriptor).targets)
}

/** The ids a batch names, so both lookups can run before the room opens. */
export function referenceIdsOf(
  ops: EditOp[],
  components: ComponentDescriptor[],
): ReferenceIds {
  const assets = new Set<string>()
  const links = new Set<string>()

  for (const target of ops.flatMap((op) => opTargets(op, components))) {
    const into = target.constraint.kind === 'asset' ? assets : links
    for (const id of idsIn(target.value)) into.add(id)
  }
  return { assets: [...assets], links: [...links] }
}

function builtReference(
  entry: unknown,
  id: string,
  constraint: ReferenceFieldConstraint,
  resolutions: ReferenceResolutions,
): { value?: unknown; problem?: string } {
  if (constraint.kind === 'asset') {
    const asset = resolutions.assets.get(id)
    if (!asset) {
      return {
        problem: `asset "${id}" is not in the library, or is not ready to be used yet — find_assets reports the state, and \`assetId\` is the id to write here`,
      }
    }
    // Authored keys pass through unvalidated: the field schema parses the
    // rewritten bag next and reports what is wrong with them.
    return {
      value: withAuthoredAssetKeys(
        assetMarker(id, asset.kind, {
          width: asset.width,
          height: asset.height,
          thumbhash: asset.thumbhash,
        }),
        entry,
      ),
    }
  }

  const link = resolutions.links.get(id)
  if (!link) {
    return {
      problem: `no page for row "${id}". find_documents reports the \`rowId\` to write here — the \`id\` inside a stored $link is the document's own id, which is not a row id`,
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
    ? `this field holds a list of ${kind} references — pass an array`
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

/**
 * Rewrites the prop from the resolved row: the snapshot it carries is what
 * renders, and nothing downstream re-reads the row it came from.
 */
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
  /** An unresolved id leaves the raw input in place, so a schema check would describe what was never going to be stored. */
  unresolved: boolean
}

function ambiguousMessage(group: ReferenceTarget[]): string {
  const kinds = [...new Set(group.map((target) => target.constraint.kind))]
  return `"${group[0]!.path}" is ${kinds.join(' or ')} depending on which branch of the union this value takes, and the write does not say which. Send the whole prop, including the field that selects the branch.`
}

function insideMessage(write: ReferenceInsideWrite): string {
  const what = write.constraint.kind === 'asset' ? 'an asset' : 'a page link'
  const authored =
    write.constraint.kind === 'asset'
      ? ` Only ${AUTHORED_ASSET_KEYS.map((key) => `\`${key}\``).join(', ')} may be set inside one; the rest come from the library row.`
      : ''
  return `"${write.path}" addresses a field inside ${what} reference, which builds half of one. Write the whole prop instead: \`{"${write.referencePath}": "<id>"}\`.${authored}`
}

export function referenceProblems(
  bag: Record<string, unknown>,
  descriptor: ComponentDescriptor | undefined,
  resolutions: ReferenceResolutions,
): ReferenceOutcome {
  const scan = scanBag(bag, descriptor)
  const outcome: ReferenceOutcome = {
    messages: [
      ...scan.inside.map((write) => insideMessage(write)),
      ...scan.ambiguous.map((group) => ambiguousMessage(group)),
    ],
    unresolved: scan.ambiguous.length > 0,
  }

  for (const target of scan.targets) {
    for (const message of applyReferenceResolution(target, resolutions)) {
      outcome.messages.push(`"${target.path}": ${message}`)
      outcome.unresolved = true
    }
  }
  return outcome
}
