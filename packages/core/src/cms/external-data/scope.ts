import type { z } from 'zod'

import { get } from 'es-toolkit/compat'

import { type ExternalFieldDescriptor, unwrapZodSchema } from '#schema'

import { expandWildcardPaths } from '../wildcard-paths.js'

/** Takes only what it reads, so a path/scope pair from any field walk can ask. */
export function isDescriptorInScope(
  props: Record<string, unknown>,
  descriptor: Pick<ExternalFieldDescriptor, 'path' | 'scope'>,
): boolean {
  if (!descriptor.scope) return true
  if ('discriminatorPath' in descriptor.scope) {
    return (
      get(props, descriptor.scope.discriminatorPath) ===
      descriptor.scope.discriminatorValue
    )
  }
  const fieldKey = descriptor.path[descriptor.scope.unionPath.length]
  if (!fieldKey) return true
  const concretePaths = expandWildcardPaths(props, [
    ...descriptor.scope.unionPath,
    fieldKey,
  ])
  return concretePaths.length > 0
}

export function getInputAtPath(
  props: Record<string, unknown>,
  path: string[],
  inputSchema: z.ZodType,
): unknown {
  const current = get(props, path)
  if (current == null) return null
  const unwrapped = unwrapZodSchema(inputSchema)
  const shape = 'shape' in unwrapped ? unwrapped.shape : null
  if (!shape || typeof current !== 'object') return current
  const inputKeys = Object.keys(shape as Record<string, unknown>)
  const result: Record<string, unknown> = {}
  for (const key of inputKeys) {
    result[key] = (current as Record<string, unknown>)[key]
  }
  return result
}
