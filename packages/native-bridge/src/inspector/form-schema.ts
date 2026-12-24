import type { SchemaRegistry } from '@rblocks/core/cms'
import type * as z from 'zod'

import { ownValue } from '@rblocks/core/internal/utils/own-value.js'

/** The schema of a form's values, with the type and title that name it. */
export interface FormSchema {
  type: string
  title: string
  schema: z.ZodType
}

/** The schema of a component type's props; null for a type the registry does not hold. */
export function componentSchema(
  registry: SchemaRegistry,
  type: string,
): FormSchema | null {
  const component = ownValue(registry, type)
  if (!component) return null
  return {
    type,
    title: component.displayLabel ?? type,
    schema: component.props,
  }
}
