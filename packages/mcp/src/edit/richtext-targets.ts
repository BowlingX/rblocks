import type { ComponentDescriptor } from '../registry/project-schema.js'

import { fieldTargets } from './value-paths.js'

/** The value comes back by reference — asset resolution rewrites it in place. */
export function richTextTargets(
  descriptor: ComponentDescriptor | undefined,
  path: string,
  value: unknown,
) {
  return fieldTargets(descriptor?.richText ?? [], path, value)
}
