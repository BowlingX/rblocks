import type { RJSFSchema } from '@rjsf/utils'

import type { UnionBranchInfo } from '#ui/form/json-form/validator/zod-rjsf-validator.js'

import { isIndexSegment } from '#utils/index-segment.js'

/**
 * Converts an RJSF property path (e.g., ".foo.bar" or ".foo['bar-baz']")
 * to a field ID (e.g., "root_foo_bar" or "root_foo_bar-baz")
 */
export function propertyToFieldId(
  property: string | undefined,
  idPrefix: string,
) {
  return [idPrefix, ...parsePropertyPath(property)].join('_')
}

/**
 * Parses a property path into segments
 */
function parsePropertyPath(property: string | undefined) {
  if (!property) return []

  const path = property.startsWith('.') ? property.slice(1) : property

  // Convert bracket notation to dot notation, then split
  const normalized = path.replaceAll(/\[['"]?([^'"[\]]+)['"]?\]/gu, '.$1')
  return normalized.split('.').filter(Boolean)
}

type Defs = Record<string, RJSFSchema>

function resolveRef(schema: RJSFSchema | undefined, defs: Defs) {
  if (!schema?.$ref || typeof schema.$ref !== 'string') return schema
  const key = schema.$ref.replace('#/$defs/', '')
  const target = defs[key]
  if (!target) return schema
  return { ...target, ...schema, $ref: undefined as unknown as string }
}

function findInBranches(
  branches: RJSFSchema[] | undefined,
  segment: string,
  defs: Defs,
) {
  if (!branches) return
  for (const raw of branches) {
    const resolved = resolveRef(raw as RJSFSchema, defs)
    const properties = resolved?.properties as
      | Record<string, RJSFSchema>
      | undefined
    if (properties?.[segment]) return properties[segment]
  }
}

function findInDependencies(
  dependencies: Record<string, RJSFSchema> | undefined,
  segment: string,
  defs: Defs,
) {
  if (!dependencies) return
  for (const dep of Object.values(dependencies)) {
    const found = findInBranches(
      dep.oneOf as RJSFSchema[] | undefined,
      segment,
      defs,
    )
    if (found) return found
  }
}

function pickActiveBranch(
  schema: RJSFSchema,
  branch: UnionBranchInfo | undefined,
  depth: number,
  defs: Defs,
) {
  if (!branch || depth !== branch.unionPath.length) return schema
  const branches = (schema.anyOf ?? schema.oneOf) as RJSFSchema[] | undefined
  return resolveRef(branches?.[branch.branchIndex], defs) ?? schema
}

function descendSchema(
  schema: RJSFSchema | undefined,
  segment: string,
  branch: UnionBranchInfo | undefined,
  depth: number,
  defs: Defs,
) {
  const resolved = resolveRef(schema, defs)
  if (!resolved) return

  if (isIndexSegment(segment)) {
    return resolveRef(resolved.items as RJSFSchema | undefined, defs)
  }

  const current = pickActiveBranch(resolved, branch, depth, defs)
  const properties = current.properties as
    | Record<string, RJSFSchema>
    | undefined

  return (
    properties?.[segment] ??
    findInDependencies(
      current.dependencies as Record<string, RJSFSchema> | undefined,
      segment,
      defs,
    ) ??
    findInBranches(
      (current.anyOf ?? current.oneOf) as RJSFSchema[] | undefined,
      segment,
      defs,
    )
  )
}

function getTitleFromSchema(
  schema: RJSFSchema | null,
  pathSegments: string[],
  segmentIndex: number,
  branch?: UnionBranchInfo,
) {
  if (!schema) return null
  const defs = (schema.$defs as Defs | undefined) ?? {}

  let currentSchema: RJSFSchema | undefined = schema

  for (let i = 0; i <= segmentIndex; i++) {
    currentSchema = descendSchema(
      currentSchema,
      pathSegments[i]!,
      branch,
      i,
      defs,
    )
    if (!currentSchema) return null
    if (i === segmentIndex) {
      return resolveRef(currentSchema, defs)?.title || null
    }
  }

  return null
}

interface Breadcrumb {
  key: string
  label: string
  isEllipsis?: boolean
  isBranch?: boolean
}

export interface BreadcrumbLabels {
  root: string
  unionOption: (position: number) => string
}

/**
 * Builds breadcrumb segments from an error property path
 */
export function buildBreadcrumbs(
  property: string | undefined,
  schema: RJSFSchema | null,
  labels: BreadcrumbLabels,
  branch?: UnionBranchInfo,
  maxSegments = 4,
) {
  const segments = parsePropertyPath(property)
  if (segments.length === 0) return [{ key: 'root', label: labels.root }]

  const all: Breadcrumb[] = []

  for (let i = 0; i < segments.length; i++) {
    if (branch && i === branch.unionPath.length) {
      all.push({
        key: `branch:${branch.unionPath.length}:${branch.branchIndex}`,
        label: branch.branchLabel ?? labels.unionOption(branch.branchIndex + 1),
        isBranch: true,
      })
    }

    const segment = segments[i]!
    if (isIndexSegment(segment)) {
      all.push({
        key: `${i}:${segment}`,
        label: `#${Number(segment) + 1}`,
      })
    } else {
      const title = getTitleFromSchema(schema, segments, i, branch)
      all.push({ key: `${i}:${segment}`, label: title || segment })
    }
  }

  if (all.length <= maxSegments) return all

  return [
    all[0]!,
    { key: 'ellipsis', label: '…', isEllipsis: true },
    ...all.slice(all.length - (maxSegments - 2)),
  ]
}
