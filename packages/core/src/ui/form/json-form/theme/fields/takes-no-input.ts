import type { RJSFSchema } from '@rjsf/utils'

/** Whether an external field's stored input has nothing for editors to set, e.g. a list fixed in code. */
export const takesNoInput = (schema: RJSFSchema | undefined) =>
  schema?.type === 'object' &&
  !schema.oneOf &&
  !schema.anyOf &&
  !schema.additionalProperties &&
  Object.keys(schema.properties ?? {}).length === 0
