import type {
  ErrorSchema,
  FormValidation,
  RJSFSchema,
  RJSFValidationError,
  StrictRJSFSchema,
  ValidationData,
  ValidatorType,
} from '@rjsf/utils'
import type { z } from 'zod'

import {
  ErrorSchemaBuilder,
  createErrorHandler,
  unwrapErrorHandler,
} from '@rjsf/utils'
import ajvValidator from '@rjsf/validator-ajv8'

type ZodSafeParseResult = ReturnType<z.ZodType['safeParse']>

function applyZodIssues<T>(
  result: ZodSafeParseResult,
  errorHandler: FormValidation<T>,
) {
  if (result.success) return
  for (const issue of result.error.issues) {
    let node: FormValidation = errorHandler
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

function buildErrorSchema<T>(result: ZodSafeParseResult): ErrorSchema<T> {
  const builder = new ErrorSchemaBuilder<T>()
  if (result.success) return builder.ErrorSchema
  for (const issue of result.error.issues) {
    builder.addErrors(issue.message, issue.path.map(String))
  }
  return builder.ErrorSchema
}

function zodIssuesToErrors(result: ZodSafeParseResult): RJSFValidationError[] {
  if (result.success) return []
  return result.error.issues.map((issue) => {
    const propertyPath = issue.path.map(String).join('.')
    const property = propertyPath ? `.${propertyPath}` : ''
    return {
      name: issue.code ?? 'invalid',
      property,
      message: issue.message,
      stack: `${property} ${issue.message}`.trim(),
    }
  })
}

export function createZodRjsfValidator<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
>(zodSchema: z.ZodType): ValidatorType<T, S> {
  return {
    validateFormData(
      formData,
      _schema,
      customValidate,
      transformErrors,
      uiSchema,
    ) {
      const result = zodSchema.safeParse(formData)
      let errors = zodIssuesToErrors(result)

      if (!customValidate) {
        const errorSchema = buildErrorSchema<T>(result)
        if (transformErrors) errors = transformErrors(errors, uiSchema)
        return { errors, errorSchema } satisfies ValidationData<T>
      }

      const errorHandler = createErrorHandler<T>(formData as T)
      applyZodIssues<T>(result, errorHandler)
      const intermediate = unwrapErrorHandler<T>(errorHandler)
      customValidate(formData as T, errorHandler, uiSchema, intermediate)
      const errorSchema = unwrapErrorHandler<T>(errorHandler)
      if (transformErrors) errors = transformErrors(errors, uiSchema)
      return { errors, errorSchema } satisfies ValidationData<T>
    },

    isValid(schema, formData, rootSchema) {
      return ajvValidator.isValid(schema, formData, rootSchema)
    },

    rawValidation<Result = unknown>(schema: S, formData?: T) {
      return ajvValidator.rawValidation<Result>(schema, formData)
    },
  }
}
