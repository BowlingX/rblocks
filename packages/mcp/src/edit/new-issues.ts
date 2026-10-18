import { setPath } from '@rblocks/core/utils/set-path'
import * as z from 'zod'

function issuesOf(schema: z.ZodType, value: unknown) {
  const result = schema.safeParse(value)
  return result.success ? [] : result.error.issues
}

const issueKey = (issue: z.core.$ZodIssue) =>
  JSON.stringify([issue.path, issue.code, issue.message])

/**
 * Parses the whole value before and after the patch, so refinements across fields and on the
 * root run too; damage the value already had does not block a patch that leaves it as it was.
 */
export function newIssueProblems(
  schema: z.ZodType,
  before: Record<string, unknown>,
  patch: Record<string, unknown>,
  label: string,
) {
  const after = structuredClone(before)
  for (const [path, value] of Object.entries(patch)) {
    setPath(after, path.split('.'), value)
  }
  const known = new Set(
    issuesOf(schema, before).map((issue) => issueKey(issue)),
  )
  const added = issuesOf(schema, after).filter(
    (issue) => !known.has(issueKey(issue)),
  )
  if (added.length === 0) return []
  return [
    `${label} would not be valid after this patch: ${z.prettifyError(new z.ZodError(added))}`,
  ]
}
