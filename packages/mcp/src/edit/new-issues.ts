import { setPath } from '@rblocks/core/utils/set-path'
import * as z from 'zod'

import { issueLines } from './issue-lines.js'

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
  return addedIssueProblems(schema, after, read, label)
}

export function addedIssueProblems(
  schema: z.ZodType,
  after: unknown,
  readBefore: () => unknown,
  label: string,
) {
  const issues = issuesOf(schema, after)
  if (issues.length === 0) return []
  const known = new Set(
    issuesOf(schema, readBefore()).map((issue) => issueKey(issue)),
  )
  const added = issues.filter((issue) => !known.has(issueKey(issue)))
  if (added.length === 0) return []
  return issueLines(added).map(
    (line) => `${label} would not be valid after this patch: ${line}`,
  )
}
