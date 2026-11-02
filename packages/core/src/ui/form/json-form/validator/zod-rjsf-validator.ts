import type {
  ErrorSchema,
  FormValidation,
  RJSFSchema,
  RJSFValidationError,
  StrictRJSFSchema,
  ValidationData,
  ValidatorType,
} from '@rjsf/utils'
import type * as z from 'zod'

import {
  ErrorSchemaBuilder,
  createErrorHandler,
  unwrapErrorHandler,
} from '@rjsf/utils'
import ajvValidator from '@rjsf/validator-ajv8'

import { type FormIssue, zodIssuesOf } from '#schema'

function applyZodIssues<T>(
  issues: FormIssue[],
  errorHandler: FormValidation<T>,
) {
  for (const issue of issues) {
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

function buildErrorSchema<T>(issues: FormIssue[]): ErrorSchema<T> {
  const builder = new ErrorSchemaBuilder<T>()
  for (const issue of issues) {
    builder.addErrors(issue.message, issue.path.map(String))
  }
  return builder.ErrorSchema
}

function issuesToRjsfErrors(issues: FormIssue[]): RJSFValidationError[] {
  return issues.map((issue) => {
    const propertyPath = issue.path.map(String).join('.')
    const property = propertyPath ? `.${propertyPath}` : ''
    return {
      name: issue.code ?? 'invalid',
      property,
      message: issue.message,
      stack: `${property} ${issue.message}`.trim(),
      ...(issue.branch && { params: { union: issue.branch } }),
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
      const issues = zodIssuesOf(zodSchema, formData)
      let errors = issuesToRjsfErrors(issues)

      if (!customValidate) {
        const errorSchema = buildErrorSchema<T>(issues)
        if (transformErrors) errors = transformErrors(errors, uiSchema)
        return { errors, errorSchema } satisfies ValidationData<T>
      }

      const errorHandler = createErrorHandler<T>(formData as T)
      applyZodIssues<T>(issues, errorHandler)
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
