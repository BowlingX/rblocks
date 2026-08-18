import type { FieldConstraints } from '../registry/field-constraints.js'

import { fieldTargets } from './value-paths.js'

/** The value comes back by reference, asset resolution rewrites it in place. */
export function richTextTargets(
  descriptor: Pick<FieldConstraints, 'richText'> | undefined,
  path: string,
  value: unknown,
) {
  return fieldTargets(descriptor?.richText ?? [], path, value)
}
