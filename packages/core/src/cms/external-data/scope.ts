import type * as z from 'zod'

import { get } from 'es-toolkit/compat'

import {
  expandWildcardPaths,
  matchesWildcardPath,
  pathKey,
  withIndicesOf,
} from '#cms/wildcard-paths.js'
import {
  type ComponentSchemaInput,
  type ExternalFieldDescriptor,
  type UnionScope,
  unwrapZodSchema,
} from '#schema'

import { toPlainInput } from './entry.js'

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
 * `concretePath` checks one array item; without it, any item counts. With
 * `openWhenUnset`, a discriminator missing from `props` keeps its branch open.
 */
export function isDescriptorInScope(
  props: Record<string, unknown>,
  { branches = [] }: UnionScope,
  concretePath?: string[],
  { openWhenUnset = false } = {},
) {
  return branches.every(({ path, key, values }) =>
    holdsAt(props, [...path, key], concretePath, (value) =>
      values
        ? (openWhenUnset && value === undefined) ||
          (values as readonly unknown[]).includes(value)
        : value != null,
    ),
  )
}

/** The in-scope descriptor at `path`, and whether a union decides it; undefined when no field is declared there. */
export function fieldAt(
  props: Record<string, unknown>,
  descriptors: readonly ExternalFieldDescriptor[],
  path: string[],
) {
  let declared = false
  let scoped = false
  let field: ExternalFieldDescriptor | undefined
  for (const descriptor of descriptors) {
    if (!matchesWildcardPath(path, descriptor.path)) continue
    declared = true
    scoped ||= !!descriptor.branches?.length
    if (!field && isDescriptorInScope(props, descriptor, path)) {
      field = descriptor
    }
  }
  return declared ? { field, scoped } : undefined
}

export const descriptorAt = (
  props: Record<string, unknown>,
  descriptors: readonly ExternalFieldDescriptor[],
  path: string[],
) => fieldAt(props, descriptors, path)?.field

/** A refetch names its input, so the only field declared at `path` serves it even outside the node's union branch. */
export function refetchDescriptorAt(
  props: Record<string, unknown>,
  descriptors: readonly ExternalFieldDescriptor[],
  path: string[],
) {
  const declared = descriptors.filter((descriptor) =>
    matchesWildcardPath(path, descriptor.path),
  )
  return declared.length === 1
    ? declared[0]
    : declared.find((descriptor) =>
        isDescriptorInScope(props, descriptor, path),
      )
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
    for (const path of expandWildcardPaths(props, descriptor.path)) {
      if (isDescriptorInScope(props, descriptor, path)) {
        yield { descriptor, path, fieldPath: pathKey(path) }
      }
    }
  }
}

export const hasInputAt = (props: Record<string, unknown>, path: string[]) =>
  get(props, path) != null

export function* loadableFieldPaths(
  props: Record<string, unknown>,
  descriptors: readonly ExternalFieldDescriptor[],
) {
  for (const scoped of scopedFieldPaths(props, descriptors)) {
    if (hasInputAt(props, scoped.path)) yield scoped
  }
}

export function externalFieldsOf(schema: ComponentSchemaInput) {
  const schemaWithExternal = schema as ComponentSchemaInput & {
    externalFields?: ExternalFieldDescriptor[]
  }
  return schemaWithExternal.externalFields ?? []
}

/** Whether some external field of `schema` has an input in `props`, under the union options they chose; a node refresh loads nothing otherwise. */
export function anyExternalFieldInScope(
  schema: ComponentSchemaInput,
  props: Record<string, unknown>,
) {
  return !loadableFieldPaths(props, externalFieldsOf(schema)).next().done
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
