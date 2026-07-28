import type { ComponentDescriptor } from '../registry/project-schema.js'
import type { RichTextConstraint } from '../registry/richtext-constraints.js'
import type { FieldTarget } from './value-paths.js'

import { fieldTargets } from './value-paths.js'

/** The value comes back by reference — asset resolution rewrites it in place. */
export type RichTextTarget = FieldTarget<RichTextConstraint>

export function richTextTargets(
  descriptor: ComponentDescriptor | undefined,
  path: string,
  value: unknown,
): RichTextTarget[] {
  return fieldTargets(descriptor?.richText ?? [], path, value)
}
