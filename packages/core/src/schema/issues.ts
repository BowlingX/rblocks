import type * as z from 'zod'

import type { UnionFieldMeta } from './types.js'

import { getFieldMeta } from './field-meta.js'
import { getSchemaAtPath } from './schema-at-path.js'

/** The union branch an issue belongs to, when the value failed every branch of a union. */
export interface UnionBranchInfo {
  unionPath: (string | number)[]
  branchIndex: number
  branchLabel?: string
}

export interface FormIssue {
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
): FormIssue[] {
  const flat: FormIssue[] = []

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

/** The issues of a failed parse against `schema`, with the issues of each union branch flattened in. */
export function formIssuesOf(
  schema: z.ZodType,
  issues: readonly z.core.$ZodIssue[],
): FormIssue[] {
  return flattenZodIssues(issues, schema, undefined, [])
}

/** Every issue of `value` against `schema`, with the issues of each union branch flattened in; empty when valid. */
export function zodIssuesOf(schema: z.ZodType, value: unknown): FormIssue[] {
  const result = schema.safeParse(value)
  if (result.success) return []
  return formIssuesOf(schema, result.error.issues)
}
