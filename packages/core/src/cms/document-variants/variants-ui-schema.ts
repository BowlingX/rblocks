import type { UiSchema } from '@rjsf/utils'

/** RJSF renders these buttons on a `readonly` array, so a refusal would only surface on save. */
export function withEditingAffordances(
  uiSchema: UiSchema,
  enabled: boolean,
): UiSchema {
  if (enabled) return uiSchema
  const variants = (uiSchema['variants'] ?? {}) as UiSchema
  return {
    ...uiSchema,
    variants: {
      ...variants,
      'ui:options': {
        ...variants['ui:options'],
        addable: false,
        removable: false,
        orderable: false,
      },
    },
  }
}
