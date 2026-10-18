import { setPath } from '@rblocks/core/utils/set-path'
import * as z from 'zod'

function issuesOf(schema: z.ZodType, value: unknown) {
  const result = schema.safeParse(value)
  return result.success ? [] : result.error.issues
}

const issueKey = (issue: z.core.$ZodIssue) =>
  JSON.stringify([issue.path, issue.code, issue.message])

/** Whole-value parses run refinements across fields too; issues the value had before the patch do not count. */
export function newIssueProblems(
  schema: z.ZodType,
  read: () => Record<string, unknown>,
  patch: Record<string, unknown>,
  label: string,
) {
  const after = read()
  for (const [path, value] of Object.entries(patch)) {
    setPath(after, path.split('.'), value)
  }
  const issues = issuesOf(schema, after)
  if (issues.length === 0) return []
  const known = new Set(
    issuesOf(schema, read()).map((issue) => issueKey(issue)),
  )
  const added = issues.filter((issue) => !known.has(issueKey(issue)))
  if (added.length === 0) return []
  return [
    `${label} would not be valid after this patch: ${z.prettifyError(new z.ZodError(added))}`,
  ]
}
