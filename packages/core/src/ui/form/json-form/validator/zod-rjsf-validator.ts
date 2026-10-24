import type {
  ErrorSchema,
  FormValidation,
  RJSFSchema,
  RJSFValidationError,
  StrictRJSFSchema,
  ValidationData,
  ValidatorType,
} from '@rjsf/utils'

import {
  ErrorSchemaBuilder,
  createErrorHandler,
  unwrapErrorHandler,
} from '@rjsf/utils'
import ajvValidator from '@rjsf/validator-ajv8'
import * as z from 'zod'

import type { UnionFieldMeta } from '#schema/types.js'

import { getFieldMeta } from '#schema/field-meta.js'
import { getSchemaAtPath } from '#schema/schema-at-path.js'

type ZodSafeParseResult = ReturnType<z.ZodType['safeParse']>

export interface UnionBranchInfo {
  unionPath: (string | number)[]
  branchIndex: number
  branchLabel?: string
}

interface FlatIssue {
  code: string | undefined
  message: string
  path: (string | number)[]
  branch?: UnionBranchInfo
}

function normalizePath(path: readonly PropertyKey[]): (string | number)[] {
  const out: (string | number)[] = []
  for (const segment of path) {
    if (typeof segment === 'symbol') continue
    out.push(segment)
  }
  return out
}

function getBranchLabel(zodSchema: z.ZodType, unionPath: (string | number)[]) {
  const target = getSchemaAtPath(zodSchema, unionPath.map(String))
  if (!target) return
  const meta = getFieldMeta(target) as UnionFieldMeta | undefined
  return meta?.optionLabels
}

function flattenZodIssues(
  issues: readonly z.core.$ZodIssue[],
  zodSchema: z.ZodType,
  inheritedBranch: UnionBranchInfo | undefined,
  pathPrefix: (string | number)[],
): FlatIssue[] {
  const flat: FlatIssue[] = []

  for (const issue of issues) {
    const branches = (issue as { errors?: z.core.$ZodIssue[][] }).errors
    const issuePath = normalizePath(issue.path)
    const absolutePath =
      pathPrefix.length > 0 ? [...pathPrefix, ...issuePath] : issuePath

    if (issue.code === 'invalid_union' && branches?.length) {
      const labels = getBranchLabel(zodSchema, absolutePath)

      for (let i = 0; i < branches.length; i++) {
        const branchInfo: UnionBranchInfo = {
          unionPath: absolutePath,
          branchIndex: i,
          branchLabel: labels?.[i],
        }
        flat.push(
          ...flattenZodIssues(
            branches[i]!,
            zodSchema,
            branchInfo,
            absolutePath,
          ),
        )
      }
      continue
    }

    flat.push({
      code: issue.code,
      message: issue.message,
      path: absolutePath,
      branch: inheritedBranch,
    })
  }

  return flat
}

function getIssues(
  result: ZodSafeParseResult,
  zodSchema: z.ZodType,
): FlatIssue[] {
  if (result.success) return []
  return flattenZodIssues(result.error.issues, zodSchema, undefined, [])
}

function applyZodIssues<T>(
  issues: FlatIssue[],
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

function buildErrorSchema<T>(issues: FlatIssue[]): ErrorSchema<T> {
  const builder = new ErrorSchemaBuilder<T>()
  for (const issue of issues) {
    builder.addErrors(issue.message, issue.path.map(String))
  }
  return builder.ErrorSchema
}

function issuesToRjsfErrors(issues: FlatIssue[]): RJSFValidationError[] {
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
      const result = zodSchema.safeParse(formData)
      const issues = getIssues(result, zodSchema)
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
