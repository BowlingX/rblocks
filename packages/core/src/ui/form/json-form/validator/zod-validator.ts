import type { CustomValidator, FormValidation } from '@rjsf/utils'
import type { z } from 'zod'

export function createZodValidator(zodSchema: z.ZodTypeAny): CustomValidator {
  return (formData, errors, _uiSchema, errorSchema) => {
    if (errorSchema && hasErrors(errorSchema)) return errors

    const result = zodSchema.safeParse(formData)
    if (!result.success) {
      for (const issue of result.error.issues) {
        let node: FormValidation = errors
        for (const segment of issue.path) {
          const child = (node as FormValidation & Record<string, unknown>)[
            String(segment)
          ]
          if (!child) break
          node = child as FormValidation
        }
        node.addError(issue.message)
      }
    }
    return errors
  }
}

function hasErrors(errorSchema: Record<string, unknown>): boolean {
  const errors = errorSchema.__errors
  if (Array.isArray(errors) && errors.length > 0) return true
  for (const value of Object.values(errorSchema)) {
    if (
      value &&
      typeof value === 'object' &&
      hasErrors(value as Record<string, unknown>)
    ) {
      return true
    }
  }
  return false
}
