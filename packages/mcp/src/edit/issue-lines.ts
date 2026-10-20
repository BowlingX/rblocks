import type * as z from 'zod'

export const issuePath = (
  issue: z.core.$ZodIssue,
  base: readonly PropertyKey[] = [],
) => [...base, ...issue.path].map(String).join('.')

/** One line per issue, led by its dot path below `base` when it has one. */
export function issueLines(
  issues: readonly z.core.$ZodIssue[],
  base: readonly PropertyKey[] = [],
) {
  return issues.map((issue) => {
    const path = issuePath(issue, base)
    return path ? `"${path}": ${issue.message}` : issue.message
  })
}

export const indented = (lines: readonly string[]) =>
  lines.map((line) => `  ${line}`).join('\n')
