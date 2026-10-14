import type { RJSFSchema } from '@rjsf/utils'

import { takesEntries } from '#ui/form/json-form/theme/templates/object-field/utils.js'

/** Whether an external field's stored input has nothing for editors to set, e.g. a list fixed in code. */
export const takesNoInput = (schema: RJSFSchema | undefined) =>
  schema?.type === 'object' &&
  !schema.oneOf &&
  !schema.anyOf &&
  !takesEntries(schema) &&
  Object.keys(schema.properties ?? {}).length === 0
