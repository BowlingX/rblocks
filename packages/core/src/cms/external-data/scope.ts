import type * as z from 'zod'

import { get } from 'es-toolkit/compat'

import {
  type ComponentSchemaInput,
  type ExternalFieldDescriptor,
  unwrapZodSchema,
} from '#schema'

import {
  expandWildcardPaths,
  matchesWildcardPath,
  pathKey,
  withIndicesOf,
} from '../wildcard-paths.js'
import { toPlainInput } from './entry.js'

type ScopeTarget = Pick<ExternalFieldDescriptor, 'branches'>

function holdsAt(
  props: Record<string, unknown>,
  path: string[],
  concretePath: string[] | undefined,
  test: (value: unknown) => boolean,
) {
  const paths = concretePath
    ? [withIndicesOf(path, concretePath)]
    : expandWildcardPaths(props, path)
  return paths.some((candidate) => test(get(props, candidate)))
}

/**
 * Takes only what it reads, so the branches of any field walk can ask.
 * `concretePath` checks one array item; without it, any item counts. With
 * `openWhenUnset`, a union member missing from `props` keeps its branch open.
 */
export function isDescriptorInScope(
  props: Record<string, unknown>,
  { branches = [] }: ScopeTarget,
  concretePath?: string[],
  { openWhenUnset = false } = {},
) {
  return branches.every(({ path, key, values }) =>
    holdsAt(
      props,
      [...path, key],
      concretePath,
      (value) =>
        (openWhenUnset && value === undefined) ||
        (values
          ? (values as readonly unknown[]).includes(value)
          : value != null),
    ),
  )
}

const variesPerItem = ({ branches }: ScopeTarget) =>
  !!branches?.some((branch) => branch.path.includes('*'))

export function descriptorAt(
  props: Record<string, unknown>,
  descriptors: readonly ExternalFieldDescriptor[],
  path: string[],
) {
  const candidates = descriptors.filter((descriptor) =>
    matchesWildcardPath(path, descriptor.path),
  )
  return candidates.length > 1
    ? candidates.find((descriptor) =>
        isDescriptorInScope(props, descriptor, path),
      )
    : candidates[0]
}

export interface ScopedFieldPath {
  descriptor: ExternalFieldDescriptor
  path: string[]
  fieldPath: string
}

export function* scopedFieldPaths(
  props: Record<string, unknown>,
  descriptors: readonly ExternalFieldDescriptor[],
) {
  for (const descriptor of descriptors) {
    const perItem = variesPerItem(descriptor)
    if (!perItem && !isDescriptorInScope(props, descriptor)) continue
    for (const path of expandWildcardPaths(props, descriptor.path)) {
      if (!perItem || isDescriptorInScope(props, descriptor, path)) {
        yield { descriptor, path, fieldPath: pathKey(path) }
      }
    }
  }
}

export function externalFieldsOf(schema: ComponentSchemaInput) {
  const schemaWithExternal = schema as ComponentSchemaInput & {
    externalFields?: ExternalFieldDescriptor[]
  }
  return schemaWithExternal.externalFields ?? []
}

export function getInputAtPath(
  props: Record<string, unknown>,
  path: string[],
  inputSchema: z.ZodType,
) {
  const current = get(props, path)
  if (current == null) return null
  const unwrapped = unwrapZodSchema(inputSchema)
  const shape = 'shape' in unwrapped ? unwrapped.shape : null
  if (!shape || typeof current !== 'object') return toPlainInput(current)
  return Object.fromEntries(
    Object.keys(shape).map((key) => [
      key,
      toPlainInput((current as Record<string, unknown>)[key]),
    ]),
  )
}
